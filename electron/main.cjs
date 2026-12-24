const { app, BrowserWindow, desktopCapturer, session, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const APP_TITLE = 'HBL ScereenRecorder';
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

let server = null;
let mainWindow = null;

function resolveDistDir() {
  return path.join(__dirname, '..', 'dist');
}

function startLocalStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let safePath = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.(\/|\\|$))+/, '');
      if (safePath === '/' || safePath === '\\' || safePath === '') {
        safePath = 'index.html';
      }

      let fullPath = path.join(distDir, safePath);
      if (!fullPath.startsWith(distDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        fullPath = path.join(distDir, 'index.html');
      }

      fs.readFile(fullPath, (err, content) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
        });
        res.end(content);
      });
    });

    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr && typeof addr === 'object') {
        resolve({ srv, url: `http://127.0.0.1:${addr.port}` });
      } else {
        reject(new Error('Failed to bind local server port.'));
      }
    });
  });
}

function setupPermissionsAndCapture() {
  const defaultSession = session.defaultSession;

  // Allow microphone, camera, display-capture, and fullscreen for the app window
  const allowed = new Set(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write']);
  defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowed.has(permission));
  });
  defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowed.has(permission);
  });

  // Wire Electron native screen + system audio loopback capture for getDisplayMedia()
  if (typeof defaultSession.setDisplayMediaRequestHandler === 'function') {
    defaultSession.setDisplayMediaRequestHandler(
      async (_request, callback) => {
        try {
          const sources = await desktopCapturer.getSources({
            types: ['screen', 'window'],
            thumbnailSize: { width: 0, height: 0 },
          });
          const primaryScreen =
            sources.find((s) => s.id.startsWith('screen:')) || sources[0];

          if (!primaryScreen) {
            callback({});
            return;
          }

          callback({
            video: primaryScreen,
            audio: 'loopback',
          });
        } catch {
          callback({});
        }
      },
      { useSystemPicker: true },
    );
  }
}

async function createWindow() {
  const isDev = Boolean(process.env.ELECTRON_DEV_URL);
  let startUrl = process.env.ELECTRON_DEV_URL || '';

  if (!isDev) {
    const distDir = resolveDistDir();
    const started = await startLocalStaticServer(distDir);
    server = started.srv;
    startUrl = started.url;
  }

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 1440,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0B0F17',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Open external links in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      return { action: 'allow' };
    }
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  app.setName(APP_TITLE);
  setupPermissionsAndCapture();
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (server) {
    server.close();
    server = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
