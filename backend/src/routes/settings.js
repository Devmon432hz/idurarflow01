'use strict';

/**
 * Settings Routes
 * GET  /api/settings        - get settings
 * PUT  /api/settings        - update settings
 *
 * Users (admin only):
 * GET    /api/settings/users         - list all users
 * POST   /api/settings/users         - create user (admin)
 * PUT    /api/settings/users/:id     - update user (admin)
 * DELETE /api/settings/users/:id     - delete user (admin)
 *
 * Audit log:
 * GET  /api/settings/audit-log       - get recent audit entries
 *
 * Backup:
 * GET  /api/settings/backup          - download DB backup
 */

const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { getDb } = require('../database/db');
const { requireAdmin } = require('../middleware/auth');
const { audit } = require('../middleware/audit');

const SETTINGS_FIELDS = [
  'company_name', 'company_email', 'company_phone', 'company_address',
  'company_city', 'company_country', 'company_website', 'company_tax_id',
  'currency', 'language', 'date_format',
  'invoice_prefix', 'quote_prefix', 'payment_prefix',
];

// ── GET /api/settings ──────────────────────────────────────────────────
router.get('/', (req, res, next) => {
  try {
    const db = getDb();
    const row = db.prepare(`SELECT * FROM settings WHERE id = 'global'`).get();
    res.json(row || {});
  } catch (err) { next(err); }
});

// ── PUT /api/settings ──────────────────────────────────────────────────
router.put('/', (req, res, next) => {
  try {
    const db = getDb();
    const updates = {};
    for (const f of SETTINGS_FIELDS) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid fields.' });
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE settings SET ${setClauses} WHERE id = 'global'`).run(...Object.values(updates));
    const row = db.prepare(`SELECT * FROM settings WHERE id = 'global'`).get();
    audit(req, 'UPDATE', 'settings', 'global', updates);
    res.json(row);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────
//  USER MANAGEMENT (admin only)
// ─────────────────────────────────────────────────────────────────────

// ── GET /api/settings/users ────────────────────────────────────────────
router.get('/users', requireAdmin, (req, res, next) => {
  try {
    const db = getDb();
    const rows = db.prepare(`SELECT id, full_name, email, role, status, created_at FROM users ORDER BY created_at DESC`).all();
    res.json(rows);
  } catch (err) { next(err); }
});

// ── POST /api/settings/users ───────────────────────────────────────────
router.post('/users', requireAdmin, async (req, res, next) => {
  try {
    const db = getDb();
    const { full_name, email, password, role = 'staff' } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: 'full_name, email, and password are required.' });
    }
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email.toLowerCase());
    if (existing) return res.status(409).json({ error: 'Email already in use.' });

    const id = uuidv4();
    const hash = await bcrypt.hash(password, 12);
    db.prepare(`INSERT INTO users (id, full_name, email, password, role) VALUES (?, ?, ?, ?, ?)`).run(
      id, full_name, email.toLowerCase(), hash, role
    );
    const row = db.prepare(`SELECT id, full_name, email, role, status, created_at FROM users WHERE id = ?`).get(id);
    audit(req, 'CREATE', 'users', id, { email });
    res.status(201).json(row);
  } catch (err) { next(err); }
});

// ── PUT /api/settings/users/:id ────────────────────────────────────────
router.put('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM users WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'User not found' });

    const updates = {};
    if (req.body.full_name) updates.full_name = req.body.full_name;
    if (req.body.role) updates.role = req.body.role;
    if (req.body.status) updates.status = req.body.status;
    if (req.body.password) {
      updates.password = await bcrypt.hash(req.body.password, 12);
    }
    updates.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    db.prepare(`UPDATE users SET ${setClauses} WHERE id = ?`).run(...Object.values(updates), req.params.id);
    const row = db.prepare(`SELECT id, full_name, email, role, status, created_at FROM users WHERE id = ?`).get(req.params.id);
    audit(req, 'UPDATE', 'users', req.params.id);
    res.json(row);
  } catch (err) { next(err); }
});

// ── DELETE /api/settings/users/:id ────────────────────────────────────
router.delete('/users/:id', requireAdmin, (req, res, next) => {
  try {
    const db = getDb();
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account.' });
    }
    const existing = db.prepare(`SELECT id FROM users WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'User not found' });
    db.prepare(`DELETE FROM users WHERE id = ?`).run(req.params.id);
    audit(req, 'DELETE', 'users', req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────
//  AUDIT LOG
// ─────────────────────────────────────────────────────────────────────
router.get('/audit-log', requireAdmin, (req, res, next) => {
  try {
    const db = getDb();
    const limit = Math.min(parseInt(req.query.limit) || 100, 500);
    const rows = db.prepare(`SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?`).all(limit);
    res.json(rows);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────
//  DASHBOARD ANALYTICS
// ─────────────────────────────────────────────────────────────────────
router.get('/analytics', (req, res, next) => {
  try {
    const db = getDb();

    // Total revenue (sum of payments)
    const revenue = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as total FROM payments`).get();
    // Total expenses
    const expenses = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as total FROM expenses WHERE status != 'rejected'`).get();
    // Invoice counts by status
    const invoiceStats = db.prepare(`SELECT status, COUNT(*) as count FROM invoices GROUP BY status`).all();
    // Unpaid total
    const unpaid = db.prepare(`
      SELECT COALESCE(SUM(total_inr - paid_amount_inr), 0) as total 
      FROM invoices WHERE status IN ('pending','overdue','partially_paid')
    `).get();
    // Monthly revenue for the last 12 months
    const monthlyRevenue = db.prepare(`
      SELECT strftime('%Y-%m', date) as month, SUM(amount_inr) as total
      FROM payments
      WHERE date >= date('now', '-12 months')
      GROUP BY month ORDER BY month ASC
    `).all();

    res.json({
      total_revenue_inr: revenue.total,
      total_expenses_inr: expenses.total,
      unpaid_total_inr: unpaid.total,
      invoice_stats: invoiceStats,
      monthly_revenue: monthlyRevenue,
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────
//  DATABASE BACKUP (admin only)
// ─────────────────────────────────────────────────────────────────────
router.get('/backup', requireAdmin, (req, res, next) => {
  try {
    const db = getDb();
    const isExe = process.pkg !== undefined;
    const dbDir = isExe ? path.dirname(process.execPath) : path.join(__dirname, '..', '..');
    const dbPath = path.join(dbDir, 'database.db');

    // Create a consistent backup via SQLite backup API
    const backupPath = path.join(dbDir, `backup_${Date.now()}.db`);
    db.backup(backupPath).then(() => {
      res.download(backupPath, `iduara_backup_${new Date().toISOString().slice(0, 10)}.db`, (err) => {
        if (!err) {
          // Clean up temp backup file
          try { require('fs').unlinkSync(backupPath); } catch (_) {}
        }
      });
    }).catch(next);
  } catch (err) { next(err); }
});

module.exports = router;
