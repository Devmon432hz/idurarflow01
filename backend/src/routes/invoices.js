'use strict';

/**
 * Invoices Routes — Extended for Kaya Marbles & Designer
 *
 * Marble invoice item fields:
 *   particular, length (mm), width (mm), sqft, quantity, rate, amount, cost_price
 *
 * SqFt formula: (length × width) / 929.03
 * Amount      : sqft × quantity × rate
 * Profit      : (rate - cost_price) × sqft × quantity  per line, summed
 *
 * GST:
 *   SGST = subtotal × sgst_rate / 100
 *   CGST = subtotal × cgst_rate / 100
 *   grand_total = subtotal + sgst + cgst + round_off
 *
 * Inventory:
 *   On CREATE: deduct quantity from products.inventory_quantity
 *   On UPDATE: revert old deduction, apply new
 *   On DELETE: revert deduction
 */

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { audit } = require('../middleware/audit');

const TABLE = 'invoices';

// ── Helpers ────────────────────────────────────────────────────────────

function tryParseJson(str, fallback = []) {
  try { return JSON.parse(str || '[]'); } catch { return fallback; }
}

function transform(row) {
  if (!row) return null;
  const items = tryParseJson(row.items_json, []);
  return {
    ...row,
    items,
    subtotal:     row.subtotal_inr,
    tax_total:    row.tax_total_inr,
    total:        row.total_inr,
    grand_total:  row.grand_total_inr,
    paid_amount:  row.paid_amount_inr,
    sgst:         row.sgst_inr,
    cgst:         row.cgst_inr,
    profit:       row.profit_inr,
    round_off:    row.round_off_inr,
  };
}

function parseSort(s) {
  const SORTABLE = ['invoice_number', 'customer_name', 'date', 'due_date', 'total_inr', 'paid_amount_inr', 'status', 'created_at'];
  const desc = s && s.startsWith('-');
  const raw = desc ? s.slice(1) : (s || 'created_at');
  const aliasMap = { created_date: 'created_at', total: 'total_inr', paid_amount: 'paid_amount_inr' };
  const col = SORTABLE.includes(raw) ? raw : (aliasMap[raw] || 'created_at');
  return { col, dir: desc ? 'DESC' : 'ASC' };
}

function getNextInvoiceNumber(db) {
  const settings = db.prepare(`SELECT invoice_prefix FROM settings WHERE id = 'global'`).get();
  const prefix = settings?.invoice_prefix || 'INV-';
  const last = db.prepare(`
    SELECT invoice_number FROM invoices 
    WHERE invoice_number LIKE ? 
    ORDER BY created_at DESC LIMIT 1
  `).get(`${prefix}%`);
  if (!last) return `${prefix}001`;
  const num = parseInt(last.invoice_number.replace(prefix, '')) || 0;
  return `${prefix}${String(num + 1).padStart(3, '0')}`;
}

/**
 * Recalculate totals from items array with server-side validation.
 * Marble industry: amount = sqft × quantity × rate where sqft = length × width
 * Falls back to generic unit_price / total if marble fields absent.
 */
