const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('calculator', {
  version: () => ipcRenderer.sendSync('get-version'),
  getDestructEnabled: () => ipcRenderer.sendSync('get-destruct-enabled'),
  selfDestruct: () => ipcRenderer.send('self-destruct')
});
