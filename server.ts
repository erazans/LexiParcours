import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGS = new Set(['ja', 'fr', 'en', 'es', 'de']);
const ttsCache = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 300;

async function fetchTtsAudio(text: string, lang: string): Promise<Buffer | null> {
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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  // Reliable Japanese & multilingual TTS proxy endpoint
  app.get('/api/tts', async (req, res) => {
    const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'ja';
    const langCode = rawLang.split('-')[0];

    if (!rawText || rawText.length > 180) {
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
