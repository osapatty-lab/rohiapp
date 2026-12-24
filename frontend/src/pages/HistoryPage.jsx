import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Bookmark, CheckCircle2, WifiOff, ArrowRight } from 'lucide-react';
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

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">Devotional Library</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse reading history, saved bookmarks, and offline downloads.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900" role="tablist">
          {[
            { id: 'all', label: 'All History' },
            { id: 'saved', label: 'Bookmarks' },
            { id: 'offline', label: 'Offline' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-primary text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((d) => (
            <Link
              key={d.id}
              to={`/devotions/${d.id}`}
              className="card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{new Date(d.date).toLocaleDateString()}</span>
                  <div className="flex items-center gap-1.5">
                    {d.is_completed && <CheckCircle2 className="h-4 w-4 text-emerald-500" title="Completed" />}
                    {d.is_saved && <Bookmark className="h-4 w-4 text-primary" title="Bookmarked" />}
                    {tab === 'offline' && <WifiOff className="h-4 w-4 text-accent" title="Offline copy" />}
                  </div>
                </div>
                <h2 className="mt-2 text-base font-bold text-ink group-hover:text-primary dark:text-white">
                  {d.title}
                </h2>
                <p className="mt-1 text-xs font-semibold text-secondary dark:text-primary">
                  {d.scripture_reference}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {d.scripture_text}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-primary dark:border-slate-800">
                <span>Read devotion</span>
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
