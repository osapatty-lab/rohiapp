const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { delCache } = require('../config/redis');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, requireAdmin);

// GET /api/admin/analytics
router.get('/analytics', async (_req, res, next) => {
  try {
    const [usersRes, devotionsRes, engagementRes, reportsRes, groupsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total_users,
                    COUNT(*) FILTER (WHERE last_completed_date >= CURRENT_DATE - INTERVAL '1 day')::int AS dau_estimate
             FROM users`),
      query(`SELECT COUNT(*)::int AS total_devotions,
                    COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published_devotions,
                    COALESCE(SUM(share_count), 0)::int AS total_shares
             FROM devotions`),
      query(`SELECT COUNT(*) FILTER (WHERE is_completed = TRUE)::int AS total_completions,
                    COUNT(*) FILTER (WHERE is_saved = TRUE)::int AS total_bookmarks
             FROM user_devotion`),
      query(`SELECT COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_reports FROM content_reports`),
      query(`SELECT COUNT(*)::int AS total_groups FROM prayer_groups`)
    ]);

    const commentsRes = await query('SELECT COUNT(*)::int AS total_comments FROM comments');
    const prayersRes = await query('SELECT COUNT(*)::int AS total_prayers FROM prayer_requests');

    const totalUsers = usersRes.rows[0].total_users || 1;
    const totalCompletions = engagementRes.rows[0].total_completions || 0;
    const publishedDevotions = devotionsRes.rows[0].published_devotions || 1;

    return res.json({
      analytics: {
        totalUsers: usersRes.rows[0].total_users,
        dau: usersRes.rows[0].dau_estimate,
        totalDevotions: devotionsRes.rows[0].total_devotions,
        publishedDevotions: devotionsRes.rows[0].published_devotions,
        totalCompletions,
        completionRate: Math.min(
          100,
          Math.round((totalCompletions / (totalUsers * publishedDevotions)) * 100)
        ),
        totalBookmarks: engagementRes.rows[0].total_bookmarks,
        totalShares: devotionsRes.rows[0].total_shares,
        totalComments: commentsRes.rows[0].total_comments,
        totalPrayers: prayersRes.rows[0].total_prayers,
        totalGroups: groupsRes.rows[0].total_groups,
        pendingReports: reportsRes.rows[0].pending_reports
      }
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/devotions
router.get('/devotions', async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM devotions ORDER BY date DESC');
    return res.json({ devotions: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/admin/devotions
router.post(
  '/devotions',
  [
    body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
    body('title').trim().isLength({ min: 3, max: 255 }),
    body('scripture_text').trim().notEmpty(),
    body('devotion_content').trim().isLength({ min: 50 }),
    body('scripture_reference').optional().isString(),
    body('scripture_versions').optional().isObject(),
    body('audio_url').optional().isString(),
    body('video_url').optional().isString(),
    body('discussion_prompt').optional().isString(),
    body('tags').optional().isArray(),
    body('is_published').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        date,
        title,
        scripture_reference = '',
        scripture_text,
        scripture_versions = {},
        devotion_content,
        audio_url = null,
        video_url = null,
        discussion_prompt = '',
        tags = [],
        is_published = false
      } = req.body;

      const { rows } = await query(
        `INSERT INTO devotions (
           date, title, scripture_reference, scripture_text, scripture_versions,
           devotion_content, audio_url, video_url, discussion_prompt, tags, created_by, is_published
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          date,
          title,
          scripture_reference,
          scripture_text,
          JSON.stringify(scripture_versions),
          devotion_content,
          audio_url,
          video_url,
          discussion_prompt,
          tags,
          req.user.id,
          is_published
        ]
      );
      await delCache(`devotion:date:${date}`);
      return res.status(201).json({ devotion: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/admin/devotions/:id
router.put('/devotions/:id', async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM devotions WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) {
      return res.status(404).json({ error: 'Devotion not found' });
    }
    const cur = existing.rows[0];
    const nextDate = req.body.date ?? cur.date;
    const { rows } = await query(
      `UPDATE devotions
       SET date = $1, title = $2, scripture_reference = $3, scripture_text = $4,
           scripture_versions = $5, devotion_content = $6, audio_url = $7, video_url = $8,
           discussion_prompt = $9, tags = $10, is_published = $11
       WHERE id = $12
       RETURNING *`,
      [
        nextDate,
        req.body.title ?? cur.title,
        req.body.scripture_reference ?? cur.scripture_reference,
        req.body.scripture_text ?? cur.scripture_text,
        JSON.stringify(req.body.scripture_versions ?? cur.scripture_versions),
        req.body.devotion_content ?? cur.devotion_content,
        req.body.audio_url ?? cur.audio_url,
        req.body.video_url ?? cur.video_url,
        req.body.discussion_prompt ?? cur.discussion_prompt,
        req.body.tags ?? cur.tags,
        req.body.is_published ?? cur.is_published,
        req.params.id
      ]
    );
    await delCache(`devotion:date:${new Date(cur.date).toISOString().slice(0, 10)}`);
    await delCache(`devotion:date:${new Date(nextDate).toISOString().slice(0, 10)}`);
    return res.json({ devotion: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/admin/devotions/:id
router.delete('/devotions/:id', async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM devotions WHERE id = $1 RETURNING date', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Devotion not found' });
    await delCache(`devotion:date:${new Date(rows[0].date).toISOString().slice(0, 10)}`);
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/users
router.get('/users', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, email, username, role, is_verified, current_streak, longest_streak, created_at
       FROM users ORDER BY created_at DESC`
    );
    return res.json({ users: rows });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/admin/users/:id
router.put(
  '/users/:id',
  [
    body('role').optional().isIn(['user', 'admin']),
    body('is_verified').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const existing = await query('SELECT * FROM users WHERE id = $1', [req.params.id]);
      if (!existing.rows.length) return res.status(404).json({ error: 'User not found' });
      const { rows } = await query(
        `UPDATE users SET role = $1, is_verified = $2 WHERE id = $3
         RETURNING id, email, username, role, is_verified, current_streak, longest_streak`,
        [req.body.role ?? existing.rows[0].role, req.body.is_verified ?? existing.rows[0].is_verified, req.params.id]
      );
      return res.json({ user: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/admin/reports
router.get('/reports', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.*, u.username AS reporter_username
       FROM content_reports r
       JOIN users u ON u.id = r.reporter_id
       ORDER BY r.created_at DESC`
    );
    return res.json({ reports: rows });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/admin/reports/:id
router.put(
  '/reports/:id',
  [body('status').isIn(['pending', 'reviewed', 'dismissed', 'removed'])],
  handleValidation,
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `UPDATE content_reports SET status = $1 WHERE id = $2 RETURNING *`,
        [req.body.status, req.params.id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Report not found' });
      return res.json({ report: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
