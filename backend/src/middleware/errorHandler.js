const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function isDbConnectionError(err) {
  if (!err) return false;
  if (err.code === 'ECONNREFUSED' || err.code === '57P01' || err.code === '08006') {
    return true;
  }
  if (err.name === 'AggregateError' && Array.isArray(err.errors)) {
    return err.errors.some((e) => e && e.code === 'ECONNREFUSED');
  }
  return false;
}

function errorHandler(err, _req, res, _next) {
  const detail = err.message || err.code || err.name || 'Unknown error';
  console.error('API Error:', detail);

  if (isDbConnectionError(err)) {
    return res.status(503).json({
      error: 'Database connection unavailable. Please ensure PostgreSQL is running.'
    });
  }
  if (err.code === '23505') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist.' });
  }
  if (err.code === '23514') {
    return res.status(400).json({ error: 'Value violates a database constraint.' });
  }
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid input syntax.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message || 'File upload error.' });
  }

  const status = err.status || 500;
  const safeMessage =
    env.nodeEnv === 'production' && status === 500
      ? 'Internal server error'
      : err.message || 'Internal server error';
  return res.status(status).json({ error: safeMessage });
}

module.exports = { notFoundHandler, errorHandler, isDbConnectionError };
