const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

// GET /api/worship/songs
router.get('/songs', optionalAuth, async (req, res, next) => {
  try {
    const style = req.query.style ? String(req.query.style).trim() : null;
    const params = [];
    let where = '';
    if (style && style !== 'All') {
      params.push(style);
      where = 'WHERE LOWER(worship_style) = LOWER($1)';
    }

    const { rows } = await query(
      `SELECT * FROM worship_songs ${where} ORDER BY is_recommended DESC, title ASC`,
      params
    );

    const preferredStyles = req.user?.preferences?.worship_styles || [];
    const recommended = rows.filter(
      (s) => s.is_recommended || preferredStyles.includes(s.worship_style)
    );

    return res.json({ songs: rows, recommended });
  } catch (err) {
    return next(err);
  }
});

// GET /api/worship/playlists
router.get('/playlists', authenticate, async (req, res, next) => {
  try {
    const playlistsResult = await query(
      'SELECT * FROM playlists WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    const playlists = [];
    for (const pl of playlistsResult.rows) {
      const songsResult = await query(
        `SELECT ws.*
         FROM playlist_songs ps
         JOIN worship_songs ws ON ws.id = ps.song_id
         WHERE ps.playlist_id = $1
         ORDER BY ps.added_at DESC`,
        [pl.id]
      );
      playlists.push({ ...pl, songs: songsResult.rows });
    }
    return res.json({ playlists });
  } catch (err) {
    return next(err);
  }
});

// POST /api/worship/playlists
router.post(
  '/playlists',
  authenticate,
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Playlist name is required'),
    body('description').optional().isString().isLength({ max: 300 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, description = '' } = req.body;
      const { rows } = await query(
        `INSERT INTO playlists (user_id, name, description)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [req.user.id, name, description]
      );
      return res.status(201).json({ playlist: { ...rows[0], songs: [] } });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/worship/playlists/:id/songs
router.post(
  '/playlists/:id/songs',
  authenticate,
  [body('songId').isInt().withMessage('songId is required')],
  handleValidation,
  async (req, res, next) => {
    try {
      const owned = await query('SELECT id FROM playlists WHERE id = $1 AND user_id = $2', [
        req.params.id,
        req.user.id
      ]);
      if (!owned.rows.length) {
        return res.status(404).json({ error: 'Playlist not found' });
      }
      await query(
        `INSERT INTO playlist_songs (playlist_id, song_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [req.params.id, req.body.songId]
      );
      return res.status(201).json({ added: true });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/worship/playlists/:id/songs/:songId
router.delete('/playlists/:id/songs/:songId', authenticate, async (req, res, next) => {
  try {
    const owned = await query('SELECT id FROM playlists WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id
    ]);
    if (!owned.rows.length) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    await query('DELETE FROM playlist_songs WHERE playlist_id = $1 AND song_id = $2', [
      req.params.id,
      req.params.songId
    ]);
    return res.json({ removed: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
