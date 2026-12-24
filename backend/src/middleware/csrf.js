const crypto = require('crypto');
const env = require('../config/env');

const COOKIE_NAME = 'XSRF-TOKEN';
const HEADER_NAME = 'x-csrf-token';

function issueCsrfToken(req, res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production'
  });
  return res.json({ csrfToken: token });
}

function csrfProtection(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }
  // Allow Bearer-only API clients when no CSRF cookie was established yet
  const cookieToken = req.cookies && req.cookies[COOKIE_NAME];
  const headerToken = req.headers[HEADER_NAME];
  if (!cookieToken) {
    return next();
  }
  if (!headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  return next();
}

module.exports = { issueCsrfToken, csrfProtection };
