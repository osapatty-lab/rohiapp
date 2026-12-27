const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { getCache, setCache, delCache } = require('../config/redis');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { updateStreakAndBadges, awardBadge } = require('../services/badgeService');

const router = express.Router();

function resolveLocalDate(dateParam, tzParam) {
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return dateParam;
  }
  if (tzParam) {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: tzParam,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      return formatter.format(new Date());
    } catch {
      // Fallback to UTC
    }
  }
  return new Date().toISOString().slice(0, 10);
}

async function attachUserState(devotion, userId) {
  if (!devotion) return null;
  if (!userId) {
    return { ...devotion, is_saved: false, is_completed: false, notes: '', completed_at: null };
  }
  const { rows } = await query(
    `SELECT is_saved, is_completed, notes, completed_at
     FROM user_devotion WHERE user_id = $1 AND devotion_id = $2`,
    [userId, devotion.id]
  );
  const state = rows[0] || { is_saved: false, is_completed: false, notes: '', completed_at: null };
  return { ...devotion, ...state };
}

// GET /api/devotions/today
router.get('/today', optionalAuth, async (req, res, next) => {
  try {
    const targetDate = resolveLocalDate(req.query.date, req.query.tz);
    const cacheKey = `devotion:date:${targetDate}`;
    let devotion = await getCache(cacheKey);

    if (!devotion) {
      let result = await query(
        `SELECT * FROM devotions WHERE date = $1 AND is_published = TRUE LIMIT 1`,
        [targetDate]
      );
      if (!result.rows.length) {
        result = await query(
          `SELECT * FROM devotions WHERE date <= $1 AND is_published = TRUE ORDER BY date DESC LIMIT 1`,
          [targetDate]
        );
      }
      if (!result.rows.length) {
        return res.status(404).json({ error: 'No published devotion available yet.' });
      }
      devotion = result.rows[0];
      await setCache(cacheKey, devotion, 300);
    }

    const enriched = await attachUserState(devotion, req.user?.id);
    return res.json({ devotion: enriched, requestedDate: targetDate });
  } catch (err) {
    return next(err);
  }
});

