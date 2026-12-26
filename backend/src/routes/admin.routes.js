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
const { uploadLimiter } = require('../middleware/rateLimiter');
const { logAdminAction } = require('../services/auditService');
const { sendPasswordResetEmail, sendTestEmail } = require('../services/emailService');
const { uploadFileToStorage, isSupabaseStorageConfigured } = require('../services/storageService');
const { clearMediaFeedCache, getAutoFetchedMedia } = require('../services/mediaFeedService');
const env = require('../config/env');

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
  uploadLimiter,
  requireAdminRole('content_manager', 'social_media_manager'),
  uploadMedia.single('file'),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided' });
    }
    const uploaded = await uploadFileToStorage(req.file, 'media', req);
    await logAdminAction(req, 'upload_media', 'media', req.file.filename, {
      mimetype: req.file.mimetype,
      size: req.file.size,
      storage: uploaded.storage
    });
    return res.status(201).json({
      url: uploaded.url,
      fullUrl: uploaded.fullUrl,
      storage: uploaded.storage,
      warning: uploaded.warning,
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
    const metricsRes = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*) FILTER (WHERE last_completed_date >= CURRENT_DATE - INTERVAL '1 day')::int FROM users) AS dau_estimate,
        (SELECT COUNT(*) FILTER (WHERE is_banned = TRUE)::int FROM users) AS banned_users,
        (SELECT COUNT(*)::int FROM devotions) AS total_devotions,
        (SELECT COUNT(*) FILTER (WHERE is_published = TRUE)::int FROM devotions) AS published_devotions,
        (SELECT COUNT(*) FILTER (WHERE is_published = FALSE)::int FROM devotions) AS draft_devotions,
        (SELECT COALESCE(SUM(share_count), 0)::int FROM devotions) AS total_shares,
        (SELECT COUNT(*) FILTER (WHERE is_completed = TRUE)::int FROM user_devotion) AS total_completions,
        (SELECT COUNT(*) FILTER (WHERE is_saved = TRUE)::int FROM user_devotion) AS total_bookmarks,
        (SELECT COUNT(*) FILTER (WHERE status = 'pending')::int FROM content_reports) AS pending_reports,
        (SELECT COUNT(*)::int FROM prayer_groups) AS total_groups,
        (SELECT COUNT(*)::int FROM comments) AS total_comments,
        (SELECT COUNT(*)::int FROM prayer_requests) AS total_prayers,
        (SELECT COUNT(*)::int FROM announcements) AS total_announcements,
        (SELECT COUNT(*) FILTER (WHERE is_active = TRUE)::int FROM announcements) AS active_announcements,
        (SELECT COUNT(*)::int FROM media_platforms) AS total_platforms,
        (SELECT COUNT(*) FILTER (WHERE is_active = TRUE)::int FROM media_platforms) AS active_platforms,
        (SELECT COUNT(*)::int FROM podcast_episodes) AS total_episodes,
        (SELECT COUNT(*) FILTER (WHERE is_published = TRUE)::int FROM podcast_episodes) AS published_episodes
    `);

    const recentActivityRes = await query(`
      SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.created_at,
             u.username AS admin_username
      FROM admin_audit_logs l
      LEFT JOIN users u ON u.id = l.admin_id
      ORDER BY l.created_at DESC
      LIMIT 12
    `).catch(() => ({ rows: [] }));

    const currencyRes = await query(
      `SELECT value FROM system_settings WHERE key = 'currency'`
    ).catch(() => ({ rows: [] }));

    const givingRes = await query(
      `SELECT
         COALESCE(SUM(amount), 0)::numeric(12,2) AS total_amount,
         COALESCE(SUM(amount) FILTER (WHERE paid_at >= date_trunc('month', NOW())), 0)::numeric(12,2) AS monthly_amount
       FROM donations
       WHERE status = 'success'`
    ).catch(() => ({ rows: [{ total_amount: 0, monthly_amount: 0 }] }));

    const m = metricsRes.rows[0] || {};
    const currency = currencyRes.rows[0]?.value || {
      code: 'GHS',
      symbol: '₵',
      locale: 'en-GH',
      label: 'Ghanaian Cedi'
    };
    const totalAmount = Number(givingRes.rows[0]?.total_amount || 0);
    const monthlyAmount = Number(givingRes.rows[0]?.monthly_amount || 0);
    const formattedTotal = `${currency.symbol || '₵'}${totalAmount.toFixed(2)}`;

    const totalUsers = m.total_users || 1;
    const totalCompletions = m.total_completions || 0;
    const publishedDevotions = m.published_devotions || 1;

    return res.json({
      analytics: {
        totalUsers: m.total_users || 0,
        dau: m.dau_estimate || 0,
        bannedUsers: m.banned_users || 0,
        totalDevotions: m.total_devotions || 0,
        publishedDevotions: m.published_devotions || 0,
        draftDevotions: m.draft_devotions || 0,
        totalCompletions,
        completionRate: Math.min(
          100,
          Math.round((totalCompletions / (totalUsers * publishedDevotions)) * 100)
        ),
        totalBookmarks: m.total_bookmarks || 0,
        totalShares: m.total_shares || 0,
        totalComments: m.total_comments || 0,
        totalPrayers: m.total_prayers || 0,
        totalGroups: m.total_groups || 0,
        pendingReports: m.pending_reports || 0,
        totalAnnouncements: m.total_announcements || 0,
        activeAnnouncements: m.active_announcements || 0,
        totalPlatforms: m.total_platforms || 0,
        activePlatforms: m.active_platforms || 0,
        totalEpisodes: m.total_episodes || 0,
        publishedEpisodes: m.published_episodes || 0,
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

function normalizeExternalUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return s;
  if (s.startsWith('/') || /^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  return `https://${s}`;
}

