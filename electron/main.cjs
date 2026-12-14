const {app, BrowserWindow, dialog, ipcMain, nativeTheme, net, session, shell} = require('electron');
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');

const APP_HOST = 'supple-cascade-4pz3c.web.app';
const APP_URL = `https://${APP_HOST}/`;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};

const ALLOWED_TTS_LANGS = new Set(['ja', 'fr', 'en', 'es', 'de']);

function splitTtsChunks(text, maxLen = 160) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks = [];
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

async function fetchTtsChunkBuffer(chunk, safeLang) {
  const encoded = encodeURIComponent(chunk);
  const endpoints = [
    `https://translate.google.com/translate_tts?ie=UTF-8&tl=${safeLang}&client=tw-ob&q=${encoded}`,
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=${safeLang}&client=gtx&q=${encoded}`,
  ];

  for (const target of endpoints) {
    try {
      const resp = await net.fetch(target, {
        bypassCustomProtocolHandlers: true,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
          Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
        },
      });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && (ct.includes('audio') || ct.includes('octet-stream'))) {
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 200) {
          return Buffer.from(buf);
        }
      }
    } catch {
      // Try next TTS endpoint
    }
  }
  return null;
}

async function handleTtsRequest(urlObj) {
  const rawText = (urlObj.searchParams.get('text') || '').trim();
  const rawLang = (urlObj.searchParams.get('lang') || 'ja').trim().toLowerCase();
  const langCode = rawLang.split('-')[0];

  if (!rawText || rawText.length > 1000) {
    return new Response('Bad Request', {status: 400});
  }

  const safeLang = ALLOWED_TTS_LANGS.has(langCode) ? langCode : 'ja';
  const chunks = splitTtsChunks(rawText, 160);
  if (chunks.length === 0) {
    return new Response('Bad Request', {status: 400});
  }

  const buffers = [];
  for (const chunk of chunks) {
    const buf = await fetchTtsChunkBuffer(chunk, safeLang);
    if (!buf) {
      return new Response('TTS unavailable', {status: 503});
    }
    buffers.push(buf);
  }

  const combined = buffers.length === 1 ? buffers[0] : Buffer.concat(buffers);
  return new Response(combined, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

async function handleTranslateRequest(urlObj) {
  const rawQ = (urlObj.searchParams.get('q') || '').trim();
  const rawSl = (urlObj.searchParams.get('sl') || 'fr').trim().toLowerCase();
  const rawTl = (urlObj.searchParams.get('tl') || 'ja').trim().toLowerCase();

  if (!rawQ || rawQ.length > 1000) {
    return new Response(JSON.stringify({error: 'Texte invalide ou trop long.'}), {
      status: 400,
      headers: {'Content-Type': 'application/json; charset=utf-8'},
    });
  }

  const sl = ALLOWED_TTS_LANGS.has(rawSl) ? rawSl : 'fr';
  const tl = ALLOWED_TTS_LANGS.has(rawTl) ? rawTl : 'ja';

  try {
    const target = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&hl=fr&dj=1&dt=t&dt=rm&dt=bd&dt=at&q=${encodeURIComponent(rawQ)}`;
    const resp = await net.fetch(target, {
      bypassCustomProtocolHandlers: true,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        Accept: 'application/json',
      },
    });
    if (!resp.ok) {
      return new Response(JSON.stringify({error: 'Service de traduction temporairement indisponible.'}), {
        status: 502,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      });
    }
    const text = await resp.text();
    return new Response(text, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response(JSON.stringify({error: 'Service de traduction temporairement indisponible.'}), {
      status: 503,
      headers: {'Content-Type': 'application/json; charset=utf-8'},
    });
  }
}

