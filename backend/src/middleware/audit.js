'use strict';

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

/**
 * Write an entry to the audit_log table (non-blocking, fire-and-forget).
 */
function audit(req, action, entity, entityId = '', details = '') {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_log (id, user_id, user_email, action, entity, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      req.user?.id || null,
      req.user?.email || '',
      action,
      entity,
      entityId,
      typeof details === 'object' ? JSON.stringify(details) : String(details),
      req.ip || ''
    );
  } catch (e) {
    console.warn('[AUDIT] Failed to write audit log:', e.message);
  }
}

module.exports = { audit };
