const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, username: user.username, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const payload = jwt.verify(token, env.jwtSecret);
    const { rows } = await query(
      `SELECT id, email, username, profile_picture, bio, is_verified, role,
              privacy_settings, notification_preferences, preferences,
              current_streak, longest_streak, last_completed_date, created_at
       FROM users WHERE id = $1`,
      [payload.id]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'User account not found' });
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
    const { rows } = await query(
      `SELECT id, email, username, profile_picture, bio, is_verified, role,
              privacy_settings, notification_preferences, preferences,
              current_streak, longest_streak, last_completed_date
       FROM users WHERE id = $1`,
      [payload.id]
    );
    if (rows.length) req.user = rows[0];
  } catch {
    // Proceed unauthenticated
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

module.exports = { signToken, authenticate, optionalAuth, requireAdmin };
