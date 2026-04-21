'use strict';

/**
 * Apps "public settings" endpoint.
 * The frontend AuthContext calls:
 *   GET /api/apps/public/prod/public-settings/by-id/:appId
 *
 * We return a minimal shape that bypasses the base44 cloud auth
 * and lets the app boot into local mode automatically.
 */

const router = require('express').Router();

// ── GET /api/apps/public/prod/public-settings/by-id/:appId ────────────
// Returns a "public settings" object that tells the frontend:
//   - auth is NOT required (open local app)
//   - app is enabled and healthy
router.get('/prod/public-settings/by-id/:appId', (req, res) => {
  res.json({
    id: req.params.appId,
    public_settings: {
      auth_required: false,
      app_name: 'Iduara Flow ERP',
      version: '1.0.0',
      currency: 'INR',
      mode: 'local',
    },
  });
});

module.exports = router;
