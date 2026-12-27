import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { HeartHandshake, Send, Flag } from 'lucide-react';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';
import ReportModal from '../community/ReportModal';

export default function PrayerRequests({ devotionId }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [prayers, setPrayers] = useState([]);
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  useEffect(() => {
    if (!devotionId) return;
    api
      .get(`/devotions/${devotionId}/prayers`)
      .then((res) => setPrayers(res.data.prayers || []))
      .catch(() => {});
  }, [devotionId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to share a prayer request.' }));
      return;
    }
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/devotions/${devotionId}/prayers`, {
        content: content.trim(),
        isAnonymous
      });
      setPrayers((prev) => [res.data.prayer, ...prev]);
      setContent('');
      setIsAnonymous(false);
      dispatch(addToast({ type: 'success', message: 'Prayer request shared.' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not submit prayer request' }));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePray = async (prayerId) => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to tap Pray.' }));
      return;
    }
    try {
      const res = await api.post(`/devotions/prayers/${prayerId}/pray`);
      setPrayers((prev) =>
        prev.map((p) => (p.id === prayerId ? { ...p, pray_count: res.data.prayer.pray_count } : p))
      );
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update prayer count' }));
    }
  };

  return (
    <section className="card p-5" aria-label="Prayer requests">
      <div className="mb-4 flex items-center gap-2">
        <HeartHandshake className="h-5 w-5 text-accent" aria-hidden="true" />
        <h3 className="text-base font-bold text-ink dark:text-white">Prayer Wall</h3>
      </div>

      <form onSubmit={handleSubmit} className="mb-5 space-y-3">
        <textarea
          id="prayer-request-content"
          name="prayerContent"
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share a prayer request with the RohiApp community..."
          className="input resize-none"
          aria-label="Prayer request text"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="prayer-anonymous" className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              id="prayer-anonymous"
              name="isAnonymous"
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded border-slate-300 text-primary focus:ring-primary"
            />
            Post anonymously
          </label>
          <button type="submit" disabled={submitting || !content.trim()} className="btn-accent py-2">
            <Send className="h-4 w-4" aria-hidden="true" />
            Share Prayer
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {prayers.length === 0 ? (
          <p className="text-sm text-slate-500">Be the first to drop a prayer request today.</p>
        ) : (
          prayers.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-semibold text-primary">{p.author_name}</p>
                <p className="mt-1 text-sm text-ink dark:text-slate-200">{p.content}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePray(p.id)}
                  className="btn-secondary shrink-0 py-1.5 text-xs"
                >
                  <HeartHandshake className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Prayed ({p.pray_count})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      dispatch(addToast({ type: 'info', message: 'Sign in to report content.' }));
                      return;
                    }
                    setReportTarget(p);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                  aria-label="Report prayer request"
                  title="Report prayer request"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="prayer_request"
        targetId={reportTarget?.id}
        targetUserId={reportTarget?.author_user_id}
        targetUsername={reportTarget?.is_anonymous ? '' : reportTarget?.author_name}
        onBlocked={(blockedId) =>
          setPrayers((prev) => prev.filter((p) => Number(p.author_user_id) !== Number(blockedId)))
        }
      />
    </section>
  );
}
