const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');
const { issueCsrfToken, csrfProtection } = require('./middleware/csrf');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');
const devotionsRoutes = require('./routes/devotions.routes');
const communityRoutes = require('./routes/community.routes');
const worshipRoutes = require('./routes/worship.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true
  })
);
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Uploaded user avatars
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// Health & CSRF endpoints
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'faithflow-api', timestamp: new Date().toISOString() });
});
app.get('/api/csrf-token', issueCsrfToken);

// Rate limiting & CSRF protection on API routes
app.use('/api', apiLimiter, csrfProtection);

// Feature API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/devotions', devotionsRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/worship', worshipRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
