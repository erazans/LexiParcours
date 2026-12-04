const {app, BrowserWindow, nativeTheme, net, session, shell} = require('electron');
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

async function handleTtsRequest(urlObj) {
  const rawText = (urlObj.searchParams.get('text') || '').trim();
  const rawLang = (urlObj.searchParams.get('lang') || 'ja').trim().toLowerCase();
  const langCode = rawLang.split('-')[0];

  if (!rawText || rawText.length > 180) {
    return new Response('Bad Request', {status: 400});
  }

  const safeLang = ALLOWED_TTS_LANGS.has(langCode) ? langCode : 'ja';
  const encoded = encodeURIComponent(rawText);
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
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 200) {
          return new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': 'audio/mpeg',
              'Cache-Control': 'public, max-age=86400',
            },
          });
        }
      }
    } catch {
      // Try next TTS endpoint
    }
  }
  return new Response('TTS unavailable', {status: 503});
}

function registerAppProtocol(distDir) {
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

    const decodedPath = decodeURIComponent(urlObj.pathname || '/');
    const safePath = path
      .normalize(decodedPath)
      .replace(/^(\.\.[/\\])+/, '')
      .replace(/^[/\\]+/, '');

    let filePath = path.join(distDir, safePath === '' ? 'index.html' : safePath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (path.extname(safePath) !== '') {
        return new Response('Not Found', {status: 404});
      }
      filePath = path.join(distDir, 'index.html');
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
    shell.openExternal(url);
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
