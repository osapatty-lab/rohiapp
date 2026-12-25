const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { delCache } = require('../config/redis');
const { clearMaintenanceCache } = require('../config/maintenance');
const {
  ADMIN_ROLES,
  authenticate,
  requireAdmin,
  requireAdminRole
} = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { uploadMedia } = require('../middleware/upload');
const { logAdminAction } = require('../services/auditService');
const { sendPasswordResetEmail } = require('../services/emailService');

const router = express.Router();

const VALID_USER_ROLES = ['user', ...ADMIN_ROLES];
const backupsDir = path.resolve(__dirname, '../../backups');

router.use(authenticate, requireAdmin);

// Helper: normalize devotion payload (supports both legacy & new spec field names)
function normalizeDevotionBody(bodyData = {}, existing = null) {
  const rawDate =
    bodyData.date ||
    (bodyData.publish_date ? String(bodyData.publish_date).slice(0, 10) : null) ||
    (existing ? new Date(existing.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));

  const publishDate =
    bodyData.publish_date !== undefined
      ? bodyData.publish_date || null
      : existing
        ? existing.publish_date
        : `${rawDate}T00:00:00.000Z`;

  return {
    date: rawDate,
    title: bodyData.title ?? existing?.title ?? '',
    scripture_reference: bodyData.scripture_reference ?? existing?.scripture_reference ?? '',
    scripture_text: bodyData.scripture_text ?? existing?.scripture_text ?? '',
    scripture_versions: bodyData.scripture_versions ?? existing?.scripture_versions ?? {},
    devotion_content: bodyData.devotion_content ?? bodyData.content ?? existing?.devotion_content ?? '',
    audio_url: bodyData.audio_url ?? bodyData.audio_file_url ?? existing?.audio_url ?? null,
    video_url: bodyData.video_url ?? bodyData.video_file_url ?? existing?.video_url ?? null,
    prayer_request: bodyData.prayer_request ?? existing?.prayer_request ?? '',
    discussion_prompt: bodyData.discussion_prompt ?? existing?.discussion_prompt ?? '',
    publish_date: publishDate,
    tags: Array.isArray(bodyData.tags)
      ? bodyData.tags
      : typeof bodyData.tags === 'string'
        ? bodyData.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : existing?.tags ?? [],
    is_published:
      bodyData.is_published !== undefined ? Boolean(bodyData.is_published) : Boolean(existing?.is_published)
  };
}

function decorateDevotion(row) {
  if (!row) return row;
  return {
    ...row,
    content: row.devotion_content,
    audio_file_url: row.audio_url,
    video_file_url: row.video_url
  };
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ============================================================
// MEDIA UPLOAD (up to 50MB: audio, video, images)
// ============================================================
router.post(
  '/upload',
  requireAdminRole('content_manager', 'social_media_manager'),
  uploadMedia.single('file'),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided' });
    }
    const url = `/uploads/media/${req.file.filename}`;
    const fullUrl = `${req.protocol}://${req.get('host')}${url}`;
    await logAdminAction(req, 'upload_media', 'media', req.file.filename, {
      mimetype: req.file.mimetype,
      size: req.file.size
    });
    return res.status(201).json({
      url,
      fullUrl,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size
    });
  }
);

