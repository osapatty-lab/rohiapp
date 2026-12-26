const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { signToken, authenticate } = require('../middleware/auth');
const { authLimiter, registerLimiter, resendLimiter } = require('../middleware/rateLimiter');
const { handleValidation } = require('../middleware/validate');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const { isDisposableEmail, validateHoneypotAndTiming, isStrongPassword } = require('../utils/antiSpam');
const env = require('../config/env');

const router = express.Router();

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    profile_picture: user.profile_picture,
    bio: user.bio,
    is_verified: user.is_verified,
    role: user.role,
    privacy_settings: user.privacy_settings,
    notification_preferences: user.notification_preferences,
    preferences: user.preferences,
    current_streak: user.current_streak,
    longest_streak: user.longest_streak,
    last_completed_date: user.last_completed_date,
    created_at: user.created_at
  };
}

async function getActiveGoogleClientId() {
  let clientId = String(env.googleClientId || '').trim();
  if (clientId.includes('your_')) clientId = '';
  if (!clientId) {
    try {
      const { rows } = await query(`SELECT value FROM system_settings WHERE key = 'oauth'`);
      clientId = String(rows[0]?.value?.google_client_id || '').trim();
    } catch {
      clientId = '';
    }
  }
  return clientId;
}

async function verifyGoogleIdToken(idToken, expectedClientId) {
  const gRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!gRes.ok) {
    const err = new Error('Invalid or expired Google sign-in token.');
    err.status = 401;
    throw err;
  }
  const gData = await gRes.json();
  if (expectedClientId && gData.aud && gData.aud !== expectedClientId) {
    const err = new Error('Google sign-in token does not match this app.');
    err.status = 401;
    throw err;
  }
  if (gData.email_verified === 'false' || gData.email_verified === false) {
    const err = new Error('Your Google account email must be verified before signing in.');
    err.status = 401;
    throw err;
  }
  return {
    email: String(gData.email || '').trim().toLowerCase(),
    providerId: String(gData.sub || ''),
    username: String(gData.name || String(gData.email || '').split('@')[0]),
    profilePicture: gData.picture || null
  };
}

