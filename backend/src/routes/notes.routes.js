const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

function normalizeTags(raw) {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  return [];
}

// GET /api/notes?q=
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const params = [req.user.id];
    let searchSql = '';
    if (q) {
      params.push(`%${q}%`);
      searchSql = `AND (title ILIKE $2 OR preacher ILIKE $2 OR scripture_ref ILIKE $2 OR content ILIKE $2)`;
    }
    const { rows } = await query(
      `SELECT id, title, preacher, sermon_date, scripture_ref, content, tags, is_pinned, created_at, updated_at
       FROM sermon_notes
       WHERE user_id = $1 ${searchSql}
       ORDER BY is_pinned DESC, sermon_date DESC, updated_at DESC
       LIMIT 150`,
      params
    );
    return res.json({ notes: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/notes
router.post(
  '/',
  [
    body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Title is required'),
    body('content').optional().isString()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        title,
        preacher = '',
        sermon_date = new Date().toISOString().slice(0, 10),
        scripture_ref = '',
        content = '',
        tags = [],
        is_pinned = false
      } = req.body;

      const { rows } = await query(
        `INSERT INTO sermon_notes (user_id, title, preacher, sermon_date, scripture_ref, content, tags, is_pinned)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, title, preacher, sermon_date, scripture_ref, content, tags, is_pinned, created_at, updated_at`,
        [
          req.user.id,
          title.trim(),
          String(preacher).trim().slice(0, 120),
          sermon_date || new Date().toISOString().slice(0, 10),
          String(scripture_ref).trim().slice(0, 120),
          String(content),
          normalizeTags(tags),
          Boolean(is_pinned)
        ]
      );
      return res.status(201).json({ note: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/notes/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid note ID' });

    const existingRes = await query(
      'SELECT * FROM sermon_notes WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (!existingRes.rows[0]) {
      return res.status(404).json({ error: 'Note not found' });
    }
    const existing = existingRes.rows[0];
    const nextTitle = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
    if (!nextTitle) return res.status(400).json({ error: 'Title is required' });

    const { rows } = await query(
      `UPDATE sermon_notes
       SET title = $1,
           preacher = $2,
           sermon_date = $3,
           scripture_ref = $4,
           content = $5,
           tags = $6,
           is_pinned = $7,
           updated_at = NOW()
       WHERE id = $8 AND user_id = $9
       RETURNING id, title, preacher, sermon_date, scripture_ref, content, tags, is_pinned, created_at, updated_at`,
      [
        nextTitle.slice(0, 200),
        req.body.preacher !== undefined ? String(req.body.preacher).trim().slice(0, 120) : existing.preacher,
        req.body.sermon_date !== undefined ? req.body.sermon_date : existing.sermon_date,
        req.body.scripture_ref !== undefined
          ? String(req.body.scripture_ref).trim().slice(0, 120)
          : existing.scripture_ref,
        req.body.content !== undefined ? String(req.body.content) : existing.content,
        req.body.tags !== undefined ? normalizeTags(req.body.tags) : existing.tags,
        req.body.is_pinned !== undefined ? Boolean(req.body.is_pinned) : existing.is_pinned,
        id,
        req.user.id
      ]
    );
    return res.json({ note: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/notes/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid note ID' });

    const { rowCount } = await query(
      'DELETE FROM sermon_notes WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (!rowCount) {
      return res.status(404).json({ error: 'Note not found' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