// GET /api/devotions/history
router.get('/history', optionalAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const offset = Number(req.query.offset) || 0;
    const tag = req.query.tag ? String(req.query.tag).trim().toLowerCase() : null;

    const params = [limit, offset];
    let where = 'WHERE d.is_published = TRUE';
    if (tag) {
      params.push(tag);
      where += ` AND $${params.length} = ANY(d.tags)`;
    }

    const userSelect = req.user
      ? `COALESCE(ud.is_saved, FALSE) AS is_saved, COALESCE(ud.is_completed, FALSE) AS is_completed, ud.notes, ud.completed_at`
      : `FALSE AS is_saved, FALSE AS is_completed, '' AS notes, NULL AS completed_at`;
    let userJoin = '';
    if (req.user) {
      params.push(Number(req.user.id));
      userJoin = `LEFT JOIN user_devotion ud ON ud.devotion_id = d.id AND ud.user_id = $${params.length}`;
    }

    const { rows } = await query(
      `SELECT d.id, d.date, d.title, d.scripture_reference, d.scripture_text,
              d.tags, d.audio_url, d.video_url, d.share_count, ${userSelect}
       FROM devotions d
       ${userJoin}
       ${where}
       ORDER BY d.date DESC
       LIMIT $1 OFFSET $2`,
      params
    );
    return res.json({ devotions: rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/devotions/saved
router.get('/saved', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.*, ud.is_saved, ud.is_completed, ud.notes, ud.completed_at
       FROM user_devotion ud
       JOIN devotions d ON d.id = ud.devotion_id
       WHERE ud.user_id = $1 AND ud.is_saved = TRUE
       ORDER BY d.date DESC`,
      [req.user.id]
    );
    return res.json({ devotions: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/devotions/save
router.post(
  '/save',
  authenticate,
  [
    body('devotionId').isInt().withMessage('devotionId must be an integer'),
    body('isSaved').optional().isBoolean(),
    body('notes').optional().isString().isLength({ max: 2000 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { devotionId, isSaved = true, notes } = req.body;
      const { rows } = await query(
        `INSERT INTO user_devotion (user_id, devotion_id, is_saved, notes)
         VALUES ($1, $2, $3, COALESCE($4, ''))
         ON CONFLICT (user_id, devotion_id)
         DO UPDATE SET
           is_saved = EXCLUDED.is_saved,
           notes = CASE WHEN $4 IS NULL THEN user_devotion.notes ELSE EXCLUDED.notes END
         RETURNING *`,
        [req.user.id, devotionId, isSaved, notes !== undefined ? notes : null]
      );
      return res.json({ userDevotion: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/devotions/complete
router.post(
  '/complete',
  authenticate,
  [
    body('devotionId').isInt().withMessage('devotionId must be an integer'),
    body('notes').optional().isString().isLength({ max: 2000 }),
    body('date').optional().isString()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { devotionId, notes, date } = req.body;
      const { rows } = await query(
        `INSERT INTO user_devotion (user_id, devotion_id, is_completed, notes, completed_at)
         VALUES ($1, $2, TRUE, COALESCE($3, ''), NOW())
         ON CONFLICT (user_id, devotion_id)
         DO UPDATE SET
           is_completed = TRUE,
           completed_at = COALESCE(user_devotion.completed_at, NOW()),
           notes = CASE WHEN $3 IS NULL THEN user_devotion.notes ELSE EXCLUDED.notes END
         RETURNING *`,
        [req.user.id, devotionId, notes !== undefined ? notes : null]
      );

      const streakInfo = await updateStreakAndBadges(req.user.id, date);
      return res.json({
        userDevotion: rows[0],
        streak: {
          current_streak: streakInfo.current_streak,
          longest_streak: streakInfo.longest_streak
        },
        newBadges: streakInfo.newBadges
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/devotions/prayers/:prayerId/pray
router.post('/prayers/:prayerId/pray', authenticate, async (req, res, next) => {
  try {
    const { prayerId } = req.params;
    const { rows } = await query(
      `UPDATE prayer_requests SET pray_count = pray_count + 1 WHERE id = $1 RETURNING *`,
      [prayerId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Prayer request not found' });
    }
    return res.json({ prayer: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// GET /api/devotions/:id/prayers
router.get('/:id/prayers', optionalAuth, async (req, res, next) => {
  try {
    const params = [req.params.id];
    let blockSql = '';
    if (req.user) {
      params.push(Number(req.user.id));
      blockSql = `AND NOT EXISTS (SELECT 1 FROM user_blocks ub WHERE ub.blocker_id = $2 AND ub.blocked_user_id = pr.user_id)`;
    }
    const { rows } = await query(
      `SELECT pr.id, pr.devotion_id, pr.content, pr.is_anonymous, pr.pray_count, pr.created_at,
              CASE WHEN pr.is_anonymous THEN 'Anonymous' ELSE u.username END AS author_name,
              CASE WHEN pr.is_anonymous THEN NULL ELSE u.profile_picture END AS author_avatar,
              CASE WHEN pr.is_anonymous THEN NULL ELSE pr.user_id END AS author_user_id
       FROM prayer_requests pr
       JOIN users u ON u.id = pr.user_id
       WHERE pr.devotion_id = $1 ${blockSql}
       ORDER BY pr.created_at DESC`,
      params
    );
    return res.json({ prayers: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/devotions/:id/prayers
router.post(
  '/:id/prayers',
  authenticate,
  [
    body('content').trim().isLength({ min: 4, max: 600 }).withMessage('Prayer request must be 4-600 characters'),
    body('isAnonymous').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { content, isAnonymous = false } = req.body;
      const { rows } = await query(
        `INSERT INTO prayer_requests (devotion_id, user_id, content, is_anonymous)
         VALUES ($1, $2, $3, $4)
         RETURNING id, devotion_id, content, is_anonymous, pray_count, created_at`,
        [req.params.id, req.user.id, content, isAnonymous]
      );
      await awardBadge(req.user.id, 'prayer_warrior');
      return res.status(201).json({
        prayer: {
          ...rows[0],
          author_name: isAnonymous ? 'Anonymous' : req.user.username,
          author_avatar: isAnonymous ? null : req.user.profile_picture
        }
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/devotions/:id/share
router.post('/:id/share', optionalAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE devotions SET share_count = share_count + 1 WHERE id = $1 RETURNING id, share_count, date`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Devotion not found' });
    await delCache(`devotion:date:${new Date(rows[0].date).toISOString().slice(0, 10)}`);
    return res.json({ share_count: rows[0].share_count });
  } catch (err) {
    return next(err);
  }
});

// GET /api/devotions/:id (MUST stay last so static paths match first)
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM devotions WHERE id = $1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ error: 'Devotion not found' });
    }
    const enriched = await attachUserState(rows[0], req.user?.id);
    return res.json({ devotion: enriched });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
