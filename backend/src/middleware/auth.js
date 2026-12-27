const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');

const ADMIN_ROLES = [
  'admin',
  'super_admin',
  'content_manager',
  'social_media_manager',
  'analytics_viewer'
];

const SUPER_ROLES = ['admin', 'super_admin'];

function signToken(user, expiresInOverride) {
  return jwt.sign(
    { id: user.id, email: user.email, username: user.username, role: user.role },
    env.jwtSecret,
    { expiresIn: expiresInOverride || env.jwtExpiresIn }
  );
}

async function fetchUserById(userId) {
  try {
    return await query(
      `SELECT id, email, username, profile_picture, bio, is_verified, role,
              is_banned, ban_reason, last_login_at, two_factor_enabled,
              auth_provider, (password_hash IS NOT NULL) AS has_password,
              privacy_settings, notification_preferences, preferences,
              current_streak, longest_streak, last_completed_date, created_at
       FROM users WHERE id = $1`,
      [userId]
    );
  } catch (err) {
    if (err.code === '42703') {
      // Fallback for databases where 002_admin_panel_update.sql has not been applied yet
      return query(
        `SELECT id, email, username, profile_picture, bio, is_verified, role,
                privacy_settings, notification_preferences, preferences,
                current_streak, longest_streak, last_completed_date, created_at
         FROM users WHERE id = $1`,
        [userId]
      );
    }
    throw err;
  }
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const payload = jwt.verify(token, env.jwtSecret);
    const { rows } = await fetchUserById(payload.id);
    if (!rows.length) {
      return res.status(401).json({ error: 'User account not found' });
    }
    if (rows[0].is_banned) {
      return res.status(403).json({ error: 'Account has been suspended' });
    }
    req.user = rows[0];
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtSecret);
    const { rows } = await fetchUserById(payload.id);
    if (rows.length && !rows[0].is_banned) req.user = rows[0];
  } catch {
    // Proceed unauthenticated
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

function requireAdminRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (SUPER_ROLES.includes(req.user.role) || allowedRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({ error: 'Insufficient admin permissions for this action' });
  };
}

module.exports = {
  ADMIN_ROLES,
  SUPER_ROLES,
  signToken,
  authenticate,
  optionalAuth,
  requireAdmin,
  requireAdminRole
};
