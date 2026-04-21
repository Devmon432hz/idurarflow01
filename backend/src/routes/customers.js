'use strict';

/**
 * Customers Routes
 * Matches frontend: base44.entities.Customer.list/create/update/delete/filter
 *
 * GET    /api/entities/Customer          - list all (sort, filter)
 * GET    /api/entities/Customer/:id      - get one
 * POST   /api/entities/Customer          - create
 * PUT    /api/entities/Customer/:id      - update
 * DELETE /api/entities/Customer/:id      - delete
 * POST   /api/entities/Customer/filter   - filter by field(s)
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'customers';

const SORTABLE = ['name', 'email', 'country', 'status', 'type', 'created_at', 'updated_at'];
const UPDATABLE = ['type', 'name', 'email', 'phone', 'country', 'city', 'address', 'website', 'status'];

function parseSort(s) {
  if (!s) return { col: 'created_at', dir: 'DESC' };
  const desc = s.startsWith('-');
  const raw = desc ? s.slice(1) : s;
  const col = SORTABLE.includes(raw) ? raw : (raw === 'created_date' ? 'created_at' : 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

// ── GET / ──────────────────────────────────────────────────────────────
router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const { col, dir } = parseSort(req.query.sort || req.query._sort || '-created_at');
    const limit = Math.min(parseInt(req.query.limit) || 500, 1000);
    let rows = db.prepare(`SELECT * FROM ${TABLE} ORDER BY ${col} ${dir} LIMIT ?`).all(limit);
    res.json(rows);
  } catch (err) { next(err); }
});

// ── POST /filter ───────────────────────────────────────────────────────
// Frontend calls: Customer.filter({ id }) or Customer.filter({ customer_id: x })
router.post('/filter', (req, res, next) => {
  try {
    const db = getDb();
    const filters = req.body || {};
    const whereClauses = [];
    const params = [];
    const allowed = ['id', 'status', 'type', 'name', 'email'];
    for (const [k, v] of Object.entries(filters)) {
      if (allowed.includes(k)) { whereClauses.push(`${k} = ?`); params.push(v); }
    }
    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM ${TABLE} ${where} ORDER BY created_at DESC`).all(...params);
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /:id ───────────────────────────────────────────────────────────
router.get('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Customer not found' });
    res.json(row);
  } catch (err) { next(err); }
});

// ── POST / ─────────────────────────────────────────────────────────────
router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const { type = 'company', name, email = '', phone = '', country = '', city = '', address = '', website = '', status = 'active' } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required.' });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO ${TABLE} (id, type, name, email, phone, country, city, address, website, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, type, name.trim(), email, phone, country, city, address, website, status);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { name });
    res.status(201).json(row);
  } catch (err) { next(err); }
});

// ── PUT /:id ───────────────────────────────────────────────────────────
router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Customer not found' });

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

// ── DELETE /:id ────────────────────────────────────────────────────────
router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Customer not found' });
    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