// POST /api/auth/register
router.post(
  '/register',
  registerLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('username')
      .trim()
      .isLength({ min: 3, max: 40 })
      .matches(/^[a-zA-Z0-9_.-]+$/)
      .withMessage('Username must be 3-40 alphanumeric characters')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const spamCheck = validateHoneypotAndTiming({
        website: req.body.website,
        formLoadedAt: req.body.formLoadedAt
      });
      if (!spamCheck.ok) {
        return res.status(400).json({ error: spamCheck.error });
      }

      const email = String(req.body.email || '').trim().toLowerCase();
      if (isDisposableEmail(email)) {
        return res.status(400).json({
          error: 'Please use a permanent email address (disposable email services are not allowed).'
        });
      }

      const username = String(req.body.username || '').trim();
      const { password } = req.body;
      if (!isStrongPassword(password)) {
        return res.status(400).json({
          error: 'Password must be at least 8 characters and include both a letter and a number.'
        });
      }

      const existing = await query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2)',
        [email, username]
      );
      if (existing.rows.length) {
        return res.status(409).json({ error: 'Email or username is already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const verificationToken = crypto.randomBytes(32).toString('hex');

      let rows;
      try {
        ({ rows } = await query(
          `INSERT INTO users (email, password_hash, username, auth_provider, verification_token, is_verified, last_login_at)
           VALUES ($1, $2, $3, 'local', $4, FALSE, NOW())
           RETURNING *`,
          [email, passwordHash, username, verificationToken]
        ));
      } catch (err) {
        if (err.code !== '42703') throw err;
        ({ rows } = await query(
          `INSERT INTO users (email, password_hash, username, auth_provider, verification_token, is_verified)
           VALUES ($1, $2, $3, 'local', $4, FALSE)
           RETURNING *`,
          [email, passwordHash, username, verificationToken]
        ));
      }
      const user = rows[0];
      const mailInfo = await sendVerificationEmail(email, verificationToken, { username }).catch(
        () => ({ sent: false, previewUrl: undefined })
      );
      const token = signToken(user);

      return res.status(201).json({
        message: mailInfo.sent
          ? `Account created! We sent a verification email to ${email}.`
          : 'Account created. Please verify your email address.',
        emailSent: Boolean(mailInfo.sent),
        token,
        user: sanitizeUser(user),
        verificationPreviewUrl: env.nodeEnv !== 'production' ? mailInfo.previewUrl : undefined
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/resend-verification
router.post('/resend-verification', resendLimiter, authenticate, async (req, res, next) => {
  try {
    if (req.user.is_verified) {
      return res.json({ message: 'Your email is already verified.', emailSent: false });
    }
    const verificationToken = crypto.randomBytes(32).toString('hex');
    await query('UPDATE users SET verification_token = $1 WHERE id = $2', [
      verificationToken,
      req.user.id
    ]);
    const mailInfo = await sendVerificationEmail(req.user.email, verificationToken, {
      username: req.user.username
    }).catch(() => ({ sent: false }));
    return res.json({
      message: mailInfo.sent
        ? `Verification email resent to ${req.user.email}.`
        : 'Email sending is not configured yet. Please contact the church admin.',
      emailSent: Boolean(mailInfo.sent)
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    body('rememberMe').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const { password, rememberMe = false } = req.body;
      const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
      if (!rows.length) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      const user = rows[0];
      if (!user.password_hash) {
        return res.status(401).json({
          error: 'This account uses Google/Facebook sign-in. Continue with Google or use Forgot Password to set a password.'
        });
      }
      if (user.is_banned) {
        return res.status(403).json({ error: 'Your account has been suspended' });
      }
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]).catch(() => {});
      const token = signToken(user, rememberMe ? '30d' : undefined);
      return res.json({ token, user: sanitizeUser(user) });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/social (Google, Facebook)
router.post(
  '/social',
  authLimiter,
  [
    body('provider').isIn(['google', 'facebook']).withMessage('Provider must be google or facebook'),
    body('email').optional().isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('username').optional({ values: 'falsy' }).trim().isLength({ min: 1, max: 80 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { provider, idToken, accessToken } = req.body;
      let email = String(req.body.email || '').trim().toLowerCase();
      let providerId = req.body.providerId || '';
      let username = req.body.username || '';
      let profilePicture = req.body.profilePicture || null;

      // In production, always require a verified OAuth token from Google/Facebook
      if (provider === 'google') {
        if (idToken) {
          const activeClientId = await getActiveGoogleClientId();
          const verified = await verifyGoogleIdToken(idToken, activeClientId);
          email = verified.email;
          providerId = verified.providerId;
          username = username || verified.username;
          profilePicture = verified.profilePicture || profilePicture;
        } else if (env.nodeEnv === 'production') {
          return res.status(400).json({
            error: 'Verified Google sign-in token is required. Please use the Google sign-in button.'
          });
        }
      }

      // Verify Facebook access token when supplied
      if (provider === 'facebook') {
        if (accessToken) {
          const fRes = await fetch(
            `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`,
            { signal: AbortSignal.timeout(10000) }
          );
          if (!fRes.ok) {
            return res.status(401).json({ error: 'Invalid Facebook sign-in token' });
          }
          const fData = await fRes.json();
          email = String(fData.email || email).trim().toLowerCase();
          providerId = String(fData.id || '');
          username = username || String(fData.name || email.split('@')[0]);
          profilePicture = fData.picture?.data?.url || profilePicture;
        } else if (env.nodeEnv === 'production') {
          return res.status(400).json({
            error: 'Verified Facebook sign-in token is required.'
          });
        }
      }

      if (!email) {
        return res.status(400).json({ error: 'Valid email is required' });
      }
      if (!providerId) {
        providerId = `${provider}:${email}`;
      }

      const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
      let user;
      let isNewUser = false;

      if (rows.length) {
        user = rows[0];
        if (user.is_banned) {
          return res.status(403).json({ error: 'Your account has been suspended' });
        }
        let updated;
        try {
          updated = await query(
            `UPDATE users
             SET auth_provider = $1, provider_id = $2, is_verified = TRUE,
                 last_login_at = NOW(),
                 profile_picture = COALESCE(profile_picture, $3)
             WHERE id = $4
             RETURNING *`,
            [provider, providerId, profilePicture || null, user.id]
          );
        } catch (err) {
          if (err.code !== '42703') throw err;
          updated = await query(
            `UPDATE users
             SET auth_provider = $1, provider_id = $2, is_verified = TRUE,
                 profile_picture = COALESCE(profile_picture, $3)
             WHERE id = $4
             RETURNING *`,
            [provider, providerId, profilePicture || null, user.id]
          );
        }
        user = updated.rows[0];
      } else {
        isNewUser = true;
        const baseName =
          (username || email.split('@')[0]).replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 26) || 'friend';
        let created = null;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          const suffix =
            attempt < 5
              ? String(crypto.randomInt(100, 999))
              : crypto.randomBytes(3).toString('hex');
          const candidateUsername = `${baseName}_${suffix}`;
          try {
            created = await query(
              `INSERT INTO users (email, username, profile_picture, auth_provider, provider_id, is_verified, last_login_at)
               VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
               RETURNING *`,
              [email, candidateUsername, profilePicture || null, provider, providerId]
            );
            break;
          } catch (err) {
            if (err.code === '42703') {
              created = await query(
                `INSERT INTO users (email, username, profile_picture, auth_provider, provider_id, is_verified)
                 VALUES ($1, $2, $3, $4, $5, TRUE)
                 RETURNING *`,
                [email, candidateUsername, profilePicture || null, provider, providerId]
              );
              break;
            }
            if (err.code === '23505' && String(err.constraint || '').includes('username') && attempt < 5) {
              continue;
            }
            throw err;
          }
        }
        user = created.rows[0];
      }

      const token = signToken(user);
      return res.status(isNewUser ? 201 : 200).json({ token, user: sanitizeUser(user), isNewUser });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/verify-email
router.post(
  '/verify-email',
  [body('token').notEmpty().withMessage('Verification token is required')],
  handleValidation,
  async (req, res, next) => {
    try {
      const { token } = req.body;
      const { rows } = await query(
        `UPDATE users
         SET is_verified = TRUE, verification_token = NULL
         WHERE verification_token = $1
         RETURNING *`,
        [token]
      );
      if (!rows.length) {
        return res.status(400).json({ error: 'Invalid or expired verification token' });
      }
      return res.json({ message: 'Email verified successfully', user: sanitizeUser(rows[0]) });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  authLimiter,
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required')],
  handleValidation,
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const { rows } = await query('SELECT id, email FROM users WHERE email = $1', [email]);
      if (!rows.length) {
        return res.json({
          message: 'If that email exists, a password reset link has been sent.',
          emailSent: true
        });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000);
      await query(
        `UPDATE users SET reset_password_token = $1, reset_password_expires = $2 WHERE id = $3`,
        [resetToken, expires, rows[0].id]
      );
      const mailInfo = await sendPasswordResetEmail(email, resetToken);

      if (mailInfo.sent) {
        return res.json({
          message: 'A password reset link has been sent to your email.',
          emailSent: true
        });
      }
      return res.json({
        message: 'Account verified. Enter your new password below.',
        emailSent: false,
        resetToken
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/auth/change-password
router.put(
  '/change-password',
  authenticate,
  authLimiter,
  [
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { currentPassword = '', newPassword } = req.body;
      const { rows } = await query('SELECT id, password_hash FROM users WHERE id = $1', [req.user.id]);
      if (!rows.length) {
        return res.status(404).json({ error: 'Account not found' });
      }
      const userRow = rows[0];
      if (userRow.password_hash) {
        if (!currentPassword) {
          return res.status(400).json({ error: 'Current password is required' });
        }
        const ok = await bcrypt.compare(currentPassword, userRow.password_hash);
        if (!ok) {
          return res.status(401).json({ error: 'Current password is incorrect' });
        }
      }
      const nextHash = await bcrypt.hash(newPassword, 10);
      await query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, req.user.id]);
      return res.json({ message: 'Password updated successfully.' });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').notEmpty().withMessage('Reset token is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      const passwordHash = await bcrypt.hash(newPassword, 10);
      const { rows } = await query(
        `UPDATE users
         SET password_hash = $1, reset_password_token = NULL, reset_password_expires = NULL
         WHERE reset_password_token = $2 AND reset_password_expires > NOW()
         RETURNING *`,
        [passwordHash, token]
      );
      if (!rows.length) {
        return res.status(400).json({ error: 'Invalid or expired reset token' });
      }
      return res.json({ message: 'Password reset successfully. You can now log in.' });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