// ============================================================
// ANALYTICS & DASHBOARD OVERVIEW
// ============================================================
router.get('/analytics', async (_req, res, next) => {
  try {
    const [
      usersRes,
      devotionsRes,
      engagementRes,
      reportsRes,
      groupsRes,
      commentsRes,
      prayersRes,
      announcementsRes,
      platformsRes,
      podcastsRes,
      recentActivityRes,
      currencyRes
    ] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total_users,
                    COUNT(*) FILTER (WHERE last_completed_date >= CURRENT_DATE - INTERVAL '1 day')::int AS dau_estimate,
                    COUNT(*) FILTER (WHERE is_banned = TRUE)::int AS banned_users
             FROM users`),
      query(`SELECT COUNT(*)::int AS total_devotions,
                    COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published_devotions,
                    COUNT(*) FILTER (WHERE is_published = FALSE)::int AS draft_devotions,
                    COALESCE(SUM(share_count), 0)::int AS total_shares
             FROM devotions`),
      query(`SELECT COUNT(*) FILTER (WHERE is_completed = TRUE)::int AS total_completions,
                    COUNT(*) FILTER (WHERE is_saved = TRUE)::int AS total_bookmarks
             FROM user_devotion`),
      query(`SELECT COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_reports FROM content_reports`),
      query(`SELECT COUNT(*)::int AS total_groups FROM prayer_groups`),
      query('SELECT COUNT(*)::int AS total_comments FROM comments'),
      query('SELECT COUNT(*)::int AS total_prayers FROM prayer_requests'),
      query(`SELECT COUNT(*)::int AS total_announcements,
                    COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_announcements
             FROM announcements`).catch(() => ({ rows: [{ total_announcements: 0, active_announcements: 0 }] })),
      query(`SELECT COUNT(*)::int AS total_platforms,
                    COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_platforms
             FROM media_platforms`).catch(() => ({ rows: [{ total_platforms: 0, active_platforms: 0 }] })),
      query(`SELECT COUNT(*)::int AS total_episodes,
                    COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published_episodes
             FROM podcast_episodes`).catch(() => ({ rows: [{ total_episodes: 0, published_episodes: 0 }] })),
      query(`SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.created_at,
                    u.username AS admin_username
             FROM admin_audit_logs l
             LEFT JOIN users u ON u.id = l.admin_id
             ORDER BY l.created_at DESC
             LIMIT 12`).catch(() => ({ rows: [] })),
      query(`SELECT value FROM system_settings WHERE key = 'currency'`).catch(() => ({ rows: [] }))
    ]);

    const currency = currencyRes.rows[0]?.value || {
      code: 'GHS',
      symbol: '₵',
      locale: 'en-GH',
      label: 'Ghanaian Cedi'
    };
    const totalAmount = 0;
    const monthlyAmount = 0;
    const formattedTotal = `${currency.symbol || '₵'}${totalAmount.toFixed(2)}`;

    const totalUsers = usersRes.rows[0].total_users || 1;
    const totalCompletions = engagementRes.rows[0].total_completions || 0;
    const publishedDevotions = devotionsRes.rows[0].published_devotions || 1;

    return res.json({
      analytics: {
        totalUsers: usersRes.rows[0].total_users,
        dau: usersRes.rows[0].dau_estimate,
        bannedUsers: usersRes.rows[0].banned_users,
        totalDevotions: devotionsRes.rows[0].total_devotions,
        publishedDevotions: devotionsRes.rows[0].published_devotions,
        draftDevotions: devotionsRes.rows[0].draft_devotions,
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
        pendingReports: reportsRes.rows[0].pending_reports,
        totalAnnouncements: announcementsRes.rows[0].total_announcements,
        activeAnnouncements: announcementsRes.rows[0].active_announcements,
        totalPlatforms: platformsRes.rows[0].total_platforms,
        activePlatforms: platformsRes.rows[0].active_platforms,
        totalEpisodes: podcastsRes.rows[0].total_episodes,
        publishedEpisodes: podcastsRes.rows[0].published_episodes,
        currency,
        givingSummary: {
          totalAmount,
          monthlyAmount,
          formattedTotal
        },
        recentActivity: recentActivityRes.rows
      }
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// DEVOTIONALS CMS (both /devotionals/* and legacy /devotions/*)
// ============================================================
const listDevotionalsHandler = async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM devotions ORDER BY date DESC');
    return res.json({ devotions: rows.map(decorateDevotion) });
  } catch (err) {
    return next(err);
  }
};

const getDevotionalHandler = async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM devotions WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Devotion not found' });
    return res.json({ devotion: decorateDevotion(rows[0]) });
  } catch (err) {
    return next(err);
  }
};

const createDevotionalValidators = [
  body('title').trim().isLength({ min: 3, max: 255 }).withMessage('Title must be at least 3 characters'),
  body('scripture_text').trim().notEmpty().withMessage('Scripture text is required'),
  body('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
  body('is_published').optional().isBoolean()
];

const createDevotionalHandler = async (req, res, next) => {
  try {
    const data = normalizeDevotionBody(req.body);
    if (!data.devotion_content || data.devotion_content.trim().length < 20) {
      return res.status(400).json({ error: 'Devotion content must be at least 20 characters' });
    }

    const { rows } = await query(
      `INSERT INTO devotions (
         date, title, scripture_reference, scripture_text, scripture_versions,
         devotion_content, audio_url, video_url, prayer_request, discussion_prompt,
         publish_date, tags, created_by, is_published
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        data.date,
        data.title,
        data.scripture_reference,
        data.scripture_text,
        JSON.stringify(data.scripture_versions),
        data.devotion_content,
        data.audio_url,
        data.video_url,
        data.prayer_request,
        data.discussion_prompt,
        data.publish_date,
        data.tags,
        req.user.id,
        data.is_published
      ]
    );
    await delCache(`devotion:date:${data.date}`);
    await logAdminAction(req, 'create_devotion', 'devotion', rows[0].id, { title: data.title, date: data.date });
    return res.status(201).json({ devotion: decorateDevotion(rows[0]) });
  } catch (err) {
    return next(err);
  }
};

const updateDevotionalHandler = async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM devotions WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) {
      return res.status(404).json({ error: 'Devotion not found' });
    }
    const cur = existing.rows[0];
    const data = normalizeDevotionBody(req.body, cur);

    const { rows } = await query(
      `UPDATE devotions
       SET date = $1, title = $2, scripture_reference = $3, scripture_text = $4,
           scripture_versions = $5, devotion_content = $6, audio_url = $7, video_url = $8,
           prayer_request = $9, discussion_prompt = $10, publish_date = $11,
           tags = $12, is_published = $13, version = COALESCE(version, 1) + 1
       WHERE id = $14
       RETURNING *`,
      [
        data.date,
        data.title,
        data.scripture_reference,
        data.scripture_text,
        JSON.stringify(data.scripture_versions),
        data.devotion_content,
        data.audio_url,
        data.video_url,
        data.prayer_request,
        data.discussion_prompt,
        data.publish_date,
        data.tags,
        data.is_published,
        req.params.id
      ]
    );
    await delCache(`devotion:date:${new Date(cur.date).toISOString().slice(0, 10)}`);
    await delCache(`devotion:date:${new Date(data.date).toISOString().slice(0, 10)}`);
    await logAdminAction(req, 'update_devotion', 'devotion', rows[0].id, { title: data.title, version: rows[0].version });
    return res.json({ devotion: decorateDevotion(rows[0]) });
  } catch (err) {
    return next(err);
  }
};