async function syncSocialLinkForPlatform(platformName, url, isActive) {
  if (!['youtube', 'facebook', 'instagram', 'twitter'].includes(platformName)) return;
  const existing = await query('SELECT id FROM social_links WHERE platform_name = $1 LIMIT 1', [platformName]);
  if (existing.rows[0]) {
    await query('UPDATE social_links SET url = $1, is_active = $2 WHERE id = $3', [
      url,
      Boolean(isActive),
      existing.rows[0].id
    ]);
  }
}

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
      const { platform_name, embed_code = '', metadata = {}, is_active = true } = req.body;
      const platform_url = normalizeExternalUrl(req.body.platform_url);
      const { rows } = await query(
        `INSERT INTO media_platforms (platform_name, platform_url, embed_code, metadata, is_active)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING *`,
        [platform_name, platform_url, embed_code, JSON.stringify(metadata), Boolean(is_active)]
      );
      await syncSocialLinkForPlatform(platform_name, platform_url, is_active).catch(() => {});
      clearMediaFeedCache();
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
    const nextName = req.body.platform_name ?? cur.platform_name;
    const nextUrl = normalizeExternalUrl(req.body.platform_url ?? cur.platform_url);
    const nextActive = req.body.is_active !== undefined ? Boolean(req.body.is_active) : cur.is_active;
    const { rows } = await query(
      `UPDATE media_platforms
       SET platform_name = $1, platform_url = $2, embed_code = $3, metadata = $4, is_active = $5
       WHERE id = $6
       RETURNING *`,
      [
        nextName,
        nextUrl,
        req.body.embed_code !== undefined ? req.body.embed_code : cur.embed_code,
        JSON.stringify(req.body.metadata !== undefined ? req.body.metadata : cur.metadata),
        nextActive,
        req.params.id
      ]
    );
    await syncSocialLinkForPlatform(nextName, nextUrl, nextActive).catch(() => {});
    clearMediaFeedCache();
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
    clearMediaFeedCache();
    await logAdminAction(req, 'delete_media_platform', 'media_platform', rows[0].id, { platform_name: rows[0].platform_name });
    return res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    return next(err);
  }
});

