const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { query, pool } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');
const { handleValidation } = require('../middleware/validate');
const { uploadFileToStorage } = require('../services/storageService');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const badges = await query(
      'SELECT badge_key, badge_name, badge_description, earned_at FROM user_badges WHERE user_id = $1 ORDER BY earned_at DESC',
      [req.user.id]
    );
    return res.json({ user: req.user, badges: badges.rows });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/users/profile
router.put(
  '/profile',
  authenticate,
  [
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 40 })
      .matches(/^[a-zA-Z0-9_.-]+$/),
    body('bio').optional().isString().isLength({ max: 500 }),
    body('privacy_settings').optional().isObject(),
    body('notification_preferences').optional().isObject()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { username, bio, privacy_settings, notification_preferences } = req.body;
      const nextUsername = username || req.user.username;
      const nextBio = bio !== undefined ? bio : req.user.bio;
      const nextPrivacy = privacy_settings
        ? { ...req.user.privacy_settings, ...privacy_settings }
        : req.user.privacy_settings;
      const nextNotifications = notification_preferences
        ? { ...req.user.notification_preferences, ...notification_preferences }
        : req.user.notification_preferences;

      const { rows } = await query(
        `UPDATE users
         SET username = $1, bio = $2, privacy_settings = $3, notification_preferences = $4
         WHERE id = $5
         RETURNING id, email, username, profile_picture, bio, is_verified, role,
                   privacy_settings, notification_preferences, preferences,
                   current_streak, longest_streak, last_completed_date, created_at`,
        [nextUsername, nextBio, JSON.stringify(nextPrivacy), JSON.stringify(nextNotifications), req.user.id]
      );
      return res.json({ user: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/users/avatar
router.post('/avatar', authenticate, uploadAvatar.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }
    const uploaded = await uploadFileToStorage(req.file, 'avatars', req);
    const avatarUrl = uploaded.fullUrl || uploaded.url;
    const { rows } = await query(
      `UPDATE users SET profile_picture = $1 WHERE id = $2
       RETURNING id, email, username, profile_picture, bio, is_verified, role,
                 privacy_settings, notification_preferences, preferences,
                 current_streak, longest_streak, last_completed_date`,
      [avatarUrl, req.user.id]
    );
    return res.json({ profile_picture: avatarUrl, user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/users/preferences
router.put(
  '/preferences',
  authenticate,
  [
    body('scripture_version').optional().isIn(['KJV', 'NKJV', 'ESV', 'NLT', 'AMP', 'NASB', 'MSG', 'WEB', 'ASV', 'BBE', 'NIV']),
    body('worship_styles').optional().isArray(),
    body('notification_frequency').optional().isIn(['daily', 'weekly', 'off']),
    body('content_filters').optional().isArray()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const merged = { ...req.user.preferences, ...req.body };
      const { rows } = await query(
        `UPDATE users SET preferences = $1 WHERE id = $2
         RETURNING id, email, username, profile_picture, bio, is_verified, role,
                   privacy_settings, notification_preferences, preferences,
                   current_streak, longest_streak, last_completed_date`,
        [JSON.stringify(merged), req.user.id]
      );
      return res.json({ preferences: rows[0].preferences, user: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/users/progress
router.get('/progress', authenticate, async (req, res, next) => {
  try {
    const [statsResult, badgesResult, historyResult] = await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE is_completed = TRUE)::int AS total_completed,
           COUNT(*) FILTER (WHERE is_saved = TRUE)::int AS total_saved
         FROM user_devotion WHERE user_id = $1`,
        [req.user.id]
      ),
      query(
        `SELECT badge_key, badge_name, badge_description, earned_at
         FROM user_badges WHERE user_id = $1 ORDER BY earned_at DESC`,
        [req.user.id]
      ),
      query(
        `SELECT d.id, d.date, d.title, d.scripture_reference, ud.is_completed, ud.is_saved, ud.completed_at, ud.notes
         FROM user_devotion ud
         JOIN devotions d ON d.id = ud.devotion_id
         WHERE ud.user_id = $1
         ORDER BY d.date DESC
         LIMIT 30`,
        [req.user.id]
      )
    ]);

    return res.json({
      current_streak: req.user.current_streak,
      longest_streak: req.user.longest_streak,
      last_completed_date: req.user.last_completed_date,
      total_completed: statsResult.rows[0].total_completed,
      total_saved: statsResult.rows[0].total_saved,
      badges: badgesResult.rows,
      history: historyResult.rows
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/users/blocked
router.get('/blocked', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.username, u.profile_picture, ub.created_at AS blocked_at
       FROM user_blocks ub
       JOIN users u ON u.id = ub.blocked_user_id
       WHERE ub.blocker_id = $1
       ORDER BY ub.created_at DESC`,
      [req.user.id]
    );
    return res.json({ blockedUsers: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/users/block/:userId
router.post('/block/:userId', authenticate, async (req, res, next) => {
  try {
    const blockedUserId = Number(req.params.userId);
    if (!Number.isInteger(blockedUserId) || blockedUserId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }
    if (blockedUserId === Number(req.user.id)) {
      return res.status(400).json({ error: 'You cannot block your own account.' });
    }
    const target = await query('SELECT id, username FROM users WHERE id = $1', [blockedUserId]);
    if (!target.rows.length) {
      return res.status(404).json({ error: 'User not found' });
    }
    await query(
      `INSERT INTO user_blocks (blocker_id, blocked_user_id)
       VALUES ($1, $2)
       ON CONFLICT (blocker_id, blocked_user_id) DO NOTHING`,
      [req.user.id, blockedUserId]
    );
    return res.status(201).json({
      blocked: true,
      user: target.rows[0],
      message: `@${target.rows[0].username} has been blocked. Their posts are now hidden from your feed.`
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/users/block/:userId
router.delete('/block/:userId', authenticate, async (req, res, next) => {
  try {
    const blockedUserId = Number(req.params.userId);
    if (!Number.isInteger(blockedUserId) || blockedUserId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }
    await query(
      'DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_user_id = $2',
      [req.user.id, blockedUserId]
    );
    return res.json({ unblocked: true, userId: blockedUserId });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/users/me — In-app permanent account deletion (Apple 5.1.1(v) & Google Play Data Deletion)
router.delete('/me', authenticate, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { password = '', confirmation = '' } = req.body || {};
    if (String(confirmation).trim() !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to confirm permanent account deletion.' });
    }

    const { rows } = await client.query(
      'SELECT id, role, auth_provider, password_hash FROM users WHERE id = $1',
      [req.user.id]
    );
    const current = rows[0];
    if (!current) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    // Prevent deleting the sole remaining super_admin
    if (current.role === 'super_admin') {
      const countRes = await client.query(
        "SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'super_admin' AND id <> $1",
        [current.id]
      );
      if ((countRes.rows[0]?.cnt || 0) < 1) {
        return res.status(400).json({
          error: 'Cannot delete the sole super_admin account. Assign another super_admin first.'
        });
      }
    }

    // Verify password for local accounts with a password_hash
    if (current.password_hash && current.auth_provider === 'local') {
      if (!password) {
        return res.status(400).json({ error: 'Current password is required to delete your account.' });
      }
      const match = await bcrypt.compare(String(password), current.password_hash);
      if (!match) {
        return res.status(400).json({ error: 'Incorrect password.' });
      }
    }

    await client.query('BEGIN');
    // Anonymize donations & testimonies (already ON DELETE SET NULL, safe explicit cleanup)
    await client.query('UPDATE donations SET user_id = NULL WHERE user_id = $1', [current.id]);
    await client.query('DELETE FROM users WHERE id = $1', [current.id]);
    await client.query('COMMIT');

    res.clearCookie('token');
    res.clearCookie('csrfToken');
    return res.json({
      deleted: true,
      message: 'Your account and associated personal data have been permanently deleted.'
    });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
