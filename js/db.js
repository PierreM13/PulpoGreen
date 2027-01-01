const PulpoDB = (() => {
  if (window.__pulpoDesktop) {
    const api = window.__pulpoDesktop.db;
    return {
      getAll: (store) => api.getAll(store),
      put: (store, value) => api.put(store, value),
      remove: (store, id) => api.remove(store, id),
      getByIndex: (store, index, value) => api.getByIndex(store, index, value),
    };
  }
  const DB_NAME = 'pulpogreen';
  const DB_VERSION = 4;
  let dbPromise = null;

  function open() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('plants')) {
            db.createObjectStore('plants', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('works')) {
            const works = db.createObjectStore('works', { keyPath: 'id' });
            works.createIndex('plantId', 'plantId', { unique: false });
          }
          if (!db.objectStoreNames.contains('paths')) {
            db.createObjectStore('paths', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('zones')) {
            db.createObjectStore('zones', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('optypes')) {
            db.createObjectStore('optypes', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('species')) {
            db.createObjectStore('species', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('plans')) {
            db.createObjectStore('plans', { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return dbPromise;
  }

  function run(store, mode, operation) {
    return open().then((db) => new Promise((resolve, reject) => {
      const request = operation(db.transaction(store, mode).objectStore(store));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  }

  return {
    getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
    put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
    remove: (store, id) => run(store, 'readwrite', (s) => s.delete(id)),
    getByIndex: (store, index, value) =>
      run(store, 'readonly', (s) => s.index(index).getAll(value)),
  };
})();
