const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('calculator', {
  selfDestruct: () => ipcRenderer.send('self-destruct')
});
