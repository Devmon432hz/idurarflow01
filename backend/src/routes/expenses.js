'use strict';

/**
 * Expenses Routes
 * GET    /api/entities/Expense
 * GET    /api/entities/Expense/:id
 * POST   /api/entities/Expense
 * PUT    /api/entities/Expense/:id
 * DELETE /api/entities/Expense/:id
 * POST   /api/entities/Expense/filter
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'expenses';
const UPDATABLE = ['name', 'category', 'amount_inr', 'date', 'description', 'reference', 'currency', 'status'];

function transform(row) {
  if (!row) return null;
  return { ...row, amount: row.amount_inr };
}

function parseSort(s) {
  const SORTABLE = ['name', 'category', 'amount_inr', 'date', 'status', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const aliasMap = { created_date: 'created_at', amount: 'amount_inr' };
  const col = SORTABLE.includes(raw) ? raw : (aliasMap[raw] || 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const { col, dir } = parseSort(req.query.sort || '-created_at');
    const limit = Math.min(parseInt(req.query.limit) || 500, 1000);
    const rows = db.prepare(`SELECT * FROM ${TABLE} ORDER BY ${col} ${dir} LIMIT ?`).all(limit);
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

router.post('/filter', (req, res, next) => {
  try {
    const db = getDb();
    const filters = req.body || {};
    const whereClauses = [];
    const params = [];
    for (const [k, v] of Object.entries(filters)) {
      if (['id', 'status', 'category'].includes(k)) { whereClauses.push(`${k} = ?`); params.push(v); }
    }
    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM ${TABLE} ${where} ORDER BY created_at DESC`).all(...params);
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

router.get('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Expense not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const {
      name, category = 'other',
      amount, amount_inr,
      date, description = '', reference = '',
      currency = 'INR', status = 'pending',
    } = req.body;

    if (!name) return res.status(400).json({ error: 'name is required.' });
    if (!date) return res.status(400).json({ error: 'date is required.' });
    const amtVal = parseFloat(amount_inr ?? amount ?? 0);
    if (isNaN(amtVal) || amtVal < 0) return res.status(400).json({ error: 'amount must be non-negative.' });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO ${TABLE} (id, name, category, amount_inr, date, description, reference, currency, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name.trim(), category, amtVal, date, description, reference, currency, status);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { name, amount_inr: amtVal });
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    if (req.body.amount !== undefined && updates.amount_inr === undefined) {
      updates.amount_inr = parseFloat(req.body.amount) || 0;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid fields.' });
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE ${TABLE} SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', TABLE, req.params.id, updates);
    res.json(transform(row));
  } catch (err) { next(err); }
});

router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });
    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
