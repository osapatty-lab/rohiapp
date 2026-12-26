const express = require('express');
const { query } = require('../config/db');
const { optionalAuth } = require('../middleware/auth');
const { getAutoFetchedMedia } = require('../services/mediaFeedService');

const router = express.Router();

// GET /api/public/announcements
router.get('/announcements', optionalAuth, async (req, res, next) => {
  try {
    const visibilityClause = req.user ? '' : `AND visibility IN ('all', 'public')`;
    const { rows } = await query(
      `SELECT id, title, content, image_url, link_url, priority_level, visibility,
              published_at, expires_at, created_at
       FROM announcements
       WHERE is_active = TRUE
         ${visibilityClause}
         AND (published_at IS NULL OR published_at <= NOW())
         AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY priority_level DESC, COALESCE(published_at, created_at) DESC
       LIMIT 20`
    );
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json({ announcements: rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/media
router.get('/media', async (_req, res, next) => {
  try {
    const [platformsRes, episodesRes, autoMedia] = await Promise.all([
      query(
        `SELECT id, platform_name, platform_url, embed_code, metadata
         FROM media_platforms
         WHERE is_active = TRUE
         ORDER BY platform_name ASC, id ASC`
      ),
      query(
        `SELECT id, title, description, audio_file_url, cover_image_url, category_tags,
                duration, publish_date
         FROM podcast_episodes
         WHERE is_published = TRUE
           AND (publish_date IS NULL OR publish_date <= NOW())
         ORDER BY COALESCE(publish_date, created_at) DESC
         LIMIT 30`
      ),
      getAutoFetchedMedia(false).catch(() => ({ autoPodcasts: [], autoVideos: [] }))
    ]);
    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return res.json({
      platforms: platformsRes.rows,
      episodes: episodesRes.rows,
      autoPodcasts: autoMedia.autoPodcasts || [],
      autoVideos: autoMedia.autoVideos || []
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/social-links
router.get('/social-links', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, platform_name, url, icon_class, display_order
       FROM social_links
       WHERE is_active = TRUE
       ORDER BY display_order ASC, id ASC`
    );
    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    return res.json({ links: rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/branding
router.get('/branding', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT key, value FROM system_settings WHERE key IN ('branding', 'maintenance', 'currency')`
    );
    const settings = {};
    for (const row of rows) settings[row.key] = row.value;
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json({
      branding: settings.branding || {
        app_name: 'RohiApp',
        logo_url: '/rohi-logo.png',
        primary_color: '#009833',
        secondary_color: '#006B24',
        accent_color: '#D99B26'
      },
      maintenance: settings.maintenance || { enabled: false, message: '' },
      currency: settings.currency || {
        code: 'GHS',
        symbol: '₵',
        locale: 'en-GH',
        label: 'Ghanaian Cedi'
      }
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/auth-config
router.get('/auth-config', async (_req, res, next) => {
  try {
    const env = require('../config/env');
    let googleClientId = String(env.googleClientId || '').trim();
    if (googleClientId.includes('your_')) googleClientId = '';
    if (!googleClientId) {
      const { rows } = await query(`SELECT value FROM system_settings WHERE key = 'oauth'`);
      const dbId = String(rows[0]?.value?.google_client_id || '').trim();
      if (dbId) googleClientId = dbId;
    }
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json({ googleClientId });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/church-info
router.get('/church-info', async (_req, res, next) => {
  try {
    const [infoRes, linksRes] = await Promise.all([
      query(`SELECT value FROM system_settings WHERE key = 'church_info'`),
      query(
        `SELECT id, platform_name, url, icon_class, display_order
         FROM social_links
         WHERE is_active = TRUE
         ORDER BY display_order ASC, id ASC`
      )
    ]);

    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    return res.json({
      church: infoRes.rows[0]?.value || {
        name: 'Rohi Fellowship Church',
        tagline: 'Raising a Spirit-led generation rooted in Scripture',
        about: 'We are a vibrant, welcoming community passionate about daily devotion, authentic worship, and serving our city with the love of Christ.',
        address: '14 Independence Avenue, Osu, Accra, Ghana',
        latitude: 5.56,
        longitude: -0.1816,
        map_query: 'Osu, Accra, Ghana',
        phone: '+233 30 200 1234',
        whatsapp: '+233502001234',
        email: 'hello@rohiapp.church',
        service_times: 'Sundays 8:00 AM & 10:30 AM • Wednesdays 6:30 PM (Bible Study)',
        website: 'https://rohiapp.pages.dev'
      },
      socialLinks: linksRes.rows
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
