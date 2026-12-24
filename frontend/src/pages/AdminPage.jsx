import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BarChart3, FileText, Users, Flag, Plus } from 'lucide-react';
import api from '../services/api';
import {
  fetchAdminAnalytics,
  fetchAdminDevotions,
  createAdminDevotion,
  fetchAdminUsers,
  fetchAdminReports
} from '../store/slices/adminSlice';
import { addToast } from '../store/slices/uiSlice';

export default function AdminPage() {
  const dispatch = useDispatch();
  const { analytics, devotions, users, reports } = useSelector((state) => state.admin);
  const [tab, setTab] = useState('analytics');
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    title: '',
    scripture_reference: '',
    scripture_text: '',
    devotion_content: '',
    audio_url: '',
    video_url: '',
    discussion_prompt: '',
    is_published: true
  });

  useEffect(() => {
    dispatch(fetchAdminAnalytics());
    dispatch(fetchAdminDevotions());
    dispatch(fetchAdminUsers());
    dispatch(fetchAdminReports());
  }, [dispatch]);

  const handleCreateDevotion = async (e) => {
    e.preventDefault();
    const res = await dispatch(createAdminDevotion(form));
    if (createAdminDevotion.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Devotion scheduled/published!' }));
      setForm({
        date: new Date().toISOString().slice(0, 10),
        title: '',
        scripture_reference: '',
        scripture_text: '',
        devotion_content: '',
        audio_url: '',
        video_url: '',
        discussion_prompt: '',
        is_published: true
      });
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save devotion.' }));
    }
  };

  const handleReportStatus = async (reportId, status) => {
    try {
      await api.put(`/admin/reports/${reportId}`, { status });
      dispatch(fetchAdminReports());
      dispatch(addToast({ type: 'success', message: `Report marked ${status}.` }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Failed to update report.' }));
    }
  };

  const toggleUserRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await api.put(`/admin/users/${u.id}`, { role: nextRole });
      dispatch(fetchAdminUsers());
      dispatch(addToast({ type: 'success', message: `Updated @${u.username} to ${nextRole}.` }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update user role.' }));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-extrabold text-ink dark:text-white">Admin CMS Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage daily devotions, scheduling, users, moderation reports, and engagement metrics.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
          { id: 'devotions', label: 'Devotions CMS', icon: FileText },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'reports', label: 'Reports', icon: Flag }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={tab === id ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Total Users', analytics.totalUsers],
            ['Daily Active Users', analytics.dau],
            ['Completion Rate', `${analytics.completionRate}%`],
            ['Total Completions', analytics.totalCompletions],
            ['Bookmarks', analytics.totalBookmarks],
            ['Shares', analytics.totalShares],
            ['Comments', analytics.totalComments],
            ['Pending Reports', analytics.pendingReports]
          ].map(([label, value]) => (
            <div key={label} className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
              <p className="mt-2 text-3xl font-extrabold text-primary">{value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'devotions' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateDevotion} className="card space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-primary" />
              Create / Schedule Devotion
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
              <input type="text" required placeholder="Devotion title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
              <input type="text" placeholder="Scripture ref (e.g., Psalm 23:1)" value={form.scripture_reference} onChange={(e) => setForm({ ...form, scripture_reference: e.target.value })} className="input" />
            </div>
            <textarea rows={2} required placeholder="Primary scripture text..." value={form.scripture_text} onChange={(e) => setForm({ ...form, scripture_text: e.target.value })} className="input" />
            <textarea rows={5} required placeholder="Daily devotion body (300-500 words)..." value={form.devotion_content} onChange={(e) => setForm({ ...form, devotion_content: e.target.value })} className="input" />
            <div className="grid gap-4 md:grid-cols-2">
              <input type="url" placeholder="Audio meditation URL" value={form.audio_url} onChange={(e) => setForm({ ...form, audio_url: e.target.value })} className="input" />
              <input type="url" placeholder="Video worship clip URL" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} className="input" />
            </div>
            <input type="text" placeholder="Community discussion prompt" value={form.discussion_prompt} onChange={(e) => setForm({ ...form, discussion_prompt: e.target.value })} className="input" />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} className="rounded border-slate-300 text-primary" />
                Publish immediately
              </label>
              <button type="submit" className="btn-primary">Save Devotion</button>
            </div>
          </form>

          <div className="card overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Shares</th>
                </tr>
              </thead>
              <tbody>
                {devotions.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{new Date(d.date).toLocaleDateString()}</td>
                    <td className="py-2.5 pr-4 font-semibold">{d.title}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${d.is_published ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {d.is_published ? 'Published' : 'Scheduled'}
                      </span>
                    </td>
                    <td className="py-2.5">{d.share_count || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="card overflow-x-auto p-4">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">Username</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Streak</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="py-2.5 pr-4 font-semibold">@{u.username}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{u.email}</td>
                  <td className="py-2.5 pr-4 uppercase text-xs font-bold text-primary">{u.role}</td>
                  <td className="py-2.5 pr-4">{u.current_streak}d</td>
                  <td className="py-2.5">
                    <button type="button" onClick={() => toggleUserRole(u)} className="btn-secondary py-1 text-xs">
                      Toggle Role
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="card space-y-3 p-5">
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No content reports pending review.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold uppercase text-accent">
                    {r.target_type} #{r.target_id} &middot; {r.status}
                  </p>
                  <p className="mt-1 text-sm">{r.reason}</p>
                  <p className="text-xs text-slate-400">Reported by @{r.reporter_username}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleReportStatus(r.id, 'reviewed')} className="btn-secondary py-1.5 text-xs">
                    Reviewed
                  </button>
                  <button type="button" onClick={() => handleReportStatus(r.id, 'dismissed')} className="btn-secondary py-1.5 text-xs">
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
