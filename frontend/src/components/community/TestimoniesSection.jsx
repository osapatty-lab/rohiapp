import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Heart, ShieldCheck, User as UserIcon, Trash2, Send, Sparkles, Loader2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';
import { ADMIN_ROLES } from '../common/ProtectedRoute';

export default function TestimoniesSection() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = ADMIN_ROLES.includes(user?.role);

  const [testimonies, setTestimonies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const loadTestimonies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/testimonies');
      setTestimonies(Array.isArray(res.data?.testimonies) ? res.data.testimonies : []);
    } catch {
      setTestimonies([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTestimonies();
  }, [loadTestimonies]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to share your testimony.' }));
      return;
    }
    if (content.trim().length < 5) {
      dispatch(addToast({ type: 'info', message: 'Please write a few words about your testimony.' }));
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/testimonies', {
        title: title.trim(),
        content: content.trim(),
        is_anonymous: isAnonymous
      });
      setTestimonies((prev) => [res.data.testimony, ...prev]);
      setTitle('');
      setContent('');
      setIsAnonymous(false);
      dispatch(
        addToast({
          type: 'success',
          message: isAnonymous
            ? 'Your testimony was shared anonymously!'
            : 'Thank you for sharing your testimony!'
        })
      );
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not post testimony.' }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAmen = async (id) => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to say Amen!' }));
      return;
    }
    try {
      const res = await api.post(`/testimonies/${id}/amen`);
      setTestimonies((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, has_amened: res.data.has_amened, amen_count: res.data.amen_count }
            : t
        )
      );
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update Amen.' }));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this testimony?')) return;
    try {
      await api.delete(`/testimonies/${id}`);
      setTestimonies((prev) => prev.filter((t) => t.id !== id));
      dispatch(addToast({ type: 'info', message: 'Testimony deleted.' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not delete testimony.' }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Share Your Testimony Form */}
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-ink dark:text-white">Share Your Testimony</h2>
            <p className="text-xs text-slate-500">
              Encourage the church with what God has done — share with your username or anonymously.
            </p>
          </div>
        </div>

        {!user ? (
          <div className="rounded-xl bg-surface p-4 text-center text-sm text-slate-600 dark:bg-darkbg dark:text-slate-300">
            <Link to="/login" className="font-bold text-primary hover:underline">Sign in</Link> to share your testimony with the community.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional, e.g. God healed my family)"
              maxLength={180}
              className="input"
            />
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your testimony here..."
              maxLength={2000}
              className="input resize-y"
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Testimony display name">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isAnonymous}
                  onClick={() => setIsAnonymous(false)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    !isAnonymous
                      ? 'bg-primary text-white'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-darkborder dark:bg-darkbg dark:text-slate-300'
                  }`}
                >
                  <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Show @{user.username}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isAnonymous}
                  onClick={() => setIsAnonymous(true)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    isAnonymous
                      ? 'bg-accent text-[#111A14]'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-darkborder dark:bg-darkbg dark:text-slate-300'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Share Anonymously
                </button>
              </div>

              <button type="submit" disabled={submitting || !content.trim()} className="btn-primary shrink-0">
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Sharing...' : 'Share Testimony'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Testimonies Feed */}
      <section className="space-y-3" aria-label="Community testimonies">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Community Testimonies ({testimonies.length})
        </h2>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : testimonies.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            No testimonies shared yet. Be the first to encourage someone today!
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {testimonies.map((t) => (
              <article key={t.id} className="card flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {t.is_anonymous ? (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                    ) : t.avatar_url ? (
                      <img
                        src={resolveMediaUrl(t.avatar_url)}
                        alt={t.display_name}
                        className="h-8 w-8 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {(t.display_name || 'M')[0].toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink dark:text-white">
                        {t.is_anonymous ? 'Anonymous' : `@${t.display_name}`}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(t.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {(t.is_mine || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete testimony"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {t.title && <h3 className="text-sm font-extrabold text-ink dark:text-white">{t.title}</h3>}
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {t.content}
                </p>

                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 dark:border-darkborder">
                  <button
                    type="button"
                    onClick={() => handleAmen(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      t.has_amened
                        ? 'bg-primary/15 text-primary'
                        : 'bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${t.has_amened ? 'fill-primary' : ''}`} aria-hidden="true" />
                    Amen · {t.amen_count}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
