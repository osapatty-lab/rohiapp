const { query } = require('../config/db');

const CACHE_TTL_MS = 30 * 60 * 1000;
let feedCache = {
  at: 0,
  data: { autoPodcasts: [], autoVideos: [] }
};

function clearMediaFeedCache() {
  feedCache = { at: 0, data: { autoPodcasts: [], autoVideos: [] } };
}

function decodeXml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

function matchTag(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = xml.match(re);
  return m ? decodeXml(m[1]) : '';
}

function formatDurationString(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d+:\d{2}(:\d{2})?$/.test(s)) return s;
  const total = parseInt(s, 10);
  if (!Number.isFinite(total) || total <= 0) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${m}:${String(sec).padStart(2, '0')}`;
}

async function resolveYouTubeChannelId(platformUrl) {
  const url = String(platformUrl || '').trim();
  const directMatch = url.match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/) || url.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/);
  if (directMatch) return directMatch[1];

  if (!/^https?:\/\//i.test(url)) return null;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) return null;
  const html = await res.text();
  const extMatch =
    html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
    html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/);
  return extMatch ? extMatch[1] : null;
}

async function fetchYouTubeVideos(platformUrl, maxItems = 12) {
  const channelId = await resolveYouTubeChannelId(platformUrl);
  if (!channelId) return [];

  const rssRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
    signal: AbortSignal.timeout(8000)
  });
  if (!rssRes.ok) return [];
  const xml = await rssRes.text();

  const channelTitle = matchTag(xml, 'title') || 'YouTube';
  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];

  const videos = [];
  for (const entry of entryMatches.slice(0, maxItems)) {
    const videoId = matchTag(entry, 'yt:videoId');
    if (!videoId) continue;
    const title = matchTag(entry, 'title') || 'Worship Video';
    const publishedAt = matchTag(entry, 'published') || null;
    videos.push({
      id: `yt-${videoId}`,
      title,
      channelTitle,
      videoId,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt,
      source: 'youtube'
    });
  }
  return videos;
}

async function resolvePodcastRssUrl(platformUrl, metadata = {}) {
  const metaRss = metadata?.rss_url || metadata?.feed_url;
  if (metaRss && /^https?:\/\//i.test(metaRss)) {
    return { rssUrl: metaRss, artwork: metadata?.cover_art || '' };
  }

  const url = String(platformUrl || '').trim();
  if (/(\/rss|\.xml)(\?|$)/i.test(url) && /^https?:\/\//i.test(url)) {
    return { rssUrl: url, artwork: metadata?.cover_art || '' };
  }

  // Resolve Spotify for Podcasters / Anchor show URL via Apple Podcasts Search API
  const showMatch = url.match(/\/show\/([^/?#]+)/i);
  const slug = showMatch ? showMatch[1].replace(/[-_]+/g, ' ').trim() : '';
  const term = slug || metadata?.title || '';
  if (!term) return { rssUrl: null, artwork: '' };

  const searchRes = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=podcast&limit=5`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!searchRes.ok) return { rssUrl: null, artwork: '' };
  const json = await searchRes.json();
  const first = (json.results || []).find((r) => r.feedUrl);
  if (!first) return { rssUrl: null, artwork: '' };
  return {
    rssUrl: first.feedUrl,
    artwork: first.artworkUrl600 || first.artworkUrl100 || ''
  };
}

async function fetchPodcastEpisodes(platformUrl, metadata = {}, maxItems = 12) {
  const { rssUrl, artwork: fallbackArtwork } = await resolvePodcastRssUrl(platformUrl, metadata);
  if (!rssUrl) return [];

  const rssRes = await fetch(rssUrl, { signal: AbortSignal.timeout(8000) });
  if (!rssRes.ok) return [];
  const xml = await rssRes.text();

  const channelArtworkMatch = xml.match(/<itunes:image[^>]+href="([^"]+)"/i);
  const showArtwork = channelArtworkMatch ? decodeXml(channelArtworkMatch[1]) : fallbackArtwork;
  const showTitle = matchTag(xml, 'title') || metadata?.title || 'Audio Sermon';

  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const episodes = [];

  for (let i = 0; i < items.length && episodes.length < maxItems; i++) {
    const item = items[i];
    const encMatch = item.match(/<enclosure[^>]+url="([^"]+)"/i);
    if (!encMatch) continue;
    const audioUrl = decodeXml(encMatch[1]);
    const epImgMatch = item.match(/<itunes:image[^>]+href="([^"]+)"/i);
    const artworkUrl = (epImgMatch ? decodeXml(epImgMatch[1]) : '') || showArtwork || '';
    const title = matchTag(item, 'title') || `Episode ${i + 1}`;
    const rawDesc = matchTag(item, 'description') || matchTag(item, 'itunes:summary');
    const description = rawDesc.slice(0, 220);
    const duration = formatDurationString(matchTag(item, 'itunes:duration'));
    const pubDate = matchTag(item, 'pubDate') || null;
    const guid = matchTag(item, 'guid') || `${title}-${i}`;

    episodes.push({
      id: `pod-${Buffer.from(guid).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`,
      title,
      description,
      audioUrl,
      artworkUrl,
      duration,
      publishedAt: pubDate,
      showTitle,
      source: 'podcast'
    });
  }

  return episodes;
}

async function getAutoFetchedMedia(forceRefresh = false) {
  if (!forceRefresh && Date.now() - feedCache.at < CACHE_TTL_MS && (feedCache.data.autoPodcasts.length || feedCache.data.autoVideos.length)) {
    return feedCache.data;
  }

  try {
    const { rows } = await query(
      `SELECT id, platform_name, platform_url, metadata
       FROM media_platforms
       WHERE is_active = TRUE AND platform_name IN ('youtube', 'podcast')
       ORDER BY id ASC`
    );

    const ytPlatforms = rows.filter((r) => r.platform_name === 'youtube');
    const podPlatforms = rows.filter((r) => r.platform_name === 'podcast');

    const [ytResults, podResults] = await Promise.all([
      Promise.all(ytPlatforms.map((p) => fetchYouTubeVideos(p.platform_url).catch(() => []))),
      Promise.all(podPlatforms.map((p) => fetchPodcastEpisodes(p.platform_url, p.metadata || {}).catch(() => [])))
    ]);

    const autoVideos = ytResults.flat().slice(0, 12);
    const autoPodcasts = podResults.flat().slice(0, 12);

    feedCache = {
      at: Date.now(),
      data: { autoPodcasts, autoVideos }
    };
    return feedCache.data;
  } catch (err) {
    console.error('[MediaFeedService] fetch error:', err.message);
    return feedCache.data;
  }
}

module.exports = {
  getAutoFetchedMedia,
  clearMediaFeedCache
};