function registerAppProtocol(distDir) {
  const resolvedDistDir = path.resolve(distDir);
  session.defaultSession.protocol.handle('https', async (request) => {
    let urlObj;
    try {
      urlObj = new URL(request.url);
    } catch {
      return net.fetch(request, {
        bypassCustomProtocolHandlers: true,
        redirect: 'manual',
      });
    }

    // Intercept ONLY the local LexiParcours authorized domain (excluding Firebase /__/ routes)
    if (urlObj.hostname !== APP_HOST || urlObj.pathname.startsWith('/__/')) {
      return net.fetch(request, {
        bypassCustomProtocolHandlers: true,
        redirect: 'manual',
      });
    }

    if (urlObj.pathname === '/api/tts') {
      return handleTtsRequest(urlObj);
    }

    if (urlObj.pathname === '/api/translate') {
      return handleTranslateRequest(urlObj);
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(urlObj.pathname || '/');
    } catch {
      return new Response('Bad Request', {status: 400});
    }

    const safePath = path
      .normalize(decodedPath)
      .replace(/^(\.\.[/\\])+/, '')
      .replace(/^[/\\]+/, '');

    let filePath = path.resolve(
      resolvedDistDir,
      safePath === '' ? 'index.html' : safePath,
    );
    if (
      filePath !== resolvedDistDir &&
      !filePath.startsWith(resolvedDistDir + path.sep)
    ) {
      return new Response('Forbidden', {status: 403});
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (path.extname(safePath) !== '') {
        return new Response('Not Found', {status: 404});
      }
      filePath = path.join(resolvedDistDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const data = fs.readFileSync(filePath);
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
      },
    });
  });
}

function isAuthOrAppUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    return (
      h === APP_HOST ||
      h.endsWith('.firebaseapp.com') ||
      h.endsWith('.web.app') ||
      h === 'accounts.google.com' ||
      h.endsWith('.google.com') ||
      h.endsWith('.googleusercontent.com') ||
      h.endsWith('.gstatic.com')
    );
  } catch {
    return false;
  }
}

function isTrustedGitHubUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'api.github.com' ||
      host.endsWith('.githubusercontent.com') ||
      /^github-production-release-asset-[a-z0-9-]+\.s3\.amazonaws\.com$/.test(host)
    );
  } catch {
    return false;
  }
}