router.post('/media-platforms/sync', requireAdminRole('social_media_manager'), async (req, res, next) => {
  try {
    clearMediaFeedCache();
    const data = await getAutoFetchedMedia(true);
    await logAdminAction(req, 'sync_media_feeds', 'media_platform', 'all', {
      podcasts: data.autoPodcasts.length,
      videos: data.autoVideos.length
    });
    return res.json({
      synced: true,
      podcastCount: data.autoPodcasts.length,
      videoCount: data.autoVideos.length
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// PODCAST EPISODES & AUDIO MEDITATIONS
// ============================================================
router.get('/podcast-episodes/list', requireAdminRole('content_manager', 'social_media_manager', 'analytics_viewer'), async (_req, res, next) => {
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
  requireAdminRole('content_manager', 'social_media_manager'),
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

router.put('/podcast-episodes/update/:id', requireAdminRole('content_manager', 'social_media_manager'), async (req, res, next) => {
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

router.delete('/podcast-episodes/delete/:id', requireAdminRole('content_manager', 'social_media_manager'), async (req, res, next) => {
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
function sanitizeSettings(rows) {
  const settings = {};
  for (const row of rows) {
    if (row.key === 'paystack' && row.value && typeof row.value === 'object') {
      const hasPublic = Boolean(row.value.public_key);
      const hasSecret = Boolean(row.value.secret_key || env.paystackSecretKey);
      settings.paystack = {
        ...row.value,
        public_key: '',
        secret_key: '',
        has_public_key: hasPublic,
        has_secret_key: hasSecret
      };
    } else if (row.key === 'smtp') {
      const val = row.value || {};
      settings[row.key] = {
        provider: val.provider || (val.api_key ? 'brevo' : val.host ? 'smtp' : 'brevo'),
        host: val.host || '',
        port: Number(val.port) || 587,
        user: val.user || '',
        from: val.from || '',
        has_pass: Boolean(val.pass && String(val.pass).trim()),
        pass: '',
        has_api_key: Boolean(val.api_key && String(val.api_key).trim()),
        api_key: ''
      };
    } else {
      settings[row.key] = row.value;
    }
  }
  return settings;
}

router.get('/settings', async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT key, value, updated_at FROM system_settings ORDER BY key ASC');
    return res.json({ settings: sanitizeSettings(rows) });
  } catch (err) {
    return next(err);
  }
});

router.put('/settings/update', requireAdminRole(), async (req, res, next) => {
  try {
    const payload = req.body.settings || req.body;
    const allowedKeys = [
      'branding',
      'notifications',
      'maintenance',
      'backup',
      'security',
      'currency',
      'church_info',
      'paystack',
      'oauth',
      'smtp'
    ];
    const updatedKeys = [];

    for (const key of allowedKeys) {
      if (payload[key] && typeof payload[key] === 'object') {
        let valueToStore = { ...payload[key] };
        if (key === 'smtp') {
          delete valueToStore.has_pass;
          delete valueToStore.has_api_key;
          const existingRes = await query(`SELECT value FROM system_settings WHERE key = 'smtp'`);
          const existingSmtp = existingRes.rows[0]?.value || {};
          valueToStore.provider = ['brevo', 'resend', 'smtp'].includes(valueToStore.provider)
            ? valueToStore.provider
            : existingSmtp.provider || 'brevo';
          valueToStore.host = String(valueToStore.host || '').trim();
          valueToStore.port = Number(valueToStore.port) || 587;
          valueToStore.user = String(valueToStore.user || '').trim();
          valueToStore.from = String(valueToStore.from || '').trim();
          if (!valueToStore.pass || !String(valueToStore.pass).trim()) {
            valueToStore.pass = existingSmtp.pass || '';
          } else {
            valueToStore.pass = String(valueToStore.pass).replace(/\s+/g, '');
          }
          if (!valueToStore.api_key || !String(valueToStore.api_key).trim()) {
            valueToStore.api_key = existingSmtp.api_key || '';
          } else {
            valueToStore.api_key = String(valueToStore.api_key).trim();
          }
        }
        if (key === 'oauth') {
          valueToStore.google_client_id = String(valueToStore.google_client_id || '').trim();
        }
        if (key === 'paystack') {
          delete valueToStore.has_public_key;
          delete valueToStore.has_secret_key;
          delete valueToStore.secret_key_masked;
          const existingRes = await query(`SELECT value FROM system_settings WHERE key = 'paystack'`);
          const existingPaystack = existingRes.rows[0]?.value || {};
          // Preserve existing stored keys if left blank
          if (!valueToStore.public_key || !String(valueToStore.public_key).trim()) {
            valueToStore.public_key = existingPaystack.public_key || '';
          } else {
            valueToStore.public_key = String(valueToStore.public_key).trim();
          }
          if (!valueToStore.secret_key || !String(valueToStore.secret_key).trim()) {
            valueToStore.secret_key = existingPaystack.secret_key || '';
          } else {
            valueToStore.secret_key = String(valueToStore.secret_key).trim();
          }
          if (typeof valueToStore.categories === 'string') {
            valueToStore.categories = valueToStore.categories.split(',').map((c) => c.trim()).filter(Boolean);
          }
          if (typeof valueToStore.preset_amounts === 'string') {
            valueToStore.preset_amounts = valueToStore.preset_amounts
              .split(',')
              .map((n) => Number(n.trim()))
              .filter((n) => n > 0);
          }
        }
        await query(
          `INSERT INTO system_settings (key, value, updated_by, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (key)
           DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
          [key, JSON.stringify(valueToStore), req.user.id]
        );
        updatedKeys.push(key);
      }
    }

    clearMaintenanceCache();
    await logAdminAction(req, 'update_settings', 'system_settings', updatedKeys.join(','), { keys: updatedKeys });
    const { rows } = await query('SELECT key, value, updated_at FROM system_settings ORDER BY key ASC');
    return res.json({ settings: sanitizeSettings(rows) });
  } catch (err) {
    return next(err);
  }
});

router.post('/settings/test-email', requireAdminRole(), async (req, res, next) => {
  try {
    const toEmail = String(req.body?.email || req.user.email || '').trim().toLowerCase();
    if (!toEmail || !toEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid recipient email is required.' });
    }
    const result = await sendTestEmail(toEmail);
    if (!result.sent) {
      return res.status(400).json({ error: result.error || 'Could not send test email.' });
    }
    return res.json({ sent: true, message: `Test email sent to ${toEmail} signed by ${result.churchName}.` });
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
        storageProvider: isSupabaseStorageConfigured() ? 'supabase' : 'local',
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

// ============================================================
// CHURCH CALENDAR EVENTS (Admin CRUD)
// ============================================================
router.get('/events/list', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT e.*,
              (SELECT COUNT(*)::int FROM church_event_reminders r WHERE r.event_id = e.id) AS reminder_count
       FROM church_events e
       ORDER BY e.event_date DESC, e.start_time ASC`
    );
    return res.json({ events: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/events/create',
  requireAdminRole('content_manager'),
  [
    body('title').trim().isLength({ min: 2, max: 200 }),
    body('event_date').notEmpty()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        title,
        description = '',
        category = 'service',
        location = '',
        event_date,
        start_time = '09:00',
        end_time = '',
        is_featured = false,
        is_published = true
      } = req.body;
      const { rows } = await query(
        `INSERT INTO church_events (title, description, category, location, event_date, start_time, end_time, is_featured, is_published, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          title.trim(),
          String(description).trim(),
          category,
          String(location).trim().slice(0, 200),
          event_date,
          String(start_time || '09:00').slice(0, 20),
          String(end_time || '').slice(0, 20),
          Boolean(is_featured),
          Boolean(is_published),
          req.user.id
        ]
      );
      await logAdminAction(req, 'create_event', 'church_event', rows[0].id, { title: rows[0].title });
      return res.status(201).json({ event: rows[0] });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/events/update/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const existingRes = await query('SELECT * FROM church_events WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) return res.status(404).json({ error: 'Event not found' });

    const { rows } = await query(
      `UPDATE church_events
       SET title = $1, description = $2, category = $3, location = $4,
           event_date = $5, start_time = $6, end_time = $7,
           is_featured = $8, is_published = $9, updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        req.body.title !== undefined ? String(req.body.title).trim() : existing.title,
        req.body.description !== undefined ? String(req.body.description).trim() : existing.description,
        req.body.category ?? existing.category,
        req.body.location !== undefined ? String(req.body.location).trim() : existing.location,
        req.body.event_date ?? existing.event_date,
        req.body.start_time !== undefined ? String(req.body.start_time) : existing.start_time,
        req.body.end_time !== undefined ? String(req.body.end_time) : existing.end_time,
        req.body.is_featured !== undefined ? Boolean(req.body.is_featured) : existing.is_featured,
        req.body.is_published !== undefined ? Boolean(req.body.is_published) : existing.is_published,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_event', 'church_event', rows[0].id, { title: rows[0].title });
    return res.json({ event: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/events/delete/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const { rowCount } = await query('DELETE FROM church_events WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Event not found' });
    await logAdminAction(req, 'delete_event', 'church_event', req.params.id, {});
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// DONATIONS / OFFERINGS (Paystack)
// ============================================================
router.get('/donations', async (_req, res, next) => {
  try {
    const [listRes, totalsRes, currencyRes] = await Promise.all([
      query(
        `SELECT id, user_id, donor_name, donor_email, amount, currency, category, note, reference, status, channel, paid_at, created_at
         FROM donations
         ORDER BY created_at DESC
         LIMIT 200`
      ),
      query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE status = 'success'), 0)::numeric(12,2) AS total_amount,
           COALESCE(SUM(amount) FILTER (WHERE status = 'success' AND paid_at >= date_trunc('month', NOW())), 0)::numeric(12,2) AS monthly_amount,
           COUNT(*) FILTER (WHERE status = 'success')::int AS successful_count
         FROM donations`
      ),
      query(`SELECT value FROM system_settings WHERE key = 'currency'`).catch(() => ({ rows: [] }))
    ]);

    const t = totalsRes.rows[0] || {};
    return res.json({
      donations: listRes.rows,
      summary: {
        totalAmount: Number(t.total_amount || 0),
        monthlyAmount: Number(t.monthly_amount || 0),
        successfulCount: Number(t.successful_count || 0),
        currency: currencyRes.rows[0]?.value || { code: 'GHS', symbol: '₵', locale: 'en-GH', label: 'Ghanaian Cedi' }
      }
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================
// COMMUNITY GROUPS (Admin CRUD)
// ============================================================
router.get('/groups/list', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT g.id, g.name, g.description, g.category, g.created_by, g.created_at,
              u.username AS creator_username,
              (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
              (SELECT COUNT(*)::int FROM group_messages msg WHERE msg.group_id = g.id) AS message_count
       FROM prayer_groups g
       LEFT JOIN users u ON u.id = g.created_by
       ORDER BY g.created_at DESC`
    );
    return res.json({ groups: rows });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/groups/create',
  requireAdminRole('content_manager'),
  [
    body('name').trim().isLength({ min: 2, max: 120 }),
    body('description').optional().isString(),
    body('category').optional().isString()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, description = '', category = 'General' } = req.body;
      const { rows } = await query(
        `INSERT INTO prayer_groups (name, description, category, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name.trim(), String(description).trim(), String(category || 'General').trim(), req.user.id]
      );
      await query(
        `INSERT INTO group_members (group_id, user_id, role)
         VALUES ($1, $2, 'admin')
         ON CONFLICT (group_id, user_id) DO NOTHING`,
        [rows[0].id, req.user.id]
      ).catch(() => {});
      await logAdminAction(req, 'create_group', 'prayer_group', rows[0].id, { name: rows[0].name });
      return res.status(201).json({ group: { ...rows[0], member_count: 1, message_count: 0 } });
    } catch (err) {
      return next(err);
    }
  }
);

router.put('/groups/update/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const existingRes = await query('SELECT * FROM prayer_groups WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) return res.status(404).json({ error: 'Community group not found' });

    const nextName = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
    if (!nextName) return res.status(400).json({ error: 'Group name is required' });

    const { rows } = await query(
      `UPDATE prayer_groups
       SET name = $1, description = $2, category = $3
       WHERE id = $4
       RETURNING *`,
      [
        nextName.slice(0, 120),
        req.body.description !== undefined ? String(req.body.description).trim() : existing.description,
        req.body.category !== undefined ? String(req.body.category).trim() : existing.category,
        req.params.id
      ]
    );
    await logAdminAction(req, 'update_group', 'prayer_group', rows[0].id, { name: rows[0].name });
    return res.json({ group: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/groups/delete/:id', requireAdminRole('content_manager'), async (req, res, next) => {
  try {
    const { rowCount } = await query('DELETE FROM prayer_groups WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Community group not found' });
    await logAdminAction(req, 'delete_group', 'prayer_group', req.params.id, {});
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
