import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Bookmark, CheckCircle2, WifiOff, ArrowRight, Calendar } from 'lucide-react';
import { fetchDevotionHistory, fetchSavedDevotions } from '../store/slices/devotionSlice';
import { getOfflineDevotions } from '../services/offlineStorage';

export default function HistoryPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { history, saved } = useSelector((state) => state.devotion);
  const [tab, setTab] = useState('all');
  const [offlineList, setOfflineList] = useState([]);

  useEffect(() => {
    dispatch(fetchDevotionHistory());
    if (user) dispatch(fetchSavedDevotions());
    setOfflineList(getOfflineDevotions());
  }, [dispatch, user]);

  const items = tab === 'saved' ? saved : tab === 'offline' ? offlineList : history;

  const tabs = [
    { id: 'all', label: 'History', count: history.length },
    { id: 'saved', label: 'Bookmarks', count: saved.length },
    { id: 'offline', label: 'Offline', count: offlineList.length }
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">Devotional Library</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Browse reading history, saved bookmarks, and offline downloads.
          </p>
        </div>

        <div
          className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-[#E2EBE4] bg-white p-1 dark:border-darkborder dark:bg-darkcard sm:inline-flex sm:w-auto"
          role="tablist"
          aria-label="Library sections"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold transition whitespace-nowrap sm:px-3.5 ${
                tab === t.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                  tab === t.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {tab === 'saved' && !user ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>{' '}
          to view your saved bookmarks.
        </div>
      ) : items.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          No devotions in this view yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {items.map((d) => (
            <Link
              key={d.id}
              to={`/devotions/${d.id}`}
              className="card group flex min-w-0 flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:p-5"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {new Date(d.date).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {d.is_completed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Done
                      </span>
                    )}
                    {d.is_saved && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        <Bookmark className="h-3 w-3" aria-hidden="true" /> Saved
                      </span>
                    )}
                    {tab === 'offline' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                        <WifiOff className="h-3 w-3" aria-hidden="true" /> Offline
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="line-clamp-2 text-base font-bold leading-snug text-ink group-hover:text-primary dark:text-white">
                  {d.title}
                </h2>
                <p className="text-xs font-semibold text-secondary dark:text-primary">
                  {d.scripture_reference}
                </p>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {d.scripture_text}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-primary dark:border-darkborder">
                <span>Read devotion</span>
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
