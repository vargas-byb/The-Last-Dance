const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  call: async (...a) => { const r = await ipcRenderer.invoke('call', ...a); if (r.error) throw new Error(r.error); return r.ok; },
  on: (ch, fn) => ['progress', 'log', 'exit'].includes(ch) && ipcRenderer.on(ch, (_e, v) => fn(v)),
});
