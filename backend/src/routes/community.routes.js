const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { awardBadge } = require('../services/badgeService');

const router = express.Router();

function extractTags(content) {
  const matches = String(content || '').match(/@([a-zA-Z0-9_.-]+)/g) || [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
}

// GET /api/community/feed
router.get('/feed', optionalAuth, async (req, res, next) => {
  try {
    const devotionId = req.query.devotionId ? Number(req.query.devotionId) : null;
    const params = [];
    let userReactionSql = `NULL AS user_reaction`;
    const conditions = [];
    if (devotionId) {
      params.push(devotionId);
      conditions.push(`c.devotion_id = $${params.length}`);
    }
    if (req.user) {
      params.push(Number(req.user.id));
      const uidIdx = params.length;
      userReactionSql = `(SELECT cr.reaction_type FROM comment_reactions cr WHERE cr.comment_id = c.id AND cr.user_id = $${uidIdx}) AS user_reaction`;
      conditions.push(
        `NOT EXISTS (SELECT 1 FROM user_blocks ub WHERE ub.blocker_id = $${uidIdx} AND ub.blocked_user_id = c.user_id)`
      );
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT c.id, c.devotion_id, c.user_id, c.parent_id, c.content, c.tagged_usernames,
              c.likes_count, c.dislikes_count, c.created_at,
              u.username, u.profile_picture, d.title AS devotion_title,
              ${userReactionSql}
       FROM comments c
       JOIN users u ON u.id = c.user_id
       JOIN devotions d ON d.id = c.devotion_id
       ${where}
       ORDER BY c.created_at DESC
       LIMIT 100`,
      params
    );

    const byId = new Map();
    const roots = [];
    rows.forEach((row) => byId.set(row.id, { ...row, replies: [] }));
    rows.forEach((row) => {
      const node = byId.get(row.id);
      if (row.parent_id && byId.has(row.parent_id)) {
        byId.get(row.parent_id).replies.push(node);
      } else {
        roots.push(node);
      }
    });

    return res.json({ comments: roots });
  } catch (err) {
    return next(err);
  }
});

// POST /api/community/comment
router.post(
  '/comment',
  authenticate,
  [
    body('devotionId').isInt().withMessage('devotionId is required'),
    body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment cannot be empty'),
    body('parentId').optional({ nullable: true }).isInt()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { devotionId, content, parentId = null } = req.body;
      const taggedUsernames = extractTags(content);
      const { rows } = await query(
        `INSERT INTO comments (devotion_id, user_id, parent_id, content, tagged_usernames)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [devotionId, req.user.id, parentId, content, taggedUsernames]
      );
      return res.status(201).json({
        comment: {
          ...rows[0],
          username: req.user.username,
          profile_picture: req.user.profile_picture,
          user_reaction: null,
          replies: []
        }
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/community/comment/:id/react
router.post(
  '/comment/:id/react',
  authenticate,
  [body('reactionType').isIn(['like', 'dislike']).withMessage('Must be like or dislike')],
  handleValidation,
  async (req, res, next) => {
    try {
      const commentId = Number(req.params.id);
      const { reactionType } = req.body;
      const existing = await query(
        'SELECT reaction_type FROM comment_reactions WHERE user_id = $1 AND comment_id = $2',
        [req.user.id, commentId]
      );

      let userReaction = reactionType;
      if (existing.rows.length && existing.rows[0].reaction_type === reactionType) {
        await query('DELETE FROM comment_reactions WHERE user_id = $1 AND comment_id = $2', [
          req.user.id,
          commentId
        ]);
        userReaction = null;
      } else {
        await query(
          `INSERT INTO comment_reactions (user_id, comment_id, reaction_type)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id, comment_id) DO UPDATE SET reaction_type = EXCLUDED.reaction_type`,
          [req.user.id, commentId, reactionType]
        );
      }

      const updated = await query(
        `UPDATE comments
         SET likes_count = (SELECT COUNT(*)::int FROM comment_reactions WHERE comment_id = $1 AND reaction_type = 'like'),
             dislikes_count = (SELECT COUNT(*)::int FROM comment_reactions WHERE comment_id = $1 AND reaction_type = 'dislike')
         WHERE id = $1
         RETURNING id, likes_count, dislikes_count`,
        [commentId]
      );
      if (!updated.rows.length) {
        return res.status(404).json({ error: 'Comment not found' });
      }
      return res.json({ ...updated.rows[0], user_reaction: userReaction });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/community/report
router.post(
  '/report',
  authenticate,
  [
    body('targetType').isIn(['comment', 'prayer_request', 'group_message']),
    body('targetId').isInt(),
    body('reason').trim().isLength({ min: 4, max: 500 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { targetType, targetId, reason } = req.body;
      const { rows } = await query(
        `INSERT INTO content_reports (reporter_id, target_type, target_id, reason)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [req.user.id, targetType, targetId, reason]
      );
      return res.status(201).json({ report: rows[0], message: 'Report submitted for review.' });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/community/groups
router.get('/groups', optionalAuth, async (req, res, next) => {
  try {
    const params = [];
    let memberSql = `FALSE AS is_member`;
    if (req.user) {
      params.push(Number(req.user.id));
      memberSql = `EXISTS(SELECT 1 FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = $${params.length}) AS is_member`;
    }

    const { rows } = await query(
      `SELECT g.*,
              (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
              ${memberSql}
       FROM prayer_groups g
       ORDER BY g.created_at DESC`,
      params
    );
    return res.json({ groups: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/community/group/create
router.post(
  '/group/create',
  authenticate,
  [
    body('name').trim().isLength({ min: 3, max: 120 }).withMessage('Group name must be 3-120 characters'),
    body('description').optional().isString().isLength({ max: 500 }),
    body('category').optional().isString().isLength({ max: 60 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, description = '', category = 'General' } = req.body;
      const { rows } = await query(
        `INSERT INTO prayer_groups (name, description, category, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name, description, category, req.user.id]
      );
      const group = rows[0];
      await query(
        `INSERT INTO group_members (group_id, user_id, role) VALUES ($1, $2, 'leader')`,
        [group.id, req.user.id]
      );
      await awardBadge(req.user.id, 'community_builder');
      return res.status(201).json({ group: { ...group, member_count: 1, is_member: true } });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/community/groups/:id/join
router.post('/groups/:id/join', authenticate, async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    await query(
      `INSERT INTO group_members (group_id, user_id, role)
       VALUES ($1, $2, 'member')
       ON CONFLICT (group_id, user_id) DO NOTHING`,
      [groupId, req.user.id]
    );
    await awardBadge(req.user.id, 'community_builder');
    return res.json({ joined: true, groupId });
  } catch (err) {
    return next(err);
  }
});

// GET /api/community/groups/:id/messages
router.get('/groups/:id/messages', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT m.id, m.group_id, m.user_id, m.content, m.created_at, u.username, u.profile_picture
       FROM group_messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.group_id = $1
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks ub
           WHERE ub.blocker_id = $2 AND ub.blocked_user_id = m.user_id
         )
       ORDER BY m.created_at ASC
       LIMIT 100`,
      [req.params.id, req.user.id]
    );
    return res.json({ messages: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/community/groups/:id/messages
router.post(
  '/groups/:id/messages',
  authenticate,
  [body('content').trim().isLength({ min: 1, max: 1000 })],
  handleValidation,
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `INSERT INTO group_messages (group_id, user_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, group_id, user_id, content, created_at`,
        [req.params.id, req.user.id, req.body.content]
      );
      return res.status(201).json({
        message: { ...rows[0], username: req.user.username, profile_picture: req.user.profile_picture }
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/community/groups/:id/challenges
router.get('/groups/:id/challenges', optionalAuth, async (req, res, next) => {
  try {
    const params = [req.params.id];
    let myProgressSql = `0 AS my_progress`;
    if (req.user) {
      params.push(Number(req.user.id));
      myProgressSql = `COALESCE((SELECT progress_days FROM group_challenge_participants p WHERE p.challenge_id = c.id AND p.user_id = $${params.length}), 0) AS my_progress`;
    }
    const { rows } = await query(
      `SELECT c.*,
              (SELECT COUNT(*)::int FROM group_challenge_participants p WHERE p.challenge_id = c.id) AS participant_count,
              ${myProgressSql}
       FROM group_challenges c
       WHERE c.group_id = $1
       ORDER BY c.created_at DESC`,
      params
    );
    return res.json({ challenges: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/community/groups/:id/challenges
router.post(
  '/groups/:id/challenges',
  authenticate,
  [
    body('title').trim().isLength({ min: 3, max: 150 }),
    body('description').optional().isString(),
    body('targetDays').optional().isInt({ min: 1, max: 365 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { title, description = '', targetDays = 7 } = req.body;
      const { rows } = await query(
        `INSERT INTO group_challenges (group_id, title, description, target_days, end_date, created_by)
         VALUES ($1, $2, $3, $4::int, CURRENT_DATE + make_interval(days => $4::int), $5)
         RETURNING *`,
        [req.params.id, title, description, targetDays, req.user.id]
      );
      return res.status(201).json({ challenge: { ...rows[0], participant_count: 0, my_progress: 0 } });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/community/challenges/:id/progress
router.post('/challenges/:id/progress', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `INSERT INTO group_challenge_participants (challenge_id, user_id, progress_days)
       VALUES ($1, $2, 1)
       ON CONFLICT (challenge_id, user_id)
       DO UPDATE SET progress_days = group_challenge_participants.progress_days + 1, updated_at = NOW()
       RETURNING *`,
      [req.params.id, req.user.id]
    );
    return res.json({ progress: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// GET /api/community/groups/:id/events
router.get('/groups/:id/events', optionalAuth, async (req, res, next) => {
  try {
    const params = [req.params.id];
    let myStatusSql = `NULL AS my_status`;
    if (req.user) {
      params.push(Number(req.user.id));
      myStatusSql = `(SELECT status FROM event_attendance ea WHERE ea.event_id = e.id AND ea.user_id = $${params.length}) AS my_status`;
    }
    const { rows } = await query(
      `SELECT e.*,
              (SELECT COUNT(*)::int FROM event_attendance ea WHERE ea.event_id = e.id AND ea.status IN ('going', 'checked_in')) AS going_count,
              (SELECT COUNT(*)::int FROM event_attendance ea WHERE ea.event_id = e.id AND ea.status = 'checked_in') AS checked_in_count,
              ${myStatusSql}
       FROM group_events e
       WHERE e.group_id = $1
       ORDER BY e.event_date ASC`,
      params
    );
    return res.json({ events: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/community/groups/:id/events
router.post(
  '/groups/:id/events',
  authenticate,
  [
    body('title').trim().isLength({ min: 3, max: 150 }),
    body('eventDate').isISO8601().withMessage('Valid ISO date is required'),
    body('location').optional().isString(),
    body('description').optional().isString()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { title, eventDate, location = 'Online', description = '' } = req.body;
      const { rows } = await query(
        `INSERT INTO group_events (group_id, title, description, event_date, location, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [req.params.id, title, description, eventDate, location, req.user.id]
      );
      return res.status(201).json({ event: { ...rows[0], going_count: 0, checked_in_count: 0, my_status: null } });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/community/events/:id/attendance
router.post(
  '/events/:id/attendance',
  authenticate,
  [body('status').isIn(['going', 'checked_in', 'declined'])],
  handleValidation,
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const { rows } = await query(
        `INSERT INTO event_attendance (event_id, user_id, status, checked_in_at)
         VALUES ($1, $2, $3::varchar, CASE WHEN $3::varchar = 'checked_in' THEN NOW() ELSE NULL END)
         ON CONFLICT (event_id, user_id)
         DO UPDATE SET
           status = EXCLUDED.status,
           checked_in_at = CASE WHEN EXCLUDED.status = 'checked_in' THEN NOW() ELSE event_attendance.checked_in_at END
         RETURNING *`,
        [req.params.id, req.user.id, status]
      );
      return res.json({ attendance: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
