const { query } = require('../config/db');

async function logAdminAction(req, action, targetType = null, targetId = null, details = {}) {
  try {
    const adminId = req.user?.id || null;
    const ipAddress =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      null;

    await query(
      `INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        adminId,
        action,
        targetType,
        targetId !== null && targetId !== undefined ? String(targetId) : null,
        JSON.stringify(details || {}),
        ipAddress ? String(ipAddress).slice(0, 64) : null
      ]
    );
  } catch (err) {
    // Non-fatal: avoid blocking admin action if audit table is unavailable
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[auditService] failed to log action:', err.message);
    }
  }
}

module.exports = { logAdminAction };
