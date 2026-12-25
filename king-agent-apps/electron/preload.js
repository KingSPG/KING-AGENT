/*
 * KING AGENT Desktop Preload Script
 * Copyright (C) 2026 KING AGENT. All rights reserved.
 */

'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  appName: 'KING AGENT',
  openWindow: address => ipcRenderer.invoke('king-agent:open-window', address),
  getConfig: () => ipcRenderer.invoke('king-agent:get-config'),
  setServerUrl: url => ipcRenderer.invoke('king-agent:set-server-url', url),
});
