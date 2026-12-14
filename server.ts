import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGS = new Set(['ja', 'fr', 'en', 'es', 'de']);
const ttsCache = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 300;

function splitTtsChunks(text: string, maxLen = 160): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let cut = -1;
    for (let i = slice.length - 1; i >= Math.floor(maxLen * 0.45); i--) {
      if (/[。！？.!?;、,\n]/.test(slice[i])) {
        cut = i + 1;
        break;
      }
    }
    if (cut === -1) {
      const lastSpace = slice.lastIndexOf(' ');
      cut = lastSpace >= Math.floor(maxLen * 0.45) ? lastSpace + 1 : maxLen;
    }
    const piece = remaining.slice(0, cut).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.slice(0, 8);
}

async function fetchTtsChunkAudio(text: string, lang: string): Promise<Buffer | null> {
  const encoded = encodeURIComponent(text);
  const endpoints = [
    `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&client=tw-ob&q=${encoded}`,
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=${lang}&client=gtx&q=${encoded}`,
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
          Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const arrayBuf = await response.arrayBuffer();
        if (arrayBuf.byteLength > 200) {
          return Buffer.from(arrayBuf);
        }
      }
    } catch {
      // Try next endpoint
    }
  }
  return null;
}

async function fetchTtsAudio(text: string, lang: string): Promise<Buffer | null> {
  const chunks = splitTtsChunks(text, 160);
  if (chunks.length === 0) return null;
  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    const buf = await fetchTtsChunkAudio(chunk, lang);
    if (!buf) return null;
    buffers.push(buf);
  }
  return buffers.length === 1 ? buffers[0] : Buffer.concat(buffers);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  // Reliable Japanese & multilingual TTS proxy endpoint (supports up to 1000 chars via chunking)
  app.get('/api/tts', async (req, res) => {
    const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'ja';
    const langCode = rawLang.split('-')[0];

    if (!rawText || rawText.length > 1000) {
      res.status(400).json({error: 'Texte invalide ou trop long.'});
      return;
    }

    const safeLang = ALLOWED_LANGS.has(langCode) ? langCode : 'ja';
    const cacheKey = `${safeLang}:${rawText}`;

    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    const audioBuffer = await fetchTtsAudio(rawText, safeLang);
    if (!audioBuffer) {
      res.status(503).json({error: 'Service audio temporairement indisponible.'});
      return;
    }

    if (ttsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, audioBuffer);

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(audioBuffer);
  });

  // French <-> Japanese translation & dictionary lookup proxy endpoint
  app.get('/api/translate', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawSl = typeof req.query.sl === 'string' ? req.query.sl.trim().toLowerCase() : 'fr';
    const rawTl = typeof req.query.tl === 'string' ? req.query.tl.trim().toLowerCase() : 'ja';

    if (!rawQ || rawQ.length > 1000) {
      res.status(400).json({error: 'Texte invalide ou trop long.'});
      return;
    }

    const sl = ALLOWED_LANGS.has(rawSl) ? rawSl : 'fr';
    const tl = ALLOWED_LANGS.has(rawTl) ? rawTl : 'ja';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&hl=fr&dj=1&dt=t&dt=rm&dt=bd&dt=at&q=${encodeURIComponent(rawQ)}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(502).json({error: 'Service de traduction temporairement indisponible.'});
        return;
      }

      const data = await response.json();
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(data);
    } catch {
      res.status(503).json({error: 'Service de traduction temporairement indisponible.'});
    }
  });

  // Direct download endpoint for generated Windows (.exe) and Android (.apk) installers
  const INSTALLER_FILES: Record<string, {file: string; contentType: string}> = {
    'LexiParcours-Windows.exe': {
      file: path.resolve(__dirname, 'Installer', 'LexiParcours-Windows.exe'),
      contentType: 'application/vnd.microsoft.portable-executable',
    },
    'LexiParcours-Android.apk': {
      file: path.resolve(__dirname, 'Installer', 'LexiParcours-Android.apk'),
      contentType: 'application/vnd.android.package-archive',
    },
  };

  app.get('/api/installer/:filename', (req, res) => {
    const entry = INSTALLER_FILES[req.params.filename];
    if (!entry) {
      res.status(404).json({error: 'Installateur introuvable.'});
      return;
    }
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${req.params.filename}"`,
    );
    res.sendFile(entry.file);
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {server: httpServer},
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LexiParcours server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
