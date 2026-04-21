'use strict';

const Database = require('better-sqlite3');
const path = require('path');
const { initializeSchema } = require('./schema');

let _db = null;

function getDb() {
  if (_db) return _db;

  // When packaged as .exe, store DB next to the executable
  // Otherwise store in backend folder
  const isExe = process.pkg !== undefined;
  const dbDir = isExe ? path.dirname(process.execPath) : path.join(__dirname, '..', '..');
  const dbPath = path.join(dbDir, 'database.db');

  console.log(`[DB] Opening database at: ${dbPath}`);
  _db = new Database(dbPath);
  initializeSchema(_db);
  return _db;
}

module.exports = { getDb };
