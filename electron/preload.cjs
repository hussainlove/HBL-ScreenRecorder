const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('hblDesktop', {
  isElectron: true,
  platform: process.platform,
});
