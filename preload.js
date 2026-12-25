const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('calculator', {
  version: () => ipcRenderer.sendSync('get-version'),
  selfDestruct: () => ipcRenderer.send('self-destruct')
});
