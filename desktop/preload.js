const { contextBridge, ipcRenderer } = require('electron');

const STORES = ['plants', 'works', 'paths', 'zones', 'species', 'optypes', 'plans'];

contextBridge.exposeInMainWorld('__pulpoDesktop', {
  db: {
    getAll: (store) => ipcRenderer.invoke(`db:getAll:${store}`),
    put: (store, value) => ipcRenderer.invoke(`db:put:${store}`, value),
    remove: (store, id) => ipcRenderer.invoke(`db:remove:${store}`, id),
    getByIndex: (store, index, value) => ipcRenderer.invoke(`db:getByIndex:${store}`, index, value),
  },
});
