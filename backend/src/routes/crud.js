'use strict';

/**
 * Generic CRUD helper.
 * Used by customers, products, people, expenses.
 *
 * Supports:
 *   GET    /             - list (sort, limit, filter via query params)
 *   GET    /:id          - get one
 *   POST   /             - create
 *   PUT    /:id          - full update
 *   PATCH  /:id          - partial update
 *   DELETE /:id          - delete
 */

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

/**
 * Parse a sort string like "-created_date" → { col, dir }
 * Prefix "-" means DESC, no prefix means ASC.
 */
function parseSort(sortStr, allowedCols, defaultCol = 'created_at') {
  if (!sortStr) return { col: defaultCol, dir: 'DESC' };
  const desc = sortStr.startsWith('-');
  const raw = desc ? sortStr.slice(1) : sortStr;
  // Map frontend field aliases to DB columns
  const colMap = { created_date: 'created_at', updated_date: 'updated_at' };
  const col = allowedCols.includes(raw) ? raw : (colMap[raw] && allowedCols.includes(colMap[raw]) ? colMap[raw] : defaultCol);
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

/**
 * Build a list handler for a table.
 *
 * @param {string} table       - SQLite table name
 * @param {string[]} cols      - sortable columns
 * @param {string[]} filterCols - columns allowed as WHERE filters (from query params)
 * @param {Function} [transform] - optional fn(row) → row to transform output
 */
function makeListHandler(table, cols, filterCols = [], transform = null) {
  return (req, res, next) => {
    try {
      const db = getDb();
      const sort = req.query.sort || '-created_at';
      const limit = Math.min(parseInt(req.query.limit) || 500, 1000);
      const { col, dir } = parseSort(sort, cols);

      const whereClauses = [];
      const params = [];

      // Support filter by any allowed column via query param
      for (const fc of filterCols) {
        if (req.query[fc] !== undefined) {
          whereClauses.push(`${fc} = ?`);
          params.push(req.query[fc]);
        }
      }

      // Support simple text search via ?search=
      if (req.query.search && req.query.search_field) {
        whereClauses.push(`${req.query.search_field} LIKE ?`);
        params.push(`%${req.query.search}%`);
      }

      const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
      const sql = `SELECT * FROM ${table} ${where} ORDER BY ${col} ${dir} LIMIT ?`;
      params.push(limit);

      let rows = db.prepare(sql).all(...params);
      if (transform) rows = rows.map(transform);
      res.json(rows);
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Build a get-one handler.
 */
function makeGetOneHandler(table, transform = null) {
  return (req, res, next) => {
    try {
      const db = getDb();
      let row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
      if (!row) return res.status(404).json({ error: 'Not found' });
      if (transform) row = transform(row);
      res.json(row);
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Build a create handler.
 *
 * @param {string} table
 * @param {Function} prepareData(body, id) → object with column values
 * @param {Function} [transform]
 */
function makeCreateHandler(table, prepareData, transform = null) {
  return (req, res, next) => {
    try {
      const db = getDb();
      const id = uuidv4();
      const data = prepareData(req.body, id);

      const cols = Object.keys(data);
      const placeholders = cols.map(() => '?').join(', ');
      const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;
      db.prepare(sql).run(...Object.values(data));

      let row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
      if (transform) row = transform(row);

      audit(req, 'CREATE', table, id, data);
      res.status(201).json(row);
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Build an update handler (PUT or PATCH).
 *
 * @param {string} table
 * @param {string[]} allowedFields - fields allowed to be updated
 * @param {Function} [transform]
 */
function makeUpdateHandler(table, allowedFields, transform = null) {
  return (req, res, next) => {
    try {
      const db = getDb();
      const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Not found' });

      const updates = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid fields to update.' });
      }
      updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

      const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
      const sql = `UPDATE ${table} SET ${setClauses} WHERE id = ?`;
      db.prepare(sql).run(...Object.values(updates), req.params.id);

      let row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
      if (transform) row = transform(row);

      audit(req, 'UPDATE', table, req.params.id, updates);
      res.json(row);
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Build a delete handler.
 */
function makeDeleteHandler(table) {
  return (req, res, next) => {
    try {
      const db = getDb();
      const existing = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Not found' });

      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
      audit(req, 'DELETE', table, req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  parseSort,
  makeListHandler,
  makeGetOneHandler,
  makeCreateHandler,
  makeUpdateHandler,
  makeDeleteHandler,
};
