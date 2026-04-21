'use strict';

/**
 * Iduara Flow ERP — Express Server
 * ─────────────────────────────────
 * Serves:
 *   • Backend REST API at /api/*
 *   • Built frontend static files (Vite dist/)
 *
 * Compatible with both `node server.js` (dev) and pkg .exe (production).
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');

const { requireAuth } = require('./src/middleware/auth');
const { errorHandler, notFound } = require('./src/middleware/errorHandler');

// Route modules
const authRoutes     = require('./src/routes/auth');
const appsRoutes     = require('./src/routes/apps');
const customersRoutes = require('./src/routes/customers');
const productsRoutes  = require('./src/routes/products');
const invoicesRoutes  = require('./src/routes/invoices');
const quotesRoutes    = require('./src/routes/quotes');
const paymentsRoutes  = require('./src/routes/payments');
const expensesRoutes  = require('./src/routes/expenses');
const peopleRoutes    = require('./src/routes/people');
const settingsRoutes  = require('./src/routes/settings');

// ─── App Setup ───────────────────────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3001;

// ─── Security & Utility Middleware ───────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline styles/scripts from Vite build
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(morgan('[:date[iso]] :method :url :status :response-time ms'));

// CORS — allow frontend dev server (Vite on 5173) and same-origin
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:3001',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3001',
  ],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { error: 'Too many auth attempts. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 min
  max: 300,
  message: { error: 'Too many requests.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    mode: process.pkg ? 'executable' : 'development',
    currency: 'INR',
  });
});

// ─── Auth Routes (public) ─────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);

// ─── Apps public-settings stub (no auth — hit by AuthContext on boot) ─────────
app.use('/api/apps/public', appsRoutes);

// ─── Entity API Routes (protected by JWT) ─────────────────────────────────────
// NOTE: The frontend uses base44.entities.X.list() which maps to:
//   GET  /api/entities/Customer     → list
//   POST /api/entities/Customer     → create
//   etc.
//
// All entity routes require valid JWT except on localhost dev where we issue
// an auto-login token if no users exist (first run).

app.use('/api', apiLimiter);

// Auto-auth middleware: if no token provided AND no users exist yet, allow through.
// This handles the very first launch before any user is registered.
const { getDb } = require('./src/database/db');
app.use('/api/entities', (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (token) return next(); // has token, let requireAuth handle it

  // Check if any users exist
  try {
    const db = getDb();
    const { cnt } = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
    if (cnt === 0) return next(); // first run — allow all until user registers
  } catch (_) {}

  // No token and users exist → require auth
  requireAuth(req, res, next);
});

app.use('/api/entities/Customer', customersRoutes);
app.use('/api/entities/Product',  productsRoutes);
app.use('/api/entities/Invoice',  invoicesRoutes);
app.use('/api/entities/Quote',    quotesRoutes);
app.use('/api/entities/Payment',  paymentsRoutes);
app.use('/api/entities/Expense',  expensesRoutes);
app.use('/api/entities/Person',   peopleRoutes);

// Settings and users management
app.use('/api/settings', requireAuth, settingsRoutes);

// ─── Serve Frontend (Vite Build) ──────────────────────────────────────────────
// In pkg .exe mode, dist/ is bundled alongside; otherwise resolve from project root.
const isExe = typeof process.pkg !== 'undefined';
const frontendDist = isExe
  ? path.join(path.dirname(process.execPath), 'dist')
  : path.join(__dirname, '..', 'dist');

app.use(express.static(frontendDist, {
  maxAge: '1d',
  etag: true,
}));

// SPA fallback — send index.html for all unmatched routes
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  const indexPath = path.join(frontendDist, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      // Frontend not built yet — show helpful message
      res.status(200).send(`
        <!DOCTYPE html><html><head><title>Iduara Flow ERP</title></head>
        <body style="font-family:sans-serif;padding:40px;background:#0f1117;color:#e2e8f0">
          <h1 style="color:#6366f1">Iduara Flow ERP</h1>
          <p>Backend is running! ✅</p>
          <p style="color:#94a3b8">Frontend not built yet. Run: <code style="background:#1e293b;padding:4px 8px;border-radius:4px">npm run build-frontend</code> from the backend folder.</p>
          <p style="color:#94a3b8">API available at: <a href="/api/health" style="color:#6366f1">/api/health</a></p>
        </body></html>
      `);
    }
  });
});

// ─── Error Handling ──────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║       Iduara Flow ERP — Started! 🚀      ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log(`  ► Local:    http://localhost:${PORT}`);
  console.log(`  ► API:      http://localhost:${PORT}/api/health`);
  console.log(`  ► Mode:     ${isExe ? 'Executable (.exe)' : 'Development'}`);
  console.log(`  ► Currency: INR (Indian Rupees)`);
  console.log('');
});

module.exports = app;