function calcTotals(items, sgstRate = 9, cgstRate = 9) {
  let subtotal = 0;
  let profit = 0;

  for (const item of items) {
    const qty       = parseFloat(item.quantity)   || 0;
    const rate      = parseFloat(item.rate ?? item.unit_price) || 0;
    const costPrice = parseFloat(item.cost_price) || 0;

    let amount;
    
    // Server-side validation: Recalculate sqft if length and width are provided
    if (item.length !== undefined && item.width !== undefined) {
      const length = parseFloat(item.length) || 0;
      const width = parseFloat(item.width) || 0;
      const calculatedSqft = length * width;
      
      // Update sqft to match server calculation
      item.sqft = calculatedSqft.toString();
      
      // Marble line item: amount = sqft × quantity × rate
      amount = calculatedSqft * qty * rate;
      // Profit = (rate - cost_price) × sqft × qty
      profit += (rate - costPrice) * calculatedSqft * qty;
    } else if (item.sqft !== undefined) {
      // Use provided sqft but validate calculation
      const sqft = parseFloat(item.sqft) || 0;
      amount = sqft * qty * rate;
      profit += (rate - costPrice) * sqft * qty;
    } else {
      // Generic line item fallback
      amount = qty * rate;
      profit += (rate - costPrice) * qty;
    }
    
    // Update amount with server-calculated value
    item.amount = Math.round(amount * 100) / 100;
    subtotal += amount;
  }

  const sgst       = Math.round(subtotal * sgstRate) / 100;
  const cgst       = Math.round(subtotal * cgstRate) / 100;
  const taxTotal   = sgst + cgst;
  const rawTotal   = subtotal + taxTotal;
  const roundOff   = Math.round(rawTotal) - rawTotal;
  const grandTotal = Math.round(rawTotal);

  return {
    subtotal:  Math.round(subtotal * 100) / 100,
    sgst:      Math.round(sgst * 100) / 100,
    cgst:      Math.round(cgst * 100) / 100,
    taxTotal:  Math.round(taxTotal * 100) / 100,
    roundOff:  Math.round(roundOff * 100) / 100,
    grandTotal,
    profit:    Math.round(profit * 100) / 100,
  };
}

