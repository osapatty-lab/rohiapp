const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const compression = require('compression');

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
const publicRoutes = require('./routes/public.routes');
const bibleRoutes = require('./routes/bible.routes');
const notesRoutes = require('./routes/notes.routes');
const eventsRoutes = require('./routes/events.routes');
const givingRoutes = require('./routes/giving.routes');
const testimoniesRoutes = require('./routes/testimonies.routes');
const { getMaintenanceState } = require('./config/maintenance');

const app = express();

// Trust first reverse proxy (Render/Cloudflare) so rate limiting uses real client IPs
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
const allowedOrigins = String(env.clientUrl || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin === 'https://rohiapp.pages.dev' ||
        origin.endsWith('.rohiapp.pages.dev')
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);
app.use(
  compression({
    filter: (req, res) => {
      if (req.headers.range) return false;
      const contentType = String(res.getHeader('Content-Type') || '').toLowerCase();
      if (
        contentType.startsWith('audio/') ||
        contentType.startsWith('video/') ||
        contentType.startsWith('image/')
      ) {
        return false;
      }
      return compression.filter(req, res);
    }
  })
);
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Uploaded user avatars & local media fallback (range-request streaming enabled)
app.use(
  '/uploads',
  express.static(path.resolve(__dirname, '../uploads'), {
    acceptRanges: true,
    etag: true,
    lastModified: true,
    maxAge: '30d',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    }
  })
);

// Health & CSRF endpoints
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'faithflow-api', timestamp: new Date().toISOString() });
});
app.get('/api/csrf-token', issueCsrfToken);

// Cached maintenance-mode check (invalidated immediately on admin settings update)
async function maintenanceGuard(req, res, next) {
  const bypass =
    req.path === '/health' ||
    req.path === '/csrf-token' ||
    req.path.startsWith('/auth') ||
    req.path.startsWith('/admin') ||
    req.path === '/public/branding';
  if (bypass) return next();

  const state = await getMaintenanceState();
  if (state.enabled) {
    return res.status(503).json({
      error: state.message,
      maintenance: true
    });
  }
  return next();
}

// Rate limiting, CSRF protection & maintenance mode guard on API routes
app.use('/api', apiLimiter, csrfProtection, maintenanceGuard);

// Feature API routes
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/devotions', devotionsRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/worship', worshipRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bible', bibleRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/giving', givingRoutes);
app.use('/api/testimonies', testimoniesRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
