const fs = require('fs');
const initSqlJs = require('sql.js');

const STORES = ['plants', 'works', 'paths', 'zones', 'species', 'optypes', 'plans'];

function checkStore(store) {
  if (!STORES.includes(store)) {
    throw new Error(`Store inconnu : ${store}`);
  }
}

async function createDb(dbPath) {
  const SQL = await initSqlJs({
    locateFile: (file) => require.resolve(`sql.js/dist/${file}`),
  });
  const db = fs.existsSync(dbPath)
    ? new SQL.Database(fs.readFileSync(dbPath))
    : new SQL.Database();
  for (const store of STORES) {
    db.run(`CREATE TABLE IF NOT EXISTS ${store} (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
  }
  const persist = () => fs.writeFileSync(dbPath, Buffer.from(db.export()));
  return {
    async getAll(store) {
      checkStore(store);
      const result = db.exec(`SELECT data FROM ${store}`);
      if (result.length === 0) return [];
      return result[0].values.map((row) => JSON.parse(row[0]));
    },
    async put(store, value) {
      checkStore(store);
      db.run(
        `INSERT INTO ${store} (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
        [value.id, JSON.stringify(value)],
      );
      persist();
    },
    async remove(store, id) {
      checkStore(store);
      db.run(`DELETE FROM ${store} WHERE id = ?`, [id]);
      persist();
    },
    async getByIndex(store, index, value) {
      checkStore(store);
      const result = db.exec(`SELECT data FROM ${store}`);
      if (result.length === 0) return [];
      return result[0].values
        .map((row) => JSON.parse(row[0]))
        .filter((item) => item[index] === value);
    },
    close() {
      db.close();
    },
  };
}

module.exports = { createDb, STORES };