/** Deduct item quantities from products.inventory_quantity (in a transaction) */
function deductInventory(db, items) {
  for (const item of items) {
    if (!item.product_id) continue;
    const qty = parseFloat(item.quantity) || 0;
    if (qty <= 0) continue;
    db.prepare(`
      UPDATE products SET inventory_quantity = inventory_quantity - ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(qty, item.product_id);
  }
}

/** Restore (add back) item quantities to products.inventory_quantity */
function restoreInventory(db, items) {
  for (const item of items) {
    if (!item.product_id) continue;
    const qty = parseFloat(item.quantity) || 0;
    if (qty <= 0) continue;
    db.prepare(`
      UPDATE products SET inventory_quantity = inventory_quantity + ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(qty, item.product_id);
  }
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
    const allowed = ['id', 'customer_id', 'status', 'invoice_number'];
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
    if (!row) return res.status(404).json({ error: 'Invoice not found' });
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── POST / ─────────────────────────────────────────────────────────────
router.post('/', (req, res, next) => {
  try {
    const db = getDb();
    const {
      invoice_number,
      customer_id, customer_name = '',
      buyer_address = '', buyer_city = '', buyer_state = '', buyer_gst = '',
      date, due_date = '',
      order_number = '', transporter = '', lr_number = '',
      items = [],
      sgst_rate = 9, cgst_rate = 9,
      status = 'draft',
      notes = '',
      currency = 'INR',
    } = req.body;

    if (!customer_id) return res.status(400).json({ error: 'customer_id is required.' });
    if (!date)        return res.status(400).json({ error: 'date is required.' });

    const cust = db.prepare(`SELECT name, city, state, gst_number, address FROM customers WHERE id = ?`).get(customer_id);
    if (!cust) return res.status(400).json({ error: 'Customer not found.' });

    // Recalculate all totals server-side from items
    const totals = calcTotals(items, parseFloat(sgst_rate) || 9, parseFloat(cgst_rate) || 9);

    const id = uuidv4();
    const invNumber = invoice_number || getNextInvoiceNumber(db);

    const createTx = db.transaction(() => {
      db.prepare(`
        INSERT INTO ${TABLE}
          (id, invoice_number, customer_id, customer_name,
           buyer_address, buyer_city, buyer_state, buyer_gst,
           date, due_date, order_number, transporter, lr_number,
           items_json,
           subtotal_inr, sgst_rate, cgst_rate, sgst_inr, cgst_inr,
           tax_total_inr, round_off_inr, total_inr, grand_total_inr,
           paid_amount_inr, profit_inr, status, notes, currency)
        VALUES (?,?,?,?, ?,?,?,?, ?,?,?,?,?, ?, ?,?,?,?,?, ?,?,?,?, ?,?,?,?,?)
      `).run(
        id, invNumber, customer_id, customer_name || cust.name,
        buyer_address || cust.address || '',
        buyer_city    || cust.city   || '',
        buyer_state   || cust.state  || '',
        buyer_gst     || cust.gst_number || '',
        date, due_date, order_number, transporter, lr_number,
        JSON.stringify(items),
        totals.subtotal, parseFloat(sgst_rate) || 9, parseFloat(cgst_rate) || 9,
        totals.sgst, totals.cgst,
        totals.taxTotal, totals.roundOff, totals.subtotal + totals.taxTotal, totals.grandTotal,
        0, totals.profit, status, notes, currency,
      );
      // Deduct inventory for each line item that has a product_id
      deductInventory(db, items);
    });

    createTx();

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(id);
    audit(req, 'CREATE', TABLE, id, { invoice_number: invNumber, customer_id, grand_total: totals.grandTotal });
    res.status(201).json(transform(row));
  } catch (err) { next(err); }
});

// ── PUT /:id ───────────────────────────────────────────────────────────
router.put('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Invoice not found' });

    const UPDATABLE = [
      'invoice_number', 'customer_id', 'customer_name', 'date', 'due_date',
      'buyer_address', 'buyer_city', 'buyer_state', 'buyer_gst',
      'order_number', 'transporter', 'lr_number',
      'status', 'notes', 'currency',
    ];
    const updates = {};
    for (const f of UPDATABLE) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }

    let newItems = null;
    if (req.body.items !== undefined) {
      newItems = req.body.items;
    }

    const sgstRate = parseFloat(req.body.sgst_rate ?? existing.sgst_rate ?? 9);
    const cgstRate = parseFloat(req.body.cgst_rate ?? existing.cgst_rate ?? 9);

    const updateTx = db.transaction(() => {
      if (newItems !== null) {
        // Restore old inventory, deduct new
        const oldItems = tryParseJson(existing.items_json, []);
        restoreInventory(db, oldItems);
        deductInventory(db, newItems);

        const totals = calcTotals(newItems, sgstRate, cgstRate);
        updates.items_json      = JSON.stringify(newItems);
        updates.sgst_rate       = sgstRate;
        updates.cgst_rate       = cgstRate;
        updates.subtotal_inr    = totals.subtotal;
        updates.sgst_inr        = totals.sgst;
        updates.cgst_inr        = totals.cgst;
        updates.tax_total_inr   = totals.taxTotal;
        updates.round_off_inr   = totals.roundOff;
        updates.total_inr       = totals.subtotal + totals.taxTotal;
        updates.grand_total_inr = totals.grandTotal;
        updates.profit_inr      = totals.profit;
      }

      if (req.body.paid_amount !== undefined) updates.paid_amount_inr = parseFloat(req.body.paid_amount) || 0;
      if (req.body.paid_amount_inr !== undefined) updates.paid_amount_inr = parseFloat(req.body.paid_amount_inr) || 0;

      updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
      db.prepare(`UPDATE ${TABLE} SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);
    });

    updateTx();

    const row = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', TABLE, req.params.id, { status: updates.status });
    res.json(transform(row));
  } catch (err) { next(err); }
});

// ── DELETE /:id ────────────────────────────────────────────────────────
router.delete('/:id', (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM ${TABLE} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Invoice not found' });

    const payCount = db.prepare(`SELECT COUNT(*) as cnt FROM payments WHERE invoice_id = ?`).get(req.params.id);
    if (payCount.cnt > 0) {
      return res.status(409).json({ error: `Cannot delete: ${payCount.cnt} payment(s) linked. Delete payments first.` });
    }

    const deleteTx = db.transaction(() => {
      // Restore inventory before deleting
      const items = tryParseJson(existing.items_json, []);
      restoreInventory(db, items);
      db.prepare(`DELETE FROM ${TABLE} WHERE id = ?`).run(req.params.id);
    });

    deleteTx();
    audit(req, 'DELETE', TABLE, req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

module.exports = router;
