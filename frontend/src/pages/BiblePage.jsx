import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  NotebookPen,
  Search,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { useDispatch } from 'react-redux';
import api from '../services/api';
import { addToast } from '../store/slices/uiSlice';

const BIBLE_BOOKS = [
  // Old Testament (39)
  { name: 'Genesis', ch: 50, t: 'OT' }, { name: 'Exodus', ch: 40, t: 'OT' }, { name: 'Leviticus', ch: 27, t: 'OT' },
  { name: 'Numbers', ch: 36, t: 'OT' }, { name: 'Deuteronomy', ch: 34, t: 'OT' }, { name: 'Joshua', ch: 24, t: 'OT' },
  { name: 'Judges', ch: 21, t: 'OT' }, { name: 'Ruth', ch: 4, t: 'OT' }, { name: '1 Samuel', ch: 31, t: 'OT' },
  { name: '2 Samuel', ch: 24, t: 'OT' }, { name: '1 Kings', ch: 22, t: 'OT' }, { name: '2 Kings', ch: 25, t: 'OT' },
  { name: '1 Chronicles', ch: 29, t: 'OT' }, { name: '2 Chronicles', ch: 36, t: 'OT' }, { name: 'Ezra', ch: 10, t: 'OT' },
  { name: 'Nehemiah', ch: 13, t: 'OT' }, { name: 'Esther', ch: 10, t: 'OT' }, { name: 'Job', ch: 42, t: 'OT' },
  { name: 'Psalms', ch: 150, t: 'OT' }, { name: 'Proverbs', ch: 31, t: 'OT' }, { name: 'Ecclesiastes', ch: 12, t: 'OT' },
  { name: 'Song of Solomon', ch: 8, t: 'OT' }, { name: 'Isaiah', ch: 66, t: 'OT' }, { name: 'Jeremiah', ch: 52, t: 'OT' },
  { name: 'Lamentations', ch: 5, t: 'OT' }, { name: 'Ezekiel', ch: 48, t: 'OT' }, { name: 'Daniel', ch: 12, t: 'OT' },
  { name: 'Hosea', ch: 14, t: 'OT' }, { name: 'Joel', ch: 3, t: 'OT' }, { name: 'Amos', ch: 9, t: 'OT' },
  { name: 'Obadiah', ch: 1, t: 'OT' }, { name: 'Jonah', ch: 4, t: 'OT' }, { name: 'Micah', ch: 7, t: 'OT' },
  { name: 'Nahum', ch: 3, t: 'OT' }, { name: 'Habakkuk', ch: 3, t: 'OT' }, { name: 'Zephaniah', ch: 3, t: 'OT' },
  { name: 'Haggai', ch: 2, t: 'OT' }, { name: 'Zechariah', ch: 14, t: 'OT' }, { name: 'Malachi', ch: 4, t: 'OT' },
  // New Testament (27)
  { name: 'Matthew', ch: 28, t: 'NT' }, { name: 'Mark', ch: 16, t: 'NT' }, { name: 'Luke', ch: 24, t: 'NT' },
  { name: 'John', ch: 21, t: 'NT' }, { name: 'Acts', ch: 28, t: 'NT' }, { name: 'Romans', ch: 16, t: 'NT' },
  { name: '1 Corinthians', ch: 16, t: 'NT' }, { name: '2 Corinthians', ch: 13, t: 'NT' }, { name: 'Galatians', ch: 6, t: 'NT' },
  { name: 'Ephesians', ch: 6, t: 'NT' }, { name: 'Philippians', ch: 4, t: 'NT' }, { name: 'Colossians', ch: 4, t: 'NT' },
  { name: '1 Thessalonians', ch: 5, t: 'NT' }, { name: '2 Thessalonians', ch: 3, t: 'NT' }, { name: '1 Timothy', ch: 6, t: 'NT' },
  { name: '2 Timothy', ch: 4, t: 'NT' }, { name: 'Titus', ch: 3, t: 'NT' }, { name: 'Philemon', ch: 1, t: 'NT' },
  { name: 'Hebrews', ch: 13, t: 'NT' }, { name: 'James', ch: 5, t: 'NT' }, { name: '1 Peter', ch: 5, t: 'NT' },
  { name: '2 Peter', ch: 3, t: 'NT' }, { name: '1 John', ch: 5, t: 'NT' }, { name: '2 John', ch: 1, t: 'NT' },
  { name: '3 John', ch: 1, t: 'NT' }, { name: 'Jude', ch: 1, t: 'NT' }, { name: 'Revelation', ch: 22, t: 'NT' }
];

