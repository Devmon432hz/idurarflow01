'use strict';

/**
 * Products Routes
 * GET    /api/entities/Product
 * GET    /api/entities/Product/:id
 * POST   /api/entities/Product
 * PUT    /api/entities/Product/:id
 * DELETE /api/entities/Product/:id
 * POST   /api/entities/Product/filter
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'products';
const UPDATABLE = ['name', 'description', 'category', 'price_inr', 'cost_price', 'selling_price', 'inventory_quantity', 'tax_rate', 'status'];

// Transform DB row → API response (expose price as "price" for frontend compat)
function transform(row) {
  if (!row) return null;
  return {
    ...row,
    price: row.selling_price || row.price_inr,
    amount: row.selling_price || row.price_inr,
  };
}

function parseSort(s) {
  const SORTABLE = ['name', 'category', 'price_inr', 'tax_rate', 'status', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const mapAlias = { price: 'price_inr', created_date: 'created_at' };
  const col = SORTABLE.includes(raw) ? raw : (mapAlias[raw] || 'created_at');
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
    if (!row) return res.status(404).json({ error: 'Product not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const { name, description = '', category = 'goods',
            price, price_inr,
            cost_price = 0, selling_price = 0, inventory_quantity = 0,
            tax_rate = 0, status = 'active' } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required.' });
    const priceVal = parseFloat(selling_price || price_inr || price || 0);
    if (isNaN(priceVal) || priceVal < 0) return res.status(400).json({ error: 'price must be a non-negative number.' });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO ${TABLE} (id, name, description, category, price_inr, cost_price, selling_price, inventory_quantity, tax_rate, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name.trim(), description, category, priceVal,
      parseFloat(cost_price) || 0,
      parseFloat(selling_price) || priceVal,
      parseFloat(inventory_quantity) || 0,
      parseFloat(tax_rate) || 0, status);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { name, price_inr: priceVal });
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    // Accept "price" as alias for price_inr
    if (req.body.price !== undefined && updates.price_inr === undefined) {
      updates.price_inr = parseFloat(req.body.price) || 0;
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
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
