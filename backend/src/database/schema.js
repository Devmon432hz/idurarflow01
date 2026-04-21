'use strict';

/**
 * Iduara Flow ERP - SQLite Database Schema
 * All monetary values use INR (Indian Rupees)
 * Extended for Kaya Marbles & Designer:
 *   - taxes table (SGST/CGST)
 *   - products extended with cost_price, selling_price, inventory_quantity
 *   - invoices extended with GST fields, buyer GST/state, profit
 *   - customers extended with gst_number, state
 */

function initializeSchema(db) {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // ─── USERS (Auth) ────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      full_name   TEXT NOT NULL,
      email       TEXT NOT NULL UNIQUE,
      password    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'staff' CHECK(role IN ('admin','staff')),
      status      TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  `);

  // ─── SETTINGS ────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id                TEXT PRIMARY KEY DEFAULT 'global',
      company_name      TEXT DEFAULT 'Kaya Marbles & Designer',
      company_email     TEXT DEFAULT 'kayamarbles@2020gmail.com',
      company_phone     TEXT DEFAULT '9898559824',
      company_address   TEXT DEFAULT '5, Ganesh Estate, Kalvanagar, Nr. Adani CNG Pump, Memco, Naroda, Ahmedabad 382345',
      company_city      TEXT DEFAULT 'Ahmedabad',
      company_country   TEXT DEFAULT 'India',
      company_website   TEXT DEFAULT '',
      company_tax_id    TEXT DEFAULT '24AFMPV3652G1Z6',
      company_state     TEXT DEFAULT 'Gujarat',
      company_bank_name TEXT DEFAULT 'Axis Bank Ltd.',
      company_bank_account TEXT DEFAULT '921020038864809',
      company_bank_ifsc TEXT DEFAULT 'UTIB0000664',
      company_bank_branch TEXT DEFAULT 'Bapunagar, Ahmedabad',
      currency          TEXT DEFAULT 'INR',
      language          TEXT DEFAULT 'en',
      date_format       TEXT DEFAULT 'DD/MM/YYYY',
      invoice_prefix    TEXT DEFAULT 'INV-',
      quote_prefix      TEXT DEFAULT 'QT-',
      payment_prefix    TEXT DEFAULT 'PAY-',
      updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ─── TAXES ───────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS taxes (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      rate       REAL NOT NULL DEFAULT 0,
      type       TEXT NOT NULL DEFAULT 'percentage' CHECK(type IN ('percentage','fixed')),
      is_active  INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ─── CUSTOMERS ───────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id           TEXT PRIMARY KEY,
      type         TEXT NOT NULL DEFAULT 'company' CHECK(type IN ('company','individual')),
      name         TEXT NOT NULL,
      email        TEXT DEFAULT '',
      phone        TEXT DEFAULT '',
      country      TEXT DEFAULT 'India',
      city         TEXT DEFAULT '',
      state        TEXT DEFAULT '',
      address      TEXT DEFAULT '',
      website      TEXT DEFAULT '',
      gst_number   TEXT DEFAULT '',
      status       TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_customers_name   ON customers(name);
    CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
  `);

  // ─── PEOPLE (Contacts) ───────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id           TEXT PRIMARY KEY,
      first_name   TEXT NOT NULL,
      last_name    TEXT NOT NULL,
      email        TEXT DEFAULT '',
      phone        TEXT DEFAULT '',
      company      TEXT DEFAULT '',
      customer_id  TEXT DEFAULT NULL REFERENCES customers(id) ON DELETE SET NULL,
      position     TEXT DEFAULT '',
      status       TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_people_customer ON people(customer_id);
  `);

  // ─── PRODUCTS ────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id                  TEXT PRIMARY KEY,
      name                TEXT NOT NULL,
      description         TEXT DEFAULT '',
      category            TEXT NOT NULL DEFAULT 'goods' CHECK(category IN ('service','goods','subscription','digital','other')),
      price_inr           REAL NOT NULL DEFAULT 0,
      cost_price          REAL NOT NULL DEFAULT 0,
      selling_price       REAL NOT NULL DEFAULT 0,
      inventory_quantity  REAL NOT NULL DEFAULT 0,
      tax_rate            REAL NOT NULL DEFAULT 0,
      status              TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at          TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_products_status   ON products(status);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
  `);

  // ─── INVOICES ────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id               TEXT PRIMARY KEY,
      invoice_number   TEXT NOT NULL,
      customer_id      TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      customer_name    TEXT NOT NULL DEFAULT '',
      buyer_address    TEXT DEFAULT '',
      buyer_city       TEXT DEFAULT '',
      buyer_state      TEXT DEFAULT '',
      buyer_gst        TEXT DEFAULT '',
      date             TEXT NOT NULL,
      due_date         TEXT DEFAULT '',
      order_number     TEXT DEFAULT '',
      transporter      TEXT DEFAULT '',
      lr_number        TEXT DEFAULT '',
      items_json       TEXT NOT NULL DEFAULT '[]',
      subtotal_inr     REAL NOT NULL DEFAULT 0,
      sgst_rate        REAL NOT NULL DEFAULT 9,
      cgst_rate        REAL NOT NULL DEFAULT 9,
      sgst_inr         REAL NOT NULL DEFAULT 0,
      cgst_inr         REAL NOT NULL DEFAULT 0,
      tax_total_inr    REAL NOT NULL DEFAULT 0,
      round_off_inr    REAL NOT NULL DEFAULT 0,
      total_inr        REAL NOT NULL DEFAULT 0,
      grand_total_inr  REAL NOT NULL DEFAULT 0,
      paid_amount_inr  REAL NOT NULL DEFAULT 0,
      profit_inr       REAL NOT NULL DEFAULT 0,
      status           TEXT NOT NULL DEFAULT 'draft'
                         CHECK(status IN ('draft','pending','paid','partially_paid','overdue','cancelled')),
      notes            TEXT DEFAULT '',
      currency         TEXT DEFAULT 'INR',
      created_at       TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_status   ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_invoices_date     ON invoices(date);
  `);

  // ─── QUOTES ──────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS quotes (
      id             TEXT PRIMARY KEY,
      quote_number   TEXT NOT NULL,
      customer_id    TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      customer_name  TEXT NOT NULL DEFAULT '',
      date           TEXT NOT NULL,
      expiry_date    TEXT DEFAULT '',
      items_json     TEXT NOT NULL DEFAULT '[]',
      subtotal_inr   REAL NOT NULL DEFAULT 0,
      tax_total_inr  REAL NOT NULL DEFAULT 0,
      total_inr      REAL NOT NULL DEFAULT 0,
      status         TEXT NOT NULL DEFAULT 'draft'
                       CHECK(status IN ('draft','pending','accepted','declined','expired')),
      notes          TEXT DEFAULT '',
      currency       TEXT DEFAULT 'INR',
      created_at     TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_quotes_customer ON quotes(customer_id);
    CREATE INDEX IF NOT EXISTS idx_quotes_status   ON quotes(status);
  `);

  // ─── PAYMENTS ────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id               TEXT PRIMARY KEY,
      payment_number   TEXT NOT NULL,
      invoice_id       TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
      invoice_number   TEXT DEFAULT '',
      customer_id      TEXT DEFAULT NULL REFERENCES customers(id) ON DELETE SET NULL,
      customer_name    TEXT DEFAULT '',
      amount_inr       REAL NOT NULL DEFAULT 0,
      date             TEXT NOT NULL,
      method           TEXT NOT NULL DEFAULT 'bank_transfer'
                         CHECK(method IN ('cash','bank_transfer','credit_card','check','online','upi','other')),
      reference        TEXT DEFAULT '',
      notes            TEXT DEFAULT '',
      currency         TEXT DEFAULT 'INR',
      created_at       TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_payments_invoice  ON payments(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date     ON payments(date)
  `);

  // ─── EXPENSES ────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id           TEXT PRIMARY KEY,
      name         TEXT NOT NULL,
      category     TEXT NOT NULL DEFAULT 'other'
                     CHECK(category IN ('office','travel','utilities','marketing','salary','rent','supplies','software','other')),
      amount_inr   REAL NOT NULL DEFAULT 0,
      date         TEXT NOT NULL,
      description  TEXT DEFAULT '',
      reference    TEXT DEFAULT '',
      currency     TEXT DEFAULT 'INR',
      status       TEXT NOT NULL DEFAULT 'pending'
                     CHECK(status IN ('pending','approved','rejected')),
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_status   ON expenses(status);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
    CREATE INDEX IF NOT EXISTS idx_expenses_date     ON expenses(date);
  `);

  // ─── AUDIT LOG ───────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id          TEXT PRIMARY KEY,
      user_id     TEXT DEFAULT NULL,
      user_email  TEXT DEFAULT '',
      action      TEXT NOT NULL,
      entity      TEXT NOT NULL,
      entity_id   TEXT DEFAULT '',
      details     TEXT DEFAULT '',
      ip_address  TEXT DEFAULT '',
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity, entity_id);
    CREATE INDEX IF NOT EXISTS idx_audit_user   ON audit_log(user_id);
  `);

  // ─── LIVE MIGRATION: add new columns to existing tables ──────────────
  _addColumnIfMissing(db, 'customers', 'state', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'customers', 'gst_number', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'products', 'cost_price', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'products', 'selling_price', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'products', 'inventory_quantity', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'invoices', 'buyer_address', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'buyer_city', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'buyer_state', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'buyer_gst', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'order_number', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'transporter', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'lr_number', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'invoices', 'sgst_rate', 'REAL NOT NULL DEFAULT 9');
  _addColumnIfMissing(db, 'invoices', 'cgst_rate', 'REAL NOT NULL DEFAULT 9');
  _addColumnIfMissing(db, 'invoices', 'sgst_inr', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'invoices', 'cgst_inr', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'invoices', 'round_off_inr', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'invoices', 'grand_total_inr', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'invoices', 'profit_inr', 'REAL NOT NULL DEFAULT 0');
  _addColumnIfMissing(db, 'settings', 'company_state', 'TEXT DEFAULT "Gujarat"');
  _addColumnIfMissing(db, 'settings', 'company_bank_name', 'TEXT DEFAULT "Axis Bank Ltd."');
  _addColumnIfMissing(db, 'settings', 'company_bank_account', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'settings', 'company_bank_ifsc', 'TEXT DEFAULT ""');
  _addColumnIfMissing(db, 'settings', 'company_bank_branch', 'TEXT DEFAULT ""');

  // ─── SEED DEFAULT SETTINGS ROW ───────────────────────────────────────
  const settingsRow = db.prepare(`SELECT id FROM settings WHERE id = 'global'`).get();
  if (!settingsRow) {
    db.prepare(`INSERT INTO settings (id) VALUES ('global')`).run();
  }

  // ─── SEED DEFAULT GST TAXES ──────────────────────────────────────────
  const taxCount = db.prepare(`SELECT COUNT(*) as cnt FROM taxes`).get();
  if (taxCount.cnt === 0) {
    const { v4: uuidv4 } = require('uuid');
    const taxStmt = db.prepare(`INSERT INTO taxes (id, name, rate, type) VALUES (?, ?, ?, ?)`);
    taxStmt.run(uuidv4(), 'SGST 9%', 9, 'percentage');
    taxStmt.run(uuidv4(), 'CGST 9%', 9, 'percentage');
    taxStmt.run(uuidv4(), 'GST 5%', 5, 'percentage');
    taxStmt.run(uuidv4(), 'GST 12%', 12, 'percentage');
    taxStmt.run(uuidv4(), 'GST 18%', 18, 'percentage');
    taxStmt.run(uuidv4(), 'GST 28%', 28, 'percentage');
    console.log('[DB] Seeded default GST tax rates.');
  }

  console.log('[DB] Schema initialized successfully.');
}

function _addColumnIfMissing(db, table, column, definition) {
  try {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    const exists = cols.some(c => c.name === column);
    if (!exists) {
      db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();
      console.log(`[DB] Migration: added ${table}.${column}`);
    }
  } catch (e) {
    // Table may not exist yet — handled by CREATE TABLE IF NOT EXISTS
  }
}

module.exports = { initializeSchema };
