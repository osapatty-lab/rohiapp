const express = require('express');

const router = express.Router();

const TRANSLATIONS = [
  { code: 'kjv', label: 'KJV', name: 'King James Version', copyrighted: false },
  { code: 'web', label: 'WEB', name: 'World English Bible (Modern)', copyrighted: false },
  { code: 'asv', label: 'ASV', name: 'American Standard Version', copyrighted: false },
  { code: 'bbe', label: 'BBE', name: 'Bible in Basic English', copyrighted: false },
  { code: 'darby', label: 'DARBY', name: 'Darby Translation', copyrighted: false },
  { code: 'ylt', label: 'YLT', name: "Young's Literal Translation", copyrighted: false },
  { code: 'niv', label: 'NIV', name: 'New International Version', copyrighted: true, gatewayCode: 'NIV' },
  { code: 'nkjv', label: 'NKJV', name: 'New King James Version', copyrighted: true, gatewayCode: 'NKJV' },
  { code: 'esv', label: 'ESV', name: 'English Standard Version', copyrighted: true, gatewayCode: 'ESV' },
  { code: 'nlt', label: 'NLT', name: 'New Living Translation', copyrighted: true, gatewayCode: 'NLT' }
];

const CACHE_MAX = 200;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const passageCache = new Map();

function getCached(key) {
  const entry = passageCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    passageCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  if (passageCache.size >= CACHE_MAX) {
    const oldestKey = passageCache.keys().next().value;
    passageCache.delete(oldestKey);
  }
  passageCache.set(key, { at: Date.now(), data });
}

// GET /api/bible/translations
router.get('/translations', (_req, res) => {
  return res.json({ translations: TRANSLATIONS });
});

// GET /api/bible/passage?book=John&chapter=3&verses=&translation=kjv
router.get('/passage', async (req, res, next) => {
  try {
    const book = String(req.query.book || 'John').trim().slice(0, 40);
    const chapter = Math.max(1, parseInt(req.query.chapter, 10) || 1);
    const verses = String(req.query.verses || '').trim().slice(0, 20);
    const rawCode = String(req.query.translation || 'kjv').trim().toLowerCase();

    const meta = TRANSLATIONS.find((t) => t.code === rawCode) || TRANSLATIONS[0];
    const ref = verses ? `${book} ${chapter}:${verses}` : `${book} ${chapter}`;
    const apiTranslation = meta.copyrighted ? 'web' : meta.code;
    const externalUrl = meta.copyrighted
      ? `https://www.biblegateway.com/passage/?search=${encodeURIComponent(ref)}&version=${meta.gatewayCode}`
      : null;

    const cacheKey = `${apiTranslation}:${ref.toLowerCase()}`;
    let payload = getCached(cacheKey);

    if (!payload) {
      const apiRes = await fetch(
        `https://bible-api.com/${encodeURIComponent(ref)}?translation=${encodeURIComponent(apiTranslation)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!apiRes.ok) {
        return res.status(404).json({
          error: `Could not find passage "${ref}". Check the book and chapter number.`
        });
      }
      const data = await apiRes.json();
      payload = {
        reference: data.reference || ref,
        text: data.text || '',
        verses: Array.isArray(data.verses)
          ? data.verses.map((v) => ({
              book_name: v.book_name,
              chapter: v.chapter,
              verse: v.verse,
              text: String(v.text || '').trim()
            }))
          : []
      };
      setCached(cacheKey, payload);
    }

    return res.json({
      reference: payload.reference,
      translation: meta.code.toUpperCase(),
      translationName: meta.name,
      previewTranslation: meta.copyrighted ? 'WEB' : meta.code.toUpperCase(),
      text: payload.text,
      verses: payload.verses,
      copyrighted: meta.copyrighted,
      externalUrl,
      notice: meta.copyrighted
        ? `${meta.label} is a copyrighted translation. Showing the free World English Bible (WEB) in-app preview — tap "Read on BibleGateway" to view the full ${meta.label} text.`
        : null
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
