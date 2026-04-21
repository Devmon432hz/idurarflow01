'use strict';
/**
 * Taxes Routes
 * GET  /api/entities/Tax        - list all taxes
 * GET  /api/entities/Tax/:id    - get one
 * POST /api/entities/Tax        - create
 * PUT  /api/entities/Tax/:id    - update
 * DELETE /api/entities/Tax/:id  - delete
 */
const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

function transform(row) {
  return row ? { ...row, is_active: row.is_active === 1 } : null;
}

router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const rows = db.prepare(`SELECT * FROM taxes ORDER BY name ASC`).all();
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

router.post('/filter', (req, res, next) => {
  try {
    const db = getDb();
    const rows = db.prepare(`SELECT * FROM taxes ORDER BY name ASC`).all();
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

router.get('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM taxes WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Tax not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const { name, rate, type = 'percentage' } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required.' });
    const id = uuidv4();
    db.prepare(`INSERT INTO taxes (id, name, rate, type) VALUES (?, ?, ?, ?)`)
      .run(id, name, parseFloat(rate) || 0, type);
    const row = db.prepare(`SELECT * FROM taxes WHERE id = ?`).get(id);
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM taxes WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Tax not found' });
    const { name, rate, type, is_active } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (rate !== undefined) updates.rate = parseFloat(rate) || 0;
    if (type !== undefined) updates.type = type;
    if (is_active !== undefined) updates.is_active = is_active ? 1 : 0;
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE taxes SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);
    const row = db.prepare(`SELECT * FROM taxes WHERE id = ?`).get(req.params.id);
    res.json(transform(row));
  } catch (err) { next(err); }
});

router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    db.prepare(`DELETE FROM taxes WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
