/*
 * KING AGENT Desktop (Electron Main Process)
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  nativeImage,
  shell,
} = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULT_SERVER_URL =
  process.env.KING_AGENT_URL || 'http://localhost:3000';

let mainWindow = null;
let tray = null;

function getConfigPath() {
  return path.join(app.getPath('userData'), 'king-agent-config.json');
}

function loadConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      serverUrl:
        typeof parsed.serverUrl === 'string' && parsed.serverUrl.trim()
          ? parsed.serverUrl.trim()
          : DEFAULT_SERVER_URL,
    };
  } catch {
    return { serverUrl: DEFAULT_SERVER_URL };
  }
}

function saveConfig(next) {
  const current = loadConfig();
  const updated = { ...current, ...next };
  fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify(updated, null, 2), 'utf8');
  return updated;
}

function isAllowedUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function createWindow(targetPath = '/') {
  const config = loadConfig();
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'KING AGENT',
    backgroundColor: '#0c0d12',
    autoHideMenuBar: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const targetUrl = new URL(targetPath, config.serverUrl).toString();
  win.loadURL(targetUrl).catch(() => {
    win.loadFile(path.join(__dirname, 'offline.html'));
  });

  win.webContents.on('did-fail-load', () => {
    if (!win.isDestroyed()) {
      win.loadFile(path.join(__dirname, 'offline.html'));
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  return win;
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Window',
          accelerator: 'CmdOrCtrl+N',
          click: () => createWindow('/'),
        },
        {
          label: 'Server Connection...',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.loadFile(path.join(__dirname, 'offline.html'));
            }
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About KING AGENT',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.loadURL(new URL('/', loadConfig().serverUrl).toString());
            }
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  try {
    const icon = nativeImage.createEmpty();
    tray = new Tray(icon);
    tray.setToolTip('KING AGENT');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: 'Open KING AGENT',
          click: () => {
            if (!mainWindow || mainWindow.isDestroyed()) {
              mainWindow = createWindow('/');
            } else {
              mainWindow.show();
              mainWindow.focus();
            }
          },
        },
        { type: 'separator' },
        { label: 'Quit', click: () => app.quit() },
      ])
    );
  } catch {
    // Tray icons are optional in headless or minimal Linux desktops.
  }
}

ipcMain.handle('king-agent:get-config', () => loadConfig());

ipcMain.handle('king-agent:set-server-url', (_event, rawUrl) => {
  if (typeof rawUrl !== 'string' || !isAllowedUrl(rawUrl.trim())) {
    return { ok: false, message: 'Enter a valid http:// or https:// URL' };
  }
  const updated = saveConfig({ serverUrl: rawUrl.trim() });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(updated.serverUrl);
  }
  return { ok: true, config: updated };
});

ipcMain.handle('king-agent:open-window', (_event, address) => {
  const safePath =
    typeof address === 'string' && address.startsWith('/') ? address : '/';
  createWindow(safePath);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    buildMenu();
    createTray();
    mainWindow = createWindow('/');

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow('/');
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
