'use strict';

/**
 * Quotes Routes
 * Identical structure to invoices, different table + fields.
 *
 * GET    /api/entities/Quote
 * GET    /api/entities/Quote/:id
 * POST   /api/entities/Quote
 * PUT    /api/entities/Quote/:id
 * DELETE /api/entities/Quote/:id
 * POST   /api/entities/Quote/filter
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'quotes';

function transform(row) {
  if (!row) return null;
  return {
    ...row,
    items: tryParseJson(row.items_json, []),
    subtotal: row.subtotal_inr,
    tax_total: row.tax_total_inr,
    total: row.total_inr,
  };
}

function tryParseJson(str, fallback) {
  try { return JSON.parse(str || '[]'); } catch { return fallback; }
}

function parseSort(s) {
  const SORTABLE = ['quote_number', 'customer_name', 'date', 'expiry_date', 'total_inr', 'status', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const aliasMap = { created_date: 'created_at', total: 'total_inr' };
  const col = SORTABLE.includes(raw) ? raw : (aliasMap[raw] || 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

function getNextQuoteNumber(db) {
  const settings = db.prepare(`SELECT quote_prefix FROM settings WHERE id = 'global'`).get();
  const prefix = settings?.quote_prefix || 'QT-';
  const last = db.prepare(`
    SELECT quote_number FROM quotes 
    WHERE quote_number LIKE ? 
    ORDER BY created_at DESC LIMIT 1
  `).get(`${prefix}%`);
  if (!last) return `${prefix}001`;
  const num = parseInt(last.quote_number.replace(prefix, '')) || 0;
  return `${prefix}${String(num + 1).padStart(3, '0')}`;
}

// ── GET / ──────────────────────────────────────────────────────────────
router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const { col, dir } = parseSort(req.query.sort || '-created_at');
    const limit = Math.min(parseInt(req.query.limit) || 500, 1000);
    const rows = db.prepare(`SELECT * FROM ${TABLE} ORDER BY ${col} ${dir} LIMIT ?`).all(limit);
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

// ── POST /filter ───────────────────────────────────────────────────────
router.post('/filter', (req, res, next) => {
  try {
    const db = getDb();
    const filters = req.body || {};
    const whereClauses = [];
    const params = [];
    const allowed = ['id', 'customer_id', 'status', 'quote_number'];
    for (const [k, v] of Object.entries(filters)) {
      if (allowed.includes(k)) { whereClauses.push(`${k} = ?`); params.push(v); }
    }
    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM ${TABLE} ${where} ORDER BY created_at DESC`).all(...params);
    res.json(rows.map(transform));
  } catch (err) { next(err); }
});

// ── GET /:id ───────────────────────────────────────────────────────────
router.get('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Quote not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── POST / ─────────────────────────────────────────────────────────────
router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const {
      quote_number,
      customer_id, customer_name = '',
      date, expiry_date = '',
      items = [],
      subtotal, subtotal_inr,
      tax_total, tax_total_inr,
      total, total_inr,
      status = 'draft',
      notes = '',
      currency = 'INR',
    } = req.body;

    if (!customer_id) return res.status(400).json({ error: 'customer_id is required.' });
    if (!date) return res.status(400).json({ error: 'date is required.' });

    const cust = db.prepare(`SELECT name FROM customers WHERE id = ?`).get(customer_id);
    if (!cust) return res.status(400).json({ error: 'Customer not found.' });

    const id = uuidv4();
    const qNum = quote_number || getNextQuoteNumber(db);
    const sub = parseFloat(subtotal_inr ?? subtotal ?? 0);
    const tax = parseFloat(tax_total_inr ?? tax_total ?? 0);
    const tot = parseFloat(total_inr ?? total ?? (sub + tax));

    db.prepare(`
      INSERT INTO ${TABLE}
        (id, quote_number, customer_id, customer_name, date, expiry_date,
         items_json, subtotal_inr, tax_total_inr, total_inr,
         status, notes, currency)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, qNum,
      customer_id, customer_name || cust.name,
      date, expiry_date,
      JSON.stringify(items),
      sub, tax, tot,
      status, notes, currency
    );

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { quote_number: qNum, customer_id, total: tot });
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

// ── PUT /:id ───────────────────────────────────────────────────────────
router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Quote not found' });

    const UPDATABLE = ['quote_number', 'customer_id', 'customer_name', 'date', 'expiry_date', 'status', 'notes', 'currency'];
    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    if (req.body.items !== undefined) updates.items_json = JSON.stringify(req.body.items);
    if (req.body.subtotal !== undefined) updates.subtotal_inr = parseFloat(req.body.subtotal) || 0;
    if (req.body.subtotal_inr !== undefined) updates.subtotal_inr = parseFloat(req.body.subtotal_inr) || 0;
    if (req.body.tax_total !== undefined) updates.tax_total_inr = parseFloat(req.body.tax_total) || 0;
    if (req.body.tax_total_inr !== undefined) updates.tax_total_inr = parseFloat(req.body.tax_total_inr) || 0;
    if (req.body.total !== undefined) updates.total_inr = parseFloat(req.body.total) || 0;
    if (req.body.total_inr !== undefined) updates.total_inr = parseFloat(req.body.total_inr) || 0;

    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE ${TABLE} SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', TABLE, req.params.id, updates);
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── DELETE /:id ────────────────────────────────────────────────────────
router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Quote not found' });
    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