const FALLBACK_TRANSLATIONS = [
  { code: 'kjv', label: 'KJV', name: 'King James Version' },
  { code: 'niv', label: 'NIV', name: 'New International Version', copyrighted: true },
  { code: 'nkjv', label: 'NKJV', name: 'New King James Version' },
  { code: 'esv', label: 'ESV', name: 'English Standard Version' },
  { code: 'nlt', label: 'NLT', name: 'New Living Translation' },
  { code: 'amp', label: 'AMP', name: 'Amplified Bible' },
  { code: 'nasb', label: 'NASB', name: 'New American Standard Bible' },
  { code: 'msg', label: 'MSG', name: 'The Message' },
  { code: 'bsb', label: 'BSB', name: 'Berean Standard Bible' },
  { code: 'web', label: 'WEB', name: 'World English Bible' },
  { code: 'asv', label: 'ASV', name: 'American Standard Version' },
  { code: 'bbe', label: 'BBE', name: 'Bible in Basic English' }
];

export default function BiblePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [translations, setTranslations] = useState(FALLBACK_TRANSLATIONS);
  const [translation, setTranslation] = useState(() => localStorage.getItem('rohi_bible_tr') || 'kjv');
  const [book, setBook] = useState(() => localStorage.getItem('rohi_bible_book') || 'John');
  const [chapter, setChapter] = useState(() => Number(localStorage.getItem('rohi_bible_ch')) || 3);
  const [testament, setTestament] = useState('NT');
  const [bookSearch, setBookSearch] = useState('');
  const [showBooks, setShowBooks] = useState(false);
  const [fontSize, setFontSize] = useState(16);

  const [passage, setPassage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const bookMeta = useMemo(
    () => BIBLE_BOOKS.find((b) => b.name === book) || BIBLE_BOOKS[42],
    [book]
  );

  useEffect(() => {
    api
      .get('/bible/translations')
      .then((res) => {
        if (Array.isArray(res.data?.translations) && res.data.translations.length) {
          setTranslations(res.data.translations);
        }
      })
      .catch(() => {});
  }, []);

  const loadChapter = useCallback(async (b, ch, tr) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bible/passage', {
        params: { book: b, chapter: ch, translation: tr }
      });
      setPassage(res.data);
      localStorage.setItem('rohi_bible_book', b);
      localStorage.setItem('rohi_bible_ch', String(ch));
      localStorage.setItem('rohi_bible_tr', tr);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load this Bible chapter.');
      setPassage(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChapter(book, chapter, translation);
  }, [book, chapter, translation, loadChapter]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (q) return b.name.toLowerCase().includes(q);
      return b.t === testament;
    });
  }, [bookSearch, testament]);

  const handleSelectBook = (b) => {
    setBook(b.name);
    setChapter(1);
    setShowBooks(false);
    setBookSearch('');
  };

  const handleCopyVerse = (v) => {
    const text = `${book} ${chapter}:${v.verse} (${passage?.previewTranslation || translation.toUpperCase()}) — "${v.text}"`;
    navigator.clipboard?.writeText(text);
    dispatch(addToast({ type: 'success', message: `Copied ${book} ${chapter}:${v.verse}` }));
  };

  const handleSendToNotes = (v) => {
    const ref = `${book} ${chapter}:${v.verse}`;
    const quote = `"${v.text}" (${passage?.previewTranslation || translation.toUpperCase()})`;
    navigate(`/notes?ref=${encodeURIComponent(ref)}&quote=${encodeURIComponent(quote)}`);
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
            <BookMarked className="h-6 w-6 text-primary" aria-hidden="true" />
            Holy Bible
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Read Scripture in KJV, NIV, NKJV, ESV, NLT, AMP, NASB, MSG, BSB, WEB, ASV, and BBE.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(13, s - 2))}
            className="btn-secondary px-2.5 py-1.5 text-xs"
            aria-label="Decrease text size"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(26, s + 2))}
            className="btn-secondary px-2.5 py-1.5 text-xs"
            aria-label="Increase text size"
          >
            A+
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setShowBooks((s) => !s)}
            className="btn-secondary w-full justify-between text-sm"
          >
            <span className="truncate font-bold">{book}</span>
            <span className="text-xs text-slate-500">{showBooks ? 'Close' : 'Change Book'}</span>
          </button>

          <select
            aria-label="Select chapter"
            value={chapter}
            onChange={(e) => setChapter(Number(e.target.value))}
            className="input"
          >
            {Array.from({ length: bookMeta.ch }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Chapter {n}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Bible translation"
            value={translation}
            onChange={(e) => setTranslation(e.target.value)}
            className="input"
          >
            {translations.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label} — {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Translation quick chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {translations.map((t) => (
            <button
              key={t.code}
              type="button"
              onClick={() => setTranslation(t.code)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                translation === t.code
                  ? 'bg-primary text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Book picker drawer */}
        {showBooks && (
          <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-darkborder">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="Search book (e.g. Psalms, Romans)..."
                  className="input pl-9"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTestament('OT')}
                  className={testament === 'OT' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
                >
                  Old Testament
                </button>
                <button
                  type="button"
                  onClick={() => setTestament('NT')}
                  className={testament === 'NT' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
                >
                  New Testament
                </button>
              </div>
            </div>
            <div className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
              {filteredBooks.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => handleSelectBook(b)}
                  className={`rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                    b.name === book
                      ? 'bg-primary text-white'
                      : 'bg-slate-50 text-ink hover:bg-primary/10 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  <span className="block truncate">{b.name}</span>
                  <span className={`text-[10px] ${b.name === book ? 'text-white/80' : 'text-slate-400'}`}>
                    {b.ch} ch.
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Chapter content */}
      <article className="card p-4 sm:p-6 md:p-8">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-darkborder">
          <h2 className="text-lg font-extrabold text-ink dark:text-white sm:text-xl">
            {book} {chapter}
            <span className="ml-2 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
              {passage?.previewTranslation || translation.toUpperCase()}
            </span>
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={chapter <= 1}
              onClick={() => setChapter((c) => Math.max(1, c - 1))}
              className="btn-secondary p-2 disabled:opacity-40"
              aria-label="Previous chapter"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={chapter >= bookMeta.ch}
              onClick={() => setChapter((c) => Math.min(bookMeta.ch, c + 1))}
              className="btn-secondary p-2 disabled:opacity-40"
              aria-label="Next chapter"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {passage?.notice && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{passage.notice}</p>
            </div>
            {passage.externalUrl && (
              <a
                href={passage.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary shrink-0 py-1.5 px-3 text-[11px]"
              >
                Read exact NIV on BibleGateway <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Loading {book} {chapter}...
          </div>
        ) : error ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-rose-600">{error}</p>
            <button
              type="button"
              onClick={() => loadChapter(book, chapter, translation)}
              className="btn-primary mt-3 py-2 text-xs"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-3" style={{ fontSize: `${fontSize}px`, lineHeight: 1.75 }}>
            {(passage?.verses || []).map((v) => (
              <div
                key={`${v.chapter}-${v.verse}`}
                className="group rounded-xl p-2 -mx-2 transition hover:bg-primary/5"
              >
                <p className="text-ink dark:text-slate-100">
                  <sup className="mr-1.5 font-bold text-primary">{v.verse}</sup>
                  {v.text}
                </p>
                <div className="mt-1 flex flex-wrap gap-2 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition">
                  <button
                    type="button"
                    onClick={() => handleCopyVerse(v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendToNotes(v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                  >
                    <NotebookPen className="h-3 w-3" /> Send to Notes
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