function isTrustedSender(event) {
  try {
    const frameUrl = event?.senderFrame?.url || '';
    const u = new URL(frameUrl);
    return (
      u.hostname === APP_HOST ||
      u.hostname === 'localhost' ||
      u.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function downloadGitHubAssetToFile(initialUrl, destPath, sendProgress) {
  return new Promise((resolve, reject) => {
    const MAX_BYTES = 350 * 1024 * 1024;
    const MAX_REDIRECTS = 6;
    let redirectCount = 0;
    let currentUrl = initialUrl;
    let fileStream = null;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      if (fileStream && !fileStream.destroyed) {
        fileStream.destroy();
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    if (!isTrustedGitHubUrl(initialUrl)) {
      fail(new Error('URL de mise à jour non autorisée (domaine GitHub requis).'));
      return;
    }

    const request = net.request({
      method: 'GET',
      url: initialUrl,
      redirect: 'manual',
      partition: 'updater-download',
    });
    request.setHeader('User-Agent', 'LexiParcours-Updater/1.0');
    request.setHeader('Accept', 'application/octet-stream, */*');

    request.on('redirect', (_statusCode, _method, redirectUrl) => {
      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        request.abort();
        fail(new Error('Trop de redirections lors du téléchargement.'));
        return;
      }
      let resolvedUrl = redirectUrl;
      try {
        resolvedUrl = new URL(redirectUrl, currentUrl).toString();
      } catch {
        // Handled by isTrustedGitHubUrl check below
      }
      if (!isTrustedGitHubUrl(resolvedUrl)) {
        request.abort();
        fail(new Error('Redirection vers un domaine non autorisé.'));
        return;
      }
      currentUrl = resolvedUrl;
      request.followRedirect();
    });

    request.on('response', (response) => {
      if (response.statusCode < 200 || response.statusCode >= 300) {
        fail(new Error(`Échec du téléchargement (HTTP ${response.statusCode}).`));
        return;
      }

      const rawLen = response.headers['content-length'];
      const totalBytes = Number(Array.isArray(rawLen) ? rawLen[0] : rawLen || 0);
      if (totalBytes > MAX_BYTES) {
        request.abort();
        fail(new Error('Fichier de mise à jour trop volumineux.'));
        return;
      }

      fileStream = fs.createWriteStream(destPath);
      let receivedBytes = 0;
      let lastProgressAt = 0;

      fileStream.on('error', (err) => {
        request.abort();
        fail(err);
      });

      response.on('data', (chunk) => {
        receivedBytes += chunk.length;
        if (receivedBytes > MAX_BYTES) {
          request.abort();
          fail(new Error('Taille maximale dépassée.'));
          return;
        }
        fileStream.write(chunk);
        const now = Date.now();
        if (now - lastProgressAt >= 100 || (totalBytes > 0 && receivedBytes >= totalBytes)) {
          lastProgressAt = now;
          sendProgress('downloading', receivedBytes, totalBytes);
        }
      });

      response.on('error', (err) => {
        fail(err);
      });

      response.on('end', () => {
        sendProgress('downloading', receivedBytes, totalBytes || receivedBytes);
        fileStream.end(() => {
          if (settled) return;
          settled = true;
          resolve({receivedBytes, totalBytes: totalBytes || receivedBytes});
        });
      });
    });

    request.on('error', (err) => {
      fail(err);
    });

    request.end();
  });
}

function registerUpdaterIpc() {
  ipcMain.handle('updater:get-version', (event) => {
    if (!isTrustedSender(event)) return '1.0.0';
    return app.getVersion();
  });

  ipcMain.handle('updater:open-external', async (event, rawUrl) => {
    if (!isTrustedSender(event) || !isTrustedGitHubUrl(rawUrl)) {
      return false;
    }
    await shell.openExternal(rawUrl);
    return true;
  });

  ipcMain.handle('updater:download-and-install', async (event, payload) => {
    if (!isTrustedSender(event)) {
      return {ok: false, error: 'Origine non autorisée.'};
    }
    const downloadUrl = payload && typeof payload.downloadUrl === 'string' ? payload.downloadUrl : '';
    const rawFileName = payload && typeof payload.fileName === 'string' ? payload.fileName : 'LexiParcours-Update.exe';

    if (!isTrustedGitHubUrl(downloadUrl)) {
      return {ok: false, error: 'Lien de téléchargement GitHub invalide.'};
    }

    const baseName = path.basename(rawFileName).replace(/[^A-Za-z0-9._-]/g, '_');
    const safeFileName = baseName.toLowerCase().endsWith('.exe')
      ? baseName
      : `${baseName}.exe`;

    const updatesDir = path.resolve(app.getPath('temp'), 'LexiParcours-Updates');
    fs.mkdirSync(updatesDir, {recursive: true});
    const destPath = path.resolve(updatesDir, safeFileName);
    if (!destPath.startsWith(updatesDir + path.sep)) {
      return {ok: false, error: 'Chemin de fichier invalide.'};
    }

    const sendProgress = (stage, receivedBytes, totalBytes) => {
      const percent =
        totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : 0;
      if (!event.sender.isDestroyed()) {
        event.sender.send('updater:progress', {
          stage,
          receivedBytes,
          totalBytes,
          percent,
        });
      }
    };

    try {
      sendProgress('downloading', 0, 0);
      const {receivedBytes, totalBytes} = await downloadGitHubAssetToFile(
        downloadUrl,
        destPath,
        sendProgress,
      );

      sendProgress('installing', receivedBytes, totalBytes);

      const child = spawn(destPath, [], {
        detached: true,
        stdio: 'ignore',
        shell: false,
      });
      child.unref();

      setTimeout(() => {
        app.quit();
      }, 450);

      return {ok: true};
    } catch (err) {
      try {
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      } catch {
        // Ignore cleanup failure
      }
      return {
        ok: false,
        error: err && err.message ? String(err.message) : 'Erreur lors de la mise à jour.',
      };
    }
  });

  ipcMain.handle('files:save-text-file', async (event, payload) => {
    if (!isTrustedSender(event)) {
      return {ok: false, error: 'Origine non autorisée.'};
    }
    try {
      const rawName =
        payload && typeof payload.fileName === 'string'
          ? payload.fileName
          : 'lexiparcours-export.csv';
      const content =
        payload && typeof payload.content === 'string' ? payload.content : '';
      if (content.length > 25 * 1024 * 1024) {
        return {ok: false, error: 'Fichier trop volumineux pour l’export.'};
      }
      const safeName = path.basename(rawName).replace(/[^A-Za-z0-9._-]/g, '_') || 'export.csv';
      const ext = path.extname(safeName).replace(/^\./, '').toLowerCase();
      const filters =
        ext === 'csv'
          ? [{name: 'Fichier CSV', extensions: ['csv']}, {name: 'Tous les fichiers', extensions: ['*']}]
          : ext === 'json'
            ? [{name: 'Sauvegarde JSON', extensions: ['json']}, {name: 'Tous les fichiers', extensions: ['*']}]
            : [{name: 'Tous les fichiers', extensions: ['*']}];

      const parentWin = BrowserWindow.fromWebContents(event.sender) || undefined;
      const defaultPath = path.join(app.getPath('downloads'), safeName);
      const result = await dialog.showSaveDialog(parentWin, {
        title: 'Enregistrer le fichier',
        defaultPath,
        filters,
      });
      if (result.canceled || !result.filePath) {
        return {ok: false, cancelled: true};
      }
      fs.writeFileSync(result.filePath, content, 'utf8');
      return {ok: true, path: result.filePath};
    } catch (err) {
      return {
        ok: false,
        error: err && err.message ? String(err.message) : 'Impossible d’enregistrer le fichier.',
      };
    }
  });
}

async function createWindow() {
  const startUrl = process.env.LEXIPARCOURS_URL || APP_URL;

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    title: 'LexiParcours — Japonais, Kana, Kanji & Vocabulaire',
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Allow Firebase Google Auth popups while opening external links in default browser
  win.webContents.setWindowOpenHandler(({url}) => {
    if (isAuthOrAppUrl(url) || url.startsWith(startUrl)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#020617',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    try {
      const parsedExternal = new URL(url);
      if (parsedExternal.protocol === 'https:' || parsedExternal.protocol === 'http:') {
        shell.openExternal(url);
      }
    } catch {
      // Ignore malformed external URL
    }
    return {action: 'deny'};
  });

  await win.loadURL(startUrl);
}

app.whenReady().then(() => {
  // Match dark mode default on native titlebar and present a clean Chrome UA for Google OAuth
  nativeTheme.themeSource = 'dark';
  const chromeVersion = process.versions.chrome || '134.0.0.0';
  const cleanUserAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`;
  app.userAgentFallback = cleanUserAgent;
  session.defaultSession.setUserAgent(cleanUserAgent);

  // Allow camera/microphone permissions on the app origin (QR Code scanner & speech)
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    try {
      const currentUrl = new URL(webContents.getURL());
      if (
        currentUrl.hostname === APP_HOST &&
        (permission === 'media' || permission === 'clipboard-read' || permission === 'notifications')
      ) {
        callback(true);
        return;
      }
    } catch {
      // ignore malformed URL
    }
    callback(false);
  });

  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = {...details.requestHeaders};
    for (const key of Object.keys(headers)) {
      const lower = key.toLowerCase();
      if (lower === 'user-agent') {
        headers[key] = cleanUserAgent;
      } else if (lower === 'sec-ch-ua' || lower === 'sec-ch-ua-full-version-list') {
        const val = String(headers[key] || '');
        if (val.includes('Electron')) {
          headers[key] = val
            .replace(/,?\s*"Electron";v="[^"]*"/g, '')
            .replace(/^,\s*/, '');
        }
      }
    }
    callback({requestHeaders: headers});
  });

  registerUpdaterIpc();

  const distDir = path.join(__dirname, '..', 'dist');
  if (!process.env.LEXIPARCOURS_URL) {
    registerAppProtocol(distDir);
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
