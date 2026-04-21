'use strict';

/**
 * People (Contacts) Routes
 * GET    /api/entities/Person
 * GET    /api/entities/Person/:id
 * POST   /api/entities/Person
 * PUT    /api/entities/Person/:id
 * DELETE /api/entities/Person/:id
 * POST   /api/entities/Person/filter
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'people';
const UPDATABLE = ['first_name', 'last_name', 'email', 'phone', 'company', 'customer_id', 'position', 'status'];

function parseSort(s) {
  const SORTABLE = ['first_name', 'last_name', 'email', 'company', 'position', 'status', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const aliasMap = { created_date: 'created_at' };
  const col = SORTABLE.includes(raw) ? raw : (aliasMap[raw] || 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const { col, dir } = parseSort(req.query.sort || '-created_at');
    const limit = Math.min(parseInt(req.query.limit) || 500, 1000);
    const rows = db.prepare(`SELECT * FROM ${TABLE} ORDER BY ${col} ${dir} LIMIT ?`).all(limit);
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/filter', (req, res, next) => {
  try {
    const db = getDb();
    const filters = req.body || {};
    const whereClauses = [];
    const params = [];
    const allowed = ['id', 'customer_id', 'status', 'email'];
    for (const [k, v] of Object.entries(filters)) {
      if (allowed.includes(k)) { whereClauses.push(`${k} = ?`); params.push(v); }
    }
    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM ${TABLE} ${where} ORDER BY first_name ASC`).all(...params);
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Person not found' });
    res.json(row);
  } catch (err) { next(err); }
});

router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const { first_name, last_name, email = '', phone = '', company = '', customer_id = null, position = '', status = 'active' } = req.body;
    if (!first_name) return res.status(400).json({ error: 'first_name is required.' });
    if (!last_name) return res.status(400).json({ error: 'last_name is required.' });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO ${TABLE} (id, first_name, last_name, email, phone, company, customer_id, position, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, first_name.trim(), last_name.trim(), email, phone, company, customer_id || null, position, status);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { first_name, last_name });
    res.status(201).json(row);
  } catch (err) { next(err); }
});

router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Person not found' });

    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid fields.' });
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE ${TABLE} SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', TABLE, req.params.id, updates);
    res.json(row);
  } catch (err) { next(err); }
});

router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Person not found' });
    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
