const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbDir = path.resolve(__dirname, '../../database');
const defaultDbPath = path.join(dbDir, 'lab12.db');
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : defaultDbPath;

const schemaPath = path.join(dbDir, 'schema.sql');
const seedPath = path.join(dbDir, 'seed.sql');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    dbInstance = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('Failed to open SQLite database:', err.message);
      }
    });
    dbInstance.run('PRAGMA foreign_keys = ON');
  }
  return dbInstance;
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function exec(sql) {
  return new Promise((resolve, reject) => {
    getDb().exec(sql, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function initDatabase({ seed = true } = {}) {
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await exec(schemaSql);

  if (seed) {
    const countRow = await get('SELECT COUNT(*) AS count FROM tasks');
    const catRow = await get('SELECT COUNT(*) AS count FROM categories');
    const userRow = await get('SELECT COUNT(*) AS count FROM users');

    if (countRow.count === 0 && catRow.count === 0 && userRow.count === 0) {
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      await exec(seedSql);
    }
  }

  return dbPath;
}

function closeDb() {
  return new Promise((resolve, reject) => {
    if (!dbInstance) return resolve();
    dbInstance.close((err) => {
      dbInstance = null;
      if (err) return reject(err);
      resolve();
    });
  });
}

module.exports = {
  dbPath,
  getDb,
  run,
  get,
  all,
  exec,
  initDatabase,
  closeDb,
};
