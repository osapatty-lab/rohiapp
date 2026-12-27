const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { ADMIN_ROLES, authenticate, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

function formatTestimony(row, viewerId = null) {
  const isAnon = Boolean(row.is_anonymous);
  return {
    id: row.id,
    title: row.title || '',
    content: row.content,
    is_anonymous: isAnon,
    // Strictly hide author identity when anonymous
    display_name: isAnon ? 'Anonymous' : row.username || 'Member',
    avatar_url: isAnon ? null : row.profile_picture || null,
    amen_count: Number(row.amen_count || 0),
    has_amened: Boolean(row.has_amened),
    is_mine: Boolean(viewerId && row.user_id && Number(row.user_id) === Number(viewerId)),
    created_at: row.created_at
  };
}

// GET /api/testimonies
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const viewerId = req.user ? req.user.id : null;
    const params = [];
    let hasAmenedSql = 'FALSE AS has_amened';
    let blockFilterSql = '';
    if (viewerId) {
      params.push(viewerId);
      hasAmenedSql = `EXISTS(SELECT 1 FROM testimony_amens ta WHERE ta.testimony_id = t.id AND ta.user_id = $1) AS has_amened`;
      blockFilterSql = `WHERE (t.user_id IS NULL OR NOT EXISTS (SELECT 1 FROM user_blocks ub WHERE ub.blocker_id = $1 AND ub.blocked_user_id = t.user_id))`;
    }
    const { rows } = await query(
      `SELECT t.id, t.user_id, t.title, t.content, t.is_anonymous, t.amen_count, t.created_at,
              u.username, u.profile_picture,
              ${hasAmenedSql}
       FROM testimonies t
       LEFT JOIN users u ON u.id = t.user_id
       ${blockFilterSql}
       ORDER BY t.created_at DESC
       LIMIT 60`,
      params
    );
    return res.json({
      testimonies: rows.map((r) => formatTestimony(r, viewerId))
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/testimonies
router.post(
  '/',
  authenticate,
  [
    body('content')
      .trim()
      .isLength({ min: 5, max: 2000 })
      .withMessage('Please share at least a few words (5–2000 characters).'),
    body('title').optional().trim().isLength({ max: 180 }),
    body('is_anonymous').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const title = String(req.body.title || '').trim().slice(0, 180);
      const content = String(req.body.content || '').trim();
      const isAnonymous = Boolean(req.body.is_anonymous);

      const { rows } = await query(
        `INSERT INTO testimonies (user_id, title, content, is_anonymous)
         VALUES ($1, $2, $3, $4)
         RETURNING id, user_id, title, content, is_anonymous, amen_count, created_at`,
        [req.user.id, title, content, isAnonymous]
      );
      const row = {
        ...rows[0],
        username: req.user.username,
        profile_picture: req.user.profile_picture,
        has_amened: false
      };
      return res.status(201).json({
        testimony: formatTestimony(row, req.user.id)
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/testimonies/:id/amen
router.post('/:id/amen', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid testimony ID' });

    const exists = await query('SELECT id FROM testimonies WHERE id = $1', [id]);
    if (!exists.rows[0]) {
      return res.status(404).json({ error: 'Testimony not found' });
    }

    const existing = await query(
      'SELECT id FROM testimony_amens WHERE testimony_id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    let hasAmened;
    if (existing.rows[0]) {
      await query('DELETE FROM testimony_amens WHERE id = $1', [existing.rows[0].id]);
      hasAmened = false;
    } else {
      await query('INSERT INTO testimony_amens (testimony_id, user_id) VALUES ($1, $2)', [
        id,
        req.user.id
      ]);
      hasAmened = true;
    }

    const countRes = await query(
      `UPDATE testimonies
       SET amen_count = (SELECT COUNT(*)::int FROM testimony_amens WHERE testimony_id = $1)
       WHERE id = $1
       RETURNING amen_count`,
      [id]
    );

    return res.json({
      id,
      has_amened: hasAmened,
      amen_count: countRes.rows[0]?.amen_count || 0
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/testimonies/:id
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid testimony ID' });

    const existing = await query('SELECT id, user_id FROM testimonies WHERE id = $1', [id]);
    if (!existing.rows[0]) {
      return res.status(404).json({ error: 'Testimony not found' });
    }
    const isOwner = Number(existing.rows[0].user_id) === Number(req.user.id);
    const isAdmin = ADMIN_ROLES.includes(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own testimony' });
    }
    await query('DELETE FROM testimonies WHERE id = $1', [id]);
    return res.json({ deleted: true, id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