const deleteDevotionalHandler = async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM devotions WHERE id = $1 RETURNING id, title, date', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Devotion not found' });
    await delCache(`devotion:date:${new Date(rows[0].date).toISOString().slice(0, 10)}`);
    await logAdminAction(req, 'delete_devotion', 'devotion', rows[0].id, { title: rows[0].title });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
};

router.get('/devotionals/list', requireAdminRole('content_manager', 'analytics_viewer'), listDevotionalsHandler);
router.get('/devotionals/:id', requireAdminRole('content_manager', 'analytics_viewer'), getDevotionalHandler);
router.post('/devotionals/create', requireAdminRole('content_manager'), createDevotionalValidators, handleValidation, createDevotionalHandler);
router.put('/devotionals/update/:id', requireAdminRole('content_manager'), updateDevotionalHandler);
router.delete('/devotionals/delete/:id', requireAdminRole('content_manager'), deleteDevotionalHandler);

// Legacy aliases
router.get('/devotions', requireAdminRole('content_manager', 'analytics_viewer'), listDevotionalsHandler);
router.post('/devotions', requireAdminRole('content_manager'), createDevotionalValidators, handleValidation, createDevotionalHandler);
router.put('/devotions/:id', requireAdminRole('content_manager'), updateDevotionalHandler);
router.delete('/devotions/:id', requireAdminRole('content_manager'), deleteDevotionalHandler);

