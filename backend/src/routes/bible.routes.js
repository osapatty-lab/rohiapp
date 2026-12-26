const express = require('express');

const router = express.Router();

const TRANSLATIONS = [
  { code: 'kjv', label: 'KJV', name: 'King James Version', source: 'bolls', apiCode: 'KJV' },
  { code: 'niv', label: 'NIV', name: 'New International Version', source: 'bolls', apiCode: 'BSB', copyrighted: true },
  { code: 'nkjv', label: 'NKJV', name: 'New King James Version', source: 'bolls', apiCode: 'NKJV' },
  { code: 'esv', label: 'ESV', name: 'English Standard Version', source: 'bolls', apiCode: 'ESV' },
  { code: 'nlt', label: 'NLT', name: 'New Living Translation', source: 'bolls', apiCode: 'NLT' },
  { code: 'amp', label: 'AMP', name: 'Amplified Bible', source: 'bolls', apiCode: 'AMP' },
  { code: 'nasb', label: 'NASB', name: 'New American Standard Bible', source: 'bolls', apiCode: 'NASB' },
  { code: 'msg', label: 'MSG', name: 'The Message', source: 'bolls', apiCode: 'MSG' },
  { code: 'bsb', label: 'BSB', name: 'Berean Standard Bible', source: 'bolls', apiCode: 'BSB' },
  { code: 'web', label: 'WEB', name: 'World English Bible', source: 'bolls', apiCode: 'WEB' },
  { code: 'asv', label: 'ASV', name: 'American Standard Version', source: 'bible-api', apiCode: 'asv' },
  { code: 'bbe', label: 'BBE', name: 'Bible in Basic English', source: 'bible-api', apiCode: 'bbe' }
];

const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
  'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah',
  'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians',
  '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians',
  '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James',
  '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];

const BOOK_NUM_MAP = new Map();
BOOKS.forEach((name, idx) => {
  BOOK_NUM_MAP.set(name.toLowerCase(), { num: idx + 1, name });
});
BOOK_NUM_MAP.set('psalm', { num: 19, name: 'Psalms' });
BOOK_NUM_MAP.set('song of songs', { num: 22, name: 'Song of Solomon' });

const CACHE_MAX = 250;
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

function cleanVerseText(raw) {
  return String(raw || '')
    .replace(/<S>.*?<\/S>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVerseFilter(versesParam) {
  const raw = String(versesParam || '').trim();
  if (!raw) return null;
  const set = new Set();
  for (const part of raw.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (m) {
      const start = parseInt(m[1], 10);
      const end = m[2] ? parseInt(m[2], 10) : start;
      for (let v = start; v <= Math.min(end, start + 200); v++) set.add(v);
    }
  }
  return set.size ? set : null;
}

async function fetchFromBolls(apiCode, bookInfo, chapter) {
  const url = `https://bolls.life/get-text/${encodeURIComponent(apiCode)}/${bookInfo.num}/${chapter}/`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const arr = await res.json();
  if (!Array.isArray(arr) || arr.length === 0) return null;

  const verses = arr.map((v) => ({
    book_name: bookInfo.name,
    chapter,
    verse: Number(v.verse),
    text: cleanVerseText(v.text)
  }));

  // Guard against prohibited placeholder messages
  if (verses[0]?.text && /prohibited me from using/i.test(verses[0].text)) {
    return null;
  }

  return {
    reference: `${bookInfo.name} ${chapter}`,
    text: verses.map((v) => `${v.verse} ${v.text}`).join(' '),
    verses
  };
}

async function fetchFromBibleApi(apiCode, ref) {
  const url = `https://bible-api.com/${encodeURIComponent(ref)}?translation=${encodeURIComponent(apiCode)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const data = await res.json();
  const verses = Array.isArray(data.verses)
    ? data.verses.map((v) => ({
        book_name: v.book_name,
        chapter: v.chapter,
        verse: v.verse,
        text: cleanVerseText(v.text)
      }))
    : [];
  if (!verses.length) return null;
  return {
    reference: data.reference || ref,
    text: cleanVerseText(data.text),
    verses
  };
}

// GET /api/bible/translations
router.get('/translations', (_req, res) => {
  return res.json({
    translations: TRANSLATIONS.map(({ code, label, name, copyrighted }) => ({
      code,
      label,
      name,
      copyrighted: Boolean(copyrighted)
    }))
  });
});

// GET /api/bible/passage?book=John&chapter=3&verses=&translation=kjv
router.get('/passage', async (req, res, next) => {
  try {
    const rawBook = String(req.query.book || 'John').trim().slice(0, 40);
    const chapter = Math.max(1, parseInt(req.query.chapter, 10) || 1);
    const versesParam = String(req.query.verses || '').trim().slice(0, 30);
    const rawCode = String(req.query.translation || 'kjv').trim().toLowerCase();

    const meta = TRANSLATIONS.find((t) => t.code === rawCode) || TRANSLATIONS[0];
    const bookInfo = BOOK_NUM_MAP.get(rawBook.toLowerCase()) || { num: 43, name: rawBook };
    const ref = versesParam ? `${bookInfo.name} ${chapter}:${versesParam}` : `${bookInfo.name} ${chapter}`;

    const cacheKey = `${meta.code}:${bookInfo.name.toLowerCase()}:${chapter}`;
    let payload = getCached(cacheKey);

    if (!payload) {
      if (meta.source === 'bolls') {
        payload = await fetchFromBolls(meta.apiCode, bookInfo, chapter).catch(() => null);
      }
      if (!payload) {
        const fallbackCode = meta.source === 'bible-api' ? meta.apiCode : 'web';
        payload = await fetchFromBibleApi(fallbackCode, `${bookInfo.name} ${chapter}`).catch(() => null);
      }
      if (!payload) {
        return res.status(404).json({
          error: `Could not load ${ref}. Please check the book and chapter number.`
        });
      }
      setCached(cacheKey, payload);
    }

    const filterSet = parseVerseFilter(versesParam);
    const finalVerses = filterSet
      ? payload.verses.filter((v) => filterSet.has(Number(v.verse)))
      : payload.verses;

    const isNiv = meta.code === 'niv';
    const fullRef = versesParam ? ref : payload.reference;
    const externalUrl = isNiv
      ? `https://www.biblegateway.com/passage/?search=${encodeURIComponent(fullRef)}&version=NIV`
      : null;

    return res.json({
      reference: fullRef,
      translation: meta.label,
      translationName: meta.name,
      previewTranslation: isNiv ? 'BSB (NIV preview)' : meta.label,
      text: filterSet ? finalVerses.map((v) => v.text).join(' ') : payload.text,
      verses: finalVerses,
      copyrighted: Boolean(meta.copyrighted),
      externalUrl,
      notice: isNiv
        ? 'NIV is copyrighted by Biblica. Showing modern Berean Standard Bible (BSB) below — tap the button to read the exact NIV text on BibleGateway.'
        : null
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
