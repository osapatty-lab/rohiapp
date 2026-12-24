const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, _req, res, _next) {
  console.error('API Error:', err.message);
  if (err.code === '23505') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid input syntax.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message });
  }
  const status = err.status || 500;
  return res.status(status).json({
    error: env.nodeEnv === 'production' && status === 500 ? 'Internal server error' : err.message
  });
}

module.exports = { notFoundHandler, errorHandler };
