'use strict';

/**
 * Payments Routes
 * On create/update: automatically updates parent invoice's paid_amount and status.
 *
 * GET    /api/entities/Payment
 * GET    /api/entities/Payment/:id
 * POST   /api/entities/Payment
 * PUT    /api/entities/Payment/:id
 * DELETE /api/entities/Payment/:id
 * POST   /api/entities/Payment/filter
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'payments';

function transform(row) {
  if (!row) return null;
  return { ...row, amount: row.amount_inr };
}

function parseSort(s) {
  const SORTABLE = ['payment_number', 'customer_name', 'amount_inr', 'date', 'method', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const aliasMap = { created_date: 'created_at', amount: 'amount_inr' };
  const col = SORTABLE.includes(raw) ? raw : (aliasMap[raw] || 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

function getNextPaymentNumber(db) {
  const settings = db.prepare(`SELECT payment_prefix FROM settings WHERE id = 'global'`).get();
  const prefix = settings?.payment_prefix || 'PAY-';
  const last = db.prepare(`
    SELECT payment_number FROM payments 
    WHERE payment_number LIKE ? 
    ORDER BY created_at DESC LIMIT 1
  `).get(`${prefix}%`);
  if (!last) return `${prefix}001`;
  const num = parseInt(last.payment_number.replace(prefix, '')) || 0;
  return `${prefix}${String(num + 1).padStart(3, '0')}`;
}

/**
 * Recalculate paid_amount and status on the parent invoice
 * based on the sum of all payments linked to it.
 */
function syncInvoicePaidAmount(db, invoiceId) {
  if (!invoiceId) return;
  const inv = db.prepare(`SELECT total_inr FROM invoices WHERE id = ?`).get(invoiceId);
  if (!inv) return;

  const { total_paid } = db.prepare(
    `SELECT COALESCE(SUM(amount_inr), 0) as total_paid FROM payments WHERE invoice_id = ?`
  ).get(invoiceId);

  let newStatus;
  if (total_paid <= 0) {
    newStatus = 'pending';
  } else if (total_paid >= inv.total_inr) {
    newStatus = 'paid';
  } else {
    newStatus = 'partially_paid';
  }

  db.prepare(`
    UPDATE invoices SET paid_amount_inr = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(total_paid, newStatus, invoiceId);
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
    const allowed = ['id', 'invoice_id', 'customer_id', 'method'];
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
    if (!row) return res.status(404).json({ error: 'Payment not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── POST / ─────────────────────────────────────────────────────────────
router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const {
      payment_number,
      invoice_id, invoice_number = '',
      customer_id, customer_name = '',
      amount, amount_inr,
      date,
      method = 'bank_transfer',
      reference = '',
      notes = '',
      currency = 'INR',
    } = req.body;

    if (!invoice_id) return res.status(400).json({ error: 'invoice_id is required.' });
    if (!date) return res.status(400).json({ error: 'date is required.' });

    const amtVal = parseFloat(amount_inr ?? amount ?? 0);
    if (isNaN(amtVal) || amtVal <= 0) {
      return res.status(400).json({ error: 'amount must be a positive number.' });
    }

    const inv = db.prepare(`SELECT id, invoice_number, customer_id, customer_name FROM invoices WHERE id = ?`).get(invoice_id);
    if (!inv) return res.status(400).json({ error: 'Invoice not found.' });

    const id = uuidv4();
    const payNum = payment_number || getNextPaymentNumber(db);

    db.prepare(`
      INSERT INTO ${TABLE}
        (id, payment_number, invoice_id, invoice_number, customer_id, customer_name,
         amount_inr, date, method, reference, notes, currency)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, payNum,
      invoice_id, invoice_number || inv.invoice_number,
      customer_id || inv.customer_id,
      customer_name || inv.customer_name,
      amtVal, date, method, reference, notes, currency
    );

    // Keep invoice paid_amount in sync
    syncInvoicePaidAmount(db, invoice_id);

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { payment_number: payNum, invoice_id, amount_inr: amtVal });
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

// ── PUT /:id ───────────────────────────────────────────────────────────
router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    const UPDATABLE = ['payment_number', 'invoice_id', 'invoice_number', 'customer_id', 'customer_name', 'date', 'method', 'reference', 'notes', 'currency'];
    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    if (req.body.amount_inr !== undefined) updates.amount_inr = parseFloat(req.body.amount_inr) || 0;
    if (req.body.amount !== undefined && updates.amount_inr === undefined) {
      updates.amount_inr = parseFloat(req.body.amount) || 0;
    }
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE ${TABLE} SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);

    // Sync both old and new invoice if invoice_id changed
    syncInvoicePaidAmount(db, existing.invoice_id);
    if (updates.invoice_id && updates.invoice_id !== existing.invoice_id) {
      syncInvoicePaidAmount(db, updates.invoice_id);
    }

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', TABLE, req.params.id, updates);
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── DELETE /:id ────────────────────────────────────────────────────────
router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    syncInvoicePaidAmount(db, existing.invoice_id);
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
