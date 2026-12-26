const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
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

module.exports = router;