// ============================================================
// ANNOUNCEMENTS CMS
// ============================================================
router.get('/announcements/list', requireAdminRole('content_manager', 'analytics_viewer'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.priority) {
      params.push(Number(req.query.priority));
      conditions.push(`priority_level = $${params.length}`);
    }
    if (req.query.visibility) {
      params.push(String(req.query.visibility));
      conditions.push(`visibility = $${params.length}`);
    }
    if (req.query.active === 'true' || req.query.active === 'false') {
      params.push(req.query.active === 'true');
      conditions.push(`is_active = $${params.length}`);
    }
    if (req.query.from) {
      params.push(req.query.from);
      conditions.push(`COALESCE(published_at, created_at) >= $${params.length}::timestamptz`);
    }
    if (req.query.to) {
      params.push(req.query.to);
      conditions.push(`COALESCE(published_at, created_at) <= $${params.length}::timestamptz`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT a.*, u.username AS created_by_username
       FROM announcements a
       LEFT JOIN users u ON u.id = a.created_by
       ${where}
       ORDER BY a.priority_level DESC, a.created_at DESC`,
      params
    );
    return res.json({ announcements: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/announcements/create',
  requireAdminRole('content_manager'),
  [
    body('title').trim().isLength({ min: 2, max: 255 }),
    body('content').trim().notEmpty(),
    body('priority_level').optional().isInt({ min: 1, max: 5 }),
    body('visibility').optional().isIn(['all', 'public', 'private']),
    body('is_active').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        title,
        content,
        image_url = null,
        link_url = null,
        priority_level = 3,
        visibility = 'all',
        is_active = true,
        published_at = null,
        expires_at = null
      } = req.body;

      const { rows } = await query(
        `INSERT INTO announcements (
           title, content, image_url, link_url, priority_level, visibility,
           is_active, published_at, expires_at, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING *`,
        [title, content, image_url, link_url, Number(priority_level), visibility, Boolean(is_active), published_at || null, expires_at || null, req.user.id]
      );
      await logAdminAction(req, 'create_announcement', 'announcement', rows[0].id, { title, priority_level });
      return res.status(201).json({ announcement: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/announcements/update/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM announcements WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Announcement not found' });
    const cur = existing.rows[0];
    const { rows } = await query(
      `UPDATE announcements
       SET title = $1, content = $2, image_url = $3, link_url = $4,
           priority_level = $5, visibility = $6, is_active = $7,
           published_at = $8, expires_at = $9
       WHERE id = $10
       RETURNING *`,
      [
        req.body.title ?? cur.title,
        req.body.content ?? cur.content,
        req.body.image_url !== undefined ? req.body.image_url || null : cur.image_url,
        req.body.link_url !== undefined ? req.body.link_url || null : cur.link_url,
        req.body.priority_level !== undefined ? Number(req.body.priority_level) : cur.priority_level,
        req.body.visibility ?? cur.visibility,
        req.body.is_active !== undefined ? Boolean(req.body.is_active) : cur.is_active,
        req.body.published_at !== undefined ? req.body.published_at || null : cur.published_at,
        req.body.expires_at !== undefined ? req.body.expires_at || null : cur.expires_at,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_announcement', 'announcement', rows[0].id, { title: rows[0].title });
    return res.json({ announcement: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/announcements/delete/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM announcements WHERE id = $1 RETURNING id, title', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Announcement not found' });
    await logAdminAction(req, 'delete_announcement', 'announcement', rows[0].id, { title: rows[0].title });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// MEDIA PLATFORMS (YouTube, Facebook, Instagram, Podcast)
// ============================================================
router.get('/media-platforms/list', requireAdminRole('social_media_manager', 'analytics_viewer'), async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM media_platforms ORDER BY platform_name ASC, created_at DESC');
    return res.json({ platforms: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/media-platforms/create',
  requireAdminRole('social_media_manager'),
  [
    body('platform_name').isIn(['youtube', 'facebook', 'instagram', 'podcast']),
    body('platform_url').trim().notEmpty(),
    body('embed_code').optional().isString(),
    body('metadata').optional().isObject(),
    body('is_active').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { platform_name, platform_url, embed_code = '', metadata = {}, is_active = true } = req.body;
      const { rows } = await query(
        `INSERT INTO media_platforms (platform_name, platform_url, embed_code, metadata, is_active)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING *`,
        [platform_name, platform_url, embed_code, JSON.stringify(metadata), Boolean(is_active)]
      );
      await logAdminAction(req, 'create_media_platform', 'media_platform', rows[0].id, { platform_name });
      return res.status(201).json({ platform: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/media-platforms/update/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM media_platforms WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Media platform not found' });
    const cur = existing.rows[0];
    const { rows } = await query(
      `UPDATE media_platforms
       SET platform_name = $1, platform_url = $2, embed_code = $3, metadata = $4, is_active = $5
       WHERE id = $6
       RETURNING *`,
      [
        req.body.platform_name ?? cur.platform_name,
        req.body.platform_url ?? cur.platform_url,
        req.body.embed_code !== undefined ? req.body.embed_code : cur.embed_code,
        JSON.stringify(req.body.metadata !== undefined ? req.body.metadata : cur.metadata),
        req.body.is_active !== undefined ? Boolean(req.body.is_active) : cur.is_active,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_media_platform', 'media_platform', rows[0].id, { platform_name: rows[0].platform_name });
    return res.json({ platform: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/media-platforms/delete/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM media_platforms WHERE id = $1 RETURNING id, platform_name', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Media platform not found' });
    await logAdminAction(req, 'delete_media_platform', 'media_platform', rows[0].id, { platform_name: rows[0].platform_name });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// PODCAST EPISODES
// ============================================================
router.get('/podcast-episodes/list', requireAdminRole('social_media_manager', 'analytics_viewer'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.*, u.username AS created_by_username
       FROM podcast_episodes p
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY COALESCE(p.publish_date, p.created_at) DESC`
    );
    return res.json({ episodes: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/podcast-episodes/create',
  requireAdminRole('social_media_manager'),
  [
    body('title').trim().isLength({ min: 2, max: 255 }),
    body('audio_file_url').trim().notEmpty(),
    body('duration').optional().isInt({ min: 0 }),
    body('is_published').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        title,
        description = '',
        audio_file_url,
        cover_image_url = null,
        category_tags = [],
        duration = 0,
        publish_date = null,
        is_published = false
      } = req.body;

      const tagsArr = Array.isArray(category_tags)
        ? category_tags
        : typeof category_tags === 'string'
          ? category_tags.split(',').map((t) => t.trim()).filter(Boolean)
          : [];

      const { rows } = await query(
        `INSERT INTO podcast_episodes (
           title, description, audio_file_url, cover_image_url, category_tags,
           duration, publish_date, is_published, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [title, description, audio_file_url, cover_image_url, tagsArr, Number(duration) || 0, publish_date || null, Boolean(is_published), req.user.id]
      );
      await logAdminAction(req, 'create_podcast_episode', 'podcast_episode', rows[0].id, { title });
      return res.status(201).json({ episode: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/podcast-episodes/update/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM podcast_episodes WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Podcast episode not found' });
    const cur = existing.rows[0];
    const tagsArr =
      req.body.category_tags !== undefined
        ? Array.isArray(req.body.category_tags)
          ? req.body.category_tags
          : String(req.body.category_tags).split(',').map((t) => t.trim()).filter(Boolean)
        : cur.category_tags;

    const { rows } = await query(
      `UPDATE podcast_episodes
       SET title = $1, description = $2, audio_file_url = $3, cover_image_url = $4,
           category_tags = $5, duration = $6, publish_date = $7, is_published = $8
       WHERE id = $9
       RETURNING *`,
      [
        req.body.title ?? cur.title,
        req.body.description ?? cur.description,
        req.body.audio_file_url ?? cur.audio_file_url,
        req.body.cover_image_url !== undefined ? req.body.cover_image_url || null : cur.cover_image_url,
        tagsArr,
        req.body.duration !== undefined ? Number(req.body.duration) || 0 : cur.duration,
        req.body.publish_date !== undefined ? req.body.publish_date || null : cur.publish_date,
        req.body.is_published !== undefined ? Boolean(req.body.is_published) : cur.is_published,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_podcast_episode', 'podcast_episode', rows[0].id, { title: rows[0].title });
    return res.json({ episode: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/podcast-episodes/delete/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM podcast_episodes WHERE id = $1 RETURNING id, title', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Podcast episode not found' });
    await logAdminAction(req, 'delete_podcast_episode', 'podcast_episode', rows[0].id, { title: rows[0].title });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// SOCIAL LINKS
// ============================================================
router.get('/social-links/list', requireAdminRole('social_media_manager', 'analytics_viewer'), async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM social_links ORDER BY display_order ASC, id ASC');
    return res.json({ links: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/social-links/create',
  requireAdminRole('social_media_manager'),
  [
    body('platform_name').isIn(['youtube', 'facebook', 'instagram', 'twitter']),
    body('url').trim().notEmpty(),
    body('icon_class').optional().isString(),
    body('is_active').optional().isBoolean(),
    body('display_order').optional().isInt()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { platform_name, url, icon_class = '', is_active = true, display_order = 0 } = req.body;
      const { rows } = await query(
        `INSERT INTO social_links (platform_name, url, icon_class, is_active, display_order)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING *`,
        [platform_name, url, icon_class, Boolean(is_active), Number(display_order) || 0]
      );
      await logAdminAction(req, 'create_social_link', 'social_link', rows[0].id, { platform_name });
      return res.status(201).json({ link: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/social-links/update/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM social_links WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Social link not found' });
    const cur = existing.rows[0];
    const { rows } = await query(
      `UPDATE social_links
       SET platform_name = $1, url = $2, icon_class = $3, is_active = $4, display_order = $5
       WHERE id = $6
       RETURNING *`,
      [
        req.body.platform_name ?? cur.platform_name,
        req.body.url ?? cur.url,
        req.body.icon_class !== undefined ? req.body.icon_class : cur.icon_class,
        req.body.is_active !== undefined ? Boolean(req.body.is_active) : cur.is_active,
        req.body.display_order !== undefined ? Number(req.body.display_order) || 0 : cur.display_order,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_social_link', 'social_link', rows[0].id, { platform_name: rows[0].platform_name });
    return res.json({ link: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/social-links/delete/:id', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM social_links WHERE id = $1 RETURNING id, platform_name', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Social link not found' });
    await logAdminAction(req, 'delete_social_link', 'social_link', rows[0].id, { platform_name: rows[0].platform_name });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// WORSHIP MEDIA LIBRARY (Music & Video Uploads)
// ============================================================
router.get(
  '/worship-songs/list',
  requireAdminRole('content_manager', 'social_media_manager', 'analytics_viewer'),
  async (_req, res, next) => {
    try {
      const { rows } = await query('SELECT * FROM worship_songs ORDER BY created_at DESC, id DESC');
      return res.json({ songs: rows });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/worship-songs/create',
  requireAdminRole('content_manager', 'social_media_manager'),
  [
    body('title').trim().isLength({ min: 2, max: 200 }).withMessage('Title is required'),
    body('artist').optional().trim().isLength({ max: 150 }),
    body('worship_style').optional().trim().isLength({ max: 60 }),
    body('duration_seconds').optional().isInt({ min: 0 }),
    body('audio_url').optional({ nullable: true }).isString(),
    body('video_url').optional({ nullable: true }).isString(),
    body('cover_url').optional({ nullable: true }).isString(),
    body('is_recommended').optional().isBoolean()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        title,
        artist = 'RohiApp Media',
        worship_style = 'Smooth Jazz',
        duration_seconds = 0,
        audio_url = null,
        video_url = null,
        cover_url = null,
        spotify_url = null,
        apple_music_url = null,
        is_recommended = false
      } = req.body;

      if (!audio_url && !video_url) {
        return res.status(400).json({ error: 'Please provide or upload an audio or video file' });
      }

      const { rows } = await query(
        `INSERT INTO worship_songs (
           title, artist, worship_style, duration_seconds, audio_url, video_url,
           cover_url, spotify_url, apple_music_url, is_recommended
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING *`,
        [
          title,
          artist || 'RohiApp Media',
          worship_style || 'Smooth Jazz',
          Number(duration_seconds) || 0,
          audio_url || null,
          video_url || null,
          cover_url || null,
          spotify_url || null,
          apple_music_url || null,
          Boolean(is_recommended)
        ]
      );
      await logAdminAction(req, 'create_worship_media', 'worship_song', rows[0].id, { title, worship_style });
      return res.status(201).json({ song: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/worship-songs/update/:id',
  requireAdminRole('content_manager', 'social_media_manager'),
  async (req, res, next) => {
    try {
      const existing = await query('SELECT * FROM worship_songs WHERE id = $1', [req.params.id]);
      if (!existing.rows.length) return res.status(404).json({ error: 'Media item not found' });
      const cur = existing.rows[0];
      const { rows } = await query(
        `UPDATE worship_songs
         SET title = $1, artist = $2, worship_style = $3, duration_seconds = $4,
             audio_url = $5, video_url = $6, cover_url = $7,
             spotify_url = $8, apple_music_url = $9, is_recommended = $10
         WHERE id = $11
         RETURNING *`,
        [
          req.body.title ?? cur.title,
          req.body.artist ?? cur.artist,
          req.body.worship_style ?? cur.worship_style,
          req.body.duration_seconds !== undefined ? Number(req.body.duration_seconds) || 0 : cur.duration_seconds,
          req.body.audio_url !== undefined ? req.body.audio_url || null : cur.audio_url,
          req.body.video_url !== undefined ? req.body.video_url || null : cur.video_url,
          req.body.cover_url !== undefined ? req.body.cover_url || null : cur.cover_url,
          req.body.spotify_url !== undefined ? req.body.spotify_url || null : cur.spotify_url,
          req.body.apple_music_url !== undefined ? req.body.apple_music_url || null : cur.apple_music_url,
          req.body.is_recommended !== undefined ? Boolean(req.body.is_recommended) : cur.is_recommended,
          req.params.id
        ]
      );
      await logAdminAction(req, 'update_worship_media', 'worship_song', rows[0].id, { title: rows[0].title });
      return res.json({ song: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/worship-songs/delete/:id',
  requireAdminRole('content_manager', 'social_media_manager'),
  async (req, res, next) => {
    try {
      const { rows } = await query('DELETE FROM worship_songs WHERE id = $1 RETURNING id, title', [req.params.id]);
      if (!rows.length) return res.status(404).json({ error: 'Media item not found' });
      await logAdminAction(req, 'delete_worship_media', 'worship_song', rows[0].id, { title: rows[0].title });
      return res.json({ deleted: true, id: rows[0].id });
    } catch (err) {
      return next(err);
    }
  }
);

// ============================================================
// USER MANAGEMENT (super_admin / admin)
// ============================================================
const listUsersHandler = async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.search) {
      params.push(`%${String(req.query.search).trim()}%`);
      conditions.push(`(username ILIKE $${params.length} OR email ILIKE $${params.length})`);
    }
    if (req.query.role && VALID_USER_ROLES.includes(req.query.role)) {
      params.push(req.query.role);
      conditions.push(`role = $${params.length}`);
    }
    if (req.query.status === 'banned') {
      conditions.push('is_banned = TRUE');
    } else if (req.query.status === 'active') {
      conditions.push('is_banned = FALSE');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT id, email, username, role, is_verified, is_banned, banned_at, ban_reason,
              last_login_at, two_factor_enabled, current_streak, longest_streak, created_at
       FROM users
       ${where}
       ORDER BY created_at DESC`,
      params
    );
    return res.json({ users: rows });
  } catch (err) {
    return next(err);
  }
};

router.get('/users/export', requireAdminRole(), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, email, username, role, is_verified, is_banned, current_streak, longest_streak, last_login_at, created_at
       FROM users ORDER BY created_at DESC`
    );
    const headers = ['id', 'email', 'username', 'role', 'is_verified', 'is_banned', 'current_streak', 'longest_streak', 'last_login_at', 'created_at'];
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(','))
    ].join('\n');

    await logAdminAction(req, 'export_users', 'users', null, { count: rows.length });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rohiapp-users-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
});

router.get('/users/list', requireAdminRole(), listUsersHandler);
router.get('/users', requireAdminRole(), listUsersHandler);

router.get('/users/:id', requireAdminRole(), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, email, username, profile_picture, bio, role, is_verified, is_banned,
              banned_at, ban_reason, last_login_at, two_factor_enabled,
              current_streak, longest_streak, last_completed_date, created_at
       FROM users WHERE id = $1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    const [completions, comments, prayers, audits] = await Promise.all([
      query(
        `SELECT ud.devotion_id, d.title, ud.completed_at
         FROM user_devotion ud JOIN devotions d ON d.id = ud.devotion_id
         WHERE ud.user_id = $1 AND ud.is_completed = TRUE
         ORDER BY ud.completed_at DESC LIMIT 10`,
        [req.params.id]
      ),
      query(
        `SELECT id, devotion_id, content, created_at FROM comments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
        [req.params.id]
      ),
      query(
        `SELECT id, devotion_id, content, created_at FROM prayer_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
        [req.params.id]
      ),
      query(
        `SELECT id, action, target_type, target_id, details, created_at
         FROM admin_audit_logs WHERE target_type = 'user' AND target_id = $1
         ORDER BY created_at DESC LIMIT 15`,
        [String(req.params.id)]
      ).catch(() => ({ rows: [] }))
    ]);

    return res.json({
      user: rows[0],
      activity: {
        completions: completions.rows,
        comments: comments.rows,
        prayers: prayers.rows,
        adminEvents: audits.rows
      }
    });
  } catch (err) {
    return next(err);
  }
});

const updateUserValidators = [
  body('role').optional().isIn(VALID_USER_ROLES),
  body('is_verified').optional().isBoolean(),
  body('is_banned').optional().isBoolean(),
  body('ban_reason').optional().isString()
];

const updateUserHandler = async (req, res, next) => {
  try {
    const existing = await query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'User not found' });
    const cur = existing.rows[0];
    const nextBanned = req.body.is_banned !== undefined ? Boolean(req.body.is_banned) : cur.is_banned;

    const { rows } = await query(
      `UPDATE users
       SET role = $1, is_verified = $2, is_banned = $3,
           banned_at = $4, ban_reason = $5
       WHERE id = $6
       RETURNING id, email, username, role, is_verified, is_banned, banned_at, ban_reason, current_streak, longest_streak`,
      [
        req.body.role ?? cur.role,
        req.body.is_verified !== undefined ? Boolean(req.body.is_verified) : cur.is_verified,
        nextBanned,
        nextBanned ? cur.banned_at || new Date() : null,
        req.body.ban_reason !== undefined ? req.body.ban_reason : cur.ban_reason,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_user', 'user', rows[0].id, {
      role: rows[0].role,
      is_banned: rows[0].is_banned
    });
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
};

router.put('/users/update/:id', requireAdminRole(), updateUserValidators, handleValidation, updateUserHandler);
router.put('/users/:id', requireAdminRole(), updateUserValidators, handleValidation, updateUserHandler);

router.post('/users/ban/:id', requireAdminRole(), async (req, res, next) => {
  try {
    if (Number(req.params.id) === Number(req.user.id)) {
      return res.status(400).json({ error: 'You cannot ban your own account' });
    }
    const reason = (req.body?.reason || '').trim();
    const { rows } = await query(
      `UPDATE users SET is_banned = TRUE, banned_at = NOW(), ban_reason = $1
       WHERE id = $2
       RETURNING id, email, username, role, is_banned, banned_at, ban_reason`,
      [reason, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    await logAdminAction(req, 'ban_user', 'user', rows[0].id, { reason });
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/unban/:id', requireAdminRole(), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE users SET is_banned = FALSE, banned_at = NULL, ban_reason = ''
       WHERE id = $1
       RETURNING id, email, username, role, is_banned, banned_at, ban_reason`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    await logAdminAction(req, 'unban_user', 'user', rows[0].id);
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/reset-password/:id', requireAdminRole(), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT id, email, username FROM users WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await query(
      `UPDATE users SET reset_password_token = $1, reset_password_expires = $2 WHERE id = $3`,
      [resetToken, expires, rows[0].id]
    );
    const mailInfo = await sendPasswordResetEmail(rows[0].email, resetToken);
    await logAdminAction(req, 'reset_user_password', 'user', rows[0].id, { email: rows[0].email });
    return res.json({
      message: `Password reset link generated for ${rows[0].email}`,
      resetPreviewUrl: mailInfo.previewUrl
    });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/users/bulk',
  requireAdminRole(),
  [
    body('userIds').isArray({ min: 1 }),
    body('action').isIn(['ban', 'unban', 'role']),
    body('role').optional().isIn(VALID_USER_ROLES)
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { userIds, action, role } = req.body;
      const safeIds = userIds.map(Number).filter((id) => Number.isInteger(id) && id !== Number(req.user.id));
      if (!safeIds.length) {
        return res.status(400).json({ error: 'No eligible user IDs provided' });
      }

      if (action === 'ban') {
        await query(`UPDATE users SET is_banned = TRUE, banned_at = NOW() WHERE id = ANY($1::int[])`, [safeIds]);
      } else if (action === 'unban') {
        await query(`UPDATE users SET is_banned = FALSE, banned_at = NULL, ban_reason = '' WHERE id = ANY($1::int[])`, [safeIds]);
      } else if (action === 'role') {
        if (!role) return res.status(400).json({ error: 'Role is required for bulk role update' });
        await query(`UPDATE users SET role = $1 WHERE id = ANY($2::int[])`, [role, safeIds]);
      }

      await logAdminAction(req, `bulk_${action}`, 'users', safeIds.join(','), { count: safeIds.length, role });
      return res.json({ updated: safeIds.length, action });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/users/delete/:id', requireAdminRole(), async (req, res, next) => {
  try {
    if (Number(req.params.id) === Number(req.user.id)) {
      return res.status(400).json({ error: 'You cannot delete your own account' });
    }
    const { rows } = await query('DELETE FROM users WHERE id = $1 RETURNING id, username, email', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    await logAdminAction(req, 'delete_user', 'user', rows[0].id, { email: rows[0].email });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// SYSTEM SETTINGS, STATUS, BACKUPS & AUDIT LOGS
// ============================================================
router.get('/settings', async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT key, value, updated_at FROM system_settings ORDER BY key ASC');
    const settings = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    return res.json({ settings });
  } catch (err) {
    return next(err);
  }
});

router.put('/settings/update', requireAdminRole(), async (req, res, next) => {
  try {
    const payload = req.body.settings || req.body;
    const allowedKeys = ['branding', 'notifications', 'maintenance', 'backup', 'security', 'currency'];
    const updatedKeys = [];

    for (const key of allowedKeys) {
      if (payload[key] && typeof payload[key] === 'object') {
        await query(
          `INSERT INTO system_settings (key, value, updated_by, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (key)
           DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
          [key, JSON.stringify(payload[key]), req.user.id]
        );
        updatedKeys.push(key);
      }
    }

    clearMaintenanceCache();
    await logAdminAction(req, 'update_settings', 'system_settings', updatedKeys.join(','), { keys: updatedKeys });
    const { rows } = await query('SELECT key, value, updated_at FROM system_settings ORDER BY key ASC');
    const settings = {};
    for (const row of rows) settings[row.key] = row.value;
    return res.json({ settings });
  } catch (err) {
    return next(err);
  }
});

router.get('/system-status', async (_req, res, next) => {
  try {
    const pingStart = Date.now();
    await query('SELECT 1');
    const dbLatencyMs = Date.now() - pingStart;

    const [maintenanceRes, backupsRes, auditRes] = await Promise.all([
      query(`SELECT value FROM system_settings WHERE key = 'maintenance'`).catch(() => ({ rows: [] })),
      query(
        `SELECT b.*, u.username AS created_by_username
         FROM system_backups b
         LEFT JOIN users u ON u.id = b.created_by
         ORDER BY b.created_at DESC
         LIMIT 10`
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT l.id, l.action, l.target_type, l.target_id, l.ip_address, l.created_at,
                u.username AS admin_username
         FROM admin_audit_logs l
         LEFT JOIN users u ON u.id = l.admin_id
         ORDER BY l.created_at DESC
         LIMIT 20`
      ).catch(() => ({ rows: [] }))
    ]);

    const mem = process.memoryUsage();
    return res.json({
      status: {
        apiStatus: 'healthy',
        dbStatus: 'connected',
        dbLatencyMs,
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
        memory: {
          rssMB: Math.round(mem.rss / (1024 * 1024)),
          heapUsedMB: Math.round(mem.heapUsed / (1024 * 1024)),
          heapTotalMB: Math.round(mem.heapTotal / (1024 * 1024))
        },
        maintenanceMode: Boolean(maintenanceRes.rows[0]?.value?.enabled),
        backups: backupsRes.rows,
        recentAuditLogs: auditRes.rows,
        timestamp: new Date().toISOString()
      }
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/backup/create', requireAdminRole(), async (req, res, next) => {
  try {
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `rohiapp-backup-${timestamp}.json`;
    const filePath = path.join(backupsDir, filename);

    const [devotions, announcements, mediaPlatforms, podcastEpisodes, socialLinks, settings] = await Promise.all([
      query('SELECT * FROM devotions ORDER BY id ASC'),
      query('SELECT * FROM announcements ORDER BY id ASC').catch(() => ({ rows: [] })),
      query('SELECT * FROM media_platforms ORDER BY id ASC').catch(() => ({ rows: [] })),
      query('SELECT * FROM podcast_episodes ORDER BY id ASC').catch(() => ({ rows: [] })),
      query('SELECT * FROM social_links ORDER BY id ASC').catch(() => ({ rows: [] })),
      query('SELECT * FROM system_settings ORDER BY key ASC').catch(() => ({ rows: [] }))
    ]);

    const snapshot = {
      generatedAt: new Date().toISOString(),
      createdBy: req.user.username,
      tables: {
        devotions: devotions.rows,
        announcements: announcements.rows,
        media_platforms: mediaPlatforms.rows,
        podcast_episodes: podcastEpisodes.rows,
        social_links: socialLinks.rows,
        system_settings: settings.rows
      }
    };

    const jsonStr = JSON.stringify(snapshot, null, 2);
    fs.writeFileSync(filePath, jsonStr, 'utf8');
    const sizeBytes = Buffer.byteLength(jsonStr, 'utf8');

    const { rows } = await query(
      `INSERT INTO system_backups (filename, size_bytes, status, created_by)
       VALUES ($1, $2, 'completed', $3)
       RETURNING *`,
      [filename, sizeBytes, req.user.id]
    );

    await logAdminAction(req, 'create_backup', 'backup', rows[0].id, { filename, sizeBytes });
    return res.status(201).json({ backup: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/audit-logs', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.ip_address, l.created_at,
              u.username AS admin_username
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT 100`
    );
    return res.json({ logs: rows });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// MODERATION REPORTS
// ============================================================
router.get('/reports', requireAdminRole('content_manager', 'analytics_viewer'), async (_req, res, next) => {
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

router.put(
  '/reports/:id',
  requireAdminRole('content_manager'),
  [body('status').isIn(['pending', 'reviewed', 'dismissed', 'removed'])],
  handleValidation,
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `UPDATE content_reports SET status = $1 WHERE id = $2 RETURNING *`,
        [req.body.status, req.params.id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Report not found' });
      await logAdminAction(req, 'update_report', 'content_report', rows[0].id, { status: req.body.status });
      return res.json({ report: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
