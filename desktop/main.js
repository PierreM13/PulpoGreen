const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');
const { createDb, STORES } = require('./sqlite-db');

let db = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
}

app.whenReady().then(async () => {
  db = await createDb(path.join(app.getPath('userData'), 'pulpogreen.db'));
  for (const store of STORES) {
    ipcMain.handle(`db:getAll:${store}`, () => db.getAll(store));
    ipcMain.handle(`db:put:${store}`, (event, value) => db.put(store, value));
    ipcMain.handle(`db:remove:${store}`, (event, id) => db.remove(store, id));
    ipcMain.handle(`db:getByIndex:${store}`, (event, index, value) => db.getByIndex(store, index, value));
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (db) db.close();
  if (process.platform !== 'darwin') app.quit();
});
