const express = require('express');
const { query } = require('../config/db');
const { authenticate, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/events
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const userId = req.user ? req.user.id : null;
    const category = String(req.query.category || '').trim().toLowerCase();
    const params = [];
    let categoryFilter = '';
    if (category && category !== 'all') {
      params.push(category);
      categoryFilter = `AND e.category = $${params.length}`;
    }

    let selectUserFields = 'FALSE AS has_reminder, NULL::int AS remind_before_minutes';
    if (userId) {
      params.push(userId);
      const uIdx = params.length;
      selectUserFields = `
        EXISTS(SELECT 1 FROM church_event_reminders r2 WHERE r2.event_id = e.id AND r2.user_id = $${uIdx}) AS has_reminder,
        (SELECT r3.remind_before_minutes FROM church_event_reminders r3 WHERE r3.event_id = e.id AND r3.user_id = $${uIdx} LIMIT 1) AS remind_before_minutes
      `;
    }

    const { rows } = await query(
      `SELECT e.id, e.title, e.description, e.category, e.location,
              e.event_date, e.start_time, e.end_time, e.is_featured, e.created_at,
              (SELECT COUNT(*)::int FROM church_event_reminders r WHERE r.event_id = e.id) AS reminder_count,
              ${selectUserFields}
       FROM church_events e
       WHERE e.is_published = TRUE
         AND e.event_date >= CURRENT_DATE - INTERVAL '1 day'
         ${categoryFilter}
       ORDER BY e.event_date ASC, e.start_time ASC, e.id ASC
       LIMIT 60`,
      params
    );
    return res.json({ events: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/events/:id/reminder
router.post('/:id/reminder', authenticate, async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
    const minutes = Math.min(10080, Math.max(5, parseInt(req.body.remind_before_minutes, 10) || 60));

    const check = await query('SELECT id FROM church_events WHERE id = $1 AND is_published = TRUE', [eventId]);
    if (!check.rows[0]) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const { rows } = await query(
      `INSERT INTO church_event_reminders (event_id, user_id, remind_before_minutes)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, user_id)
       DO UPDATE SET remind_before_minutes = EXCLUDED.remind_before_minutes
       RETURNING id, event_id, remind_before_minutes, created_at`,
      [eventId, req.user.id, minutes]
    );
    return res.status(201).json({ reminder: rows[0], has_reminder: true });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/events/:id/reminder
router.delete('/:id/reminder', authenticate, async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });

    await query(
      'DELETE FROM church_event_reminders WHERE event_id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );
    return res.json({ removed: true, has_reminder: false });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
