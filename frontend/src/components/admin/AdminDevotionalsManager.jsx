import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Upload,
  LayoutGrid,
  List,
  Bold,
  Italic,
  Heading2,
  List as ListIcon,
  Quote,
  Search
} from 'lucide-react';
import { uploadAdminFile } from '../../services/uploadService';
import UploadProgressBar from '../common/UploadProgressBar';
import {
  createAdminDevotion,
  updateAdminDevotion,
  deleteAdminDevotion
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const emptyForm = () => ({
  date: new Date().toISOString().slice(0, 10),
  publish_date: new Date().toISOString().slice(0, 16),
  title: '',
  scripture_reference: '',
  scripture_text: '',
  devotion_content: '',
  audio_url: '',
  video_url: '',
  prayer_request: '',
  discussion_prompt: '',
  tags: '',
  is_published: false
});

function getStatusBadge(d) {
  if (!d.is_published) return { label: 'Draft', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' };
  const target = d.publish_date ? new Date(d.publish_date) : new Date(d.date);
  if (target.getTime() > Date.now() + 60_000) {
    return { label: 'Scheduled', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' };
  }
  return { label: 'Published', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200' };
}

export default function AdminDevotionalsManager({ devotions = [], canEdit = true }) {
  const dispatch = useDispatch();
  const contentRef = useRef(null);
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [preview, setPreview] = useState(false);
  const [uploadingField, setUploadingField] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const abortRef = useRef(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const insertFormat = (prefix, suffix = '') => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = form.devotion_content.slice(start, end) || 'text';
    const next =
      form.devotion_content.slice(0, start) +
      prefix +
      selected +
      suffix +
      form.devotion_content.slice(end);
    setForm((prev) => ({ ...prev, devotion_content: next }));
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const handleUpload = async (field, file) => {
    if (!file) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setUploadingField(field);
    try {
      const data = await uploadAdminFile(file, {
        signal: controller.signal,
        onProgress: (p) => setUploadProgress(p)
      });
      setForm((prev) => ({ ...prev, [field]: data.fullUrl || data.url }));
      dispatch(addToast({ type: 'success', message: `${file.name} uploaded.` }));
    } catch (err) {
      if (err.code === 'ERR_CANCELED') {
        dispatch(addToast({ type: 'info', message: 'Upload canceled.' }));
      } else {
        dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Upload failed.' }));
      }
    } finally {
      setUploadingField(null);
      setTimeout(() => setUploadProgress(null), 900);
      abortRef.current = null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      publish_date: form.publish_date ? new Date(form.publish_date).toISOString() : null,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    const action = editingId
      ? dispatch(updateAdminDevotion({ id: editingId, data: payload }))
      : dispatch(createAdminDevotion(payload));
    const res = await action;
    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingId ? 'Devotional updated.' : 'Devotional saved.' }));
      setForm(emptyForm());
      setEditingId(null);
      setPreview(false);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save devotional.' }));
    }
  };

  const handleEdit = (d) => {
    setEditingId(d.id);
    setForm({
      date: d.date ? new Date(d.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      publish_date: d.publish_date ? new Date(d.publish_date).toISOString().slice(0, 16) : '',
      title: d.title || '',
      scripture_reference: d.scripture_reference || '',
      scripture_text: d.scripture_text || '',
      devotion_content: d.devotion_content || d.content || '',
      audio_url: d.audio_url || d.audio_file_url || '',
      video_url: d.video_url || d.video_file_url || '',
      prayer_request: d.prayer_request || '',
      discussion_prompt: d.discussion_prompt || '',
      tags: Array.isArray(d.tags) ? d.tags.join(', ') : '',
      is_published: Boolean(d.is_published)
    });
    setPreview(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (d) => {
    if (!window.confirm(`Delete devotional "${d.title}"?`)) return;
    const res = await dispatch(deleteAdminDevotion(d.id));
    if (deleteAdminDevotion.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Devotional deleted.' }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Delete failed.' }));
    }
  };

  const filtered = devotions.filter((d) => {
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      (d.title || '').toLowerCase().includes(q) ||
      (d.scripture_reference || '').toLowerCase().includes(q);
    const badge = getStatusBadge(d).label.toLowerCase();
    const matchesStatus = statusFilter === 'all' || badge === statusFilter;
    return matchesQ && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
              {editingId ? `Edit Devotional #${editingId}` : 'Create / Schedule Devotional'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview((p) => !p)}
                className="btn-secondary py-1.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {preview ? 'Back to Editor' : 'Preview'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyForm());
                  }}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>

          {preview ? (
            <div className="rounded-xl border border-dashed border-primary/40 bg-surface p-5 dark:bg-darkbg space-y-3">
              <p className="text-xs font-bold uppercase text-primary">{form.scripture_reference || 'Scripture Reference'}</p>
              <h3 className="text-xl font-extrabold">{form.title || 'Untitled Devotional'}</h3>
              <blockquote className="border-l-4 border-primary pl-3 italic text-slate-600 dark:text-slate-300">
                {form.scripture_text}
              </blockquote>
              <div className="whitespace-pre-wrap text-sm leading-relaxed">{form.devotion_content}</div>
              {form.prayer_request && (
                <p className="rounded-lg bg-primary/5 p-3 text-sm">
                  <strong>Prayer:</strong> {form.prayer_request}
                </p>
              )}
              {form.discussion_prompt && (
                <p className="rounded-lg bg-accent/10 p-3 text-sm">
                  <strong>Discussion Prompt:</strong> {form.discussion_prompt}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Devotion Date</label>
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Publish Schedule</label>
                  <input type="datetime-local" value={form.publish_date} onChange={(e) => setForm({ ...form, publish_date: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Title</label>
                  <input type="text" required placeholder="Devotion title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Scripture Reference</label>
                  <input type="text" placeholder="e.g., Psalm 23:1-3" value={form.scripture_reference} onChange={(e) => setForm({ ...form, scripture_reference: e.target.value })} className="input" />
                </div>
              </div>

              <textarea
                rows={2}
                required
                placeholder="Primary scripture text..."
                value={form.scripture_text}
                onChange={(e) => setForm({ ...form, scripture_text: e.target.value })}
                className="input"
              />

              {/* Rich text formatting toolbar */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-[#D3E0D6] bg-surface px-2 py-1.5 dark:border-darkborder dark:bg-darkbg">
                  {[
                    { icon: Bold, label: 'Bold', fn: () => insertFormat('**', '**') },
                    { icon: Italic, label: 'Italic', fn: () => insertFormat('*', '*') },
                    { icon: Heading2, label: 'Heading', fn: () => insertFormat('\n## ', '') },
                    { icon: ListIcon, label: 'Bullet', fn: () => insertFormat('\n- ', '') },
                    { icon: Quote, label: 'Quote', fn: () => insertFormat('\n> ', '') }
                  ].map(({ icon: Icon, label, fn }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={fn}
                      title={label}
                      aria-label={label}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-primary/10 hover:text-primary dark:text-slate-300"
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] text-slate-400">
                    {form.devotion_content.trim() ? form.devotion_content.trim().split(/\s+/).length : 0} words
                  </span>
                </div>
                <textarea
                  ref={contentRef}
                  rows={6}
                  required
                  placeholder="Daily devotion body (300-500 words)..."
                  value={form.devotion_content}
                  onChange={(e) => setForm({ ...form, devotion_content: e.target.value })}
                  className="input rounded-t-none"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-500">Audio File (MP3 / WAV / M4A / OGG, max 50MB)</label>
                  <div className="flex gap-2">
                    <input type="text" placeholder="Audio URL or upload file" value={form.audio_url} onChange={(e) => setForm({ ...form, audio_url: e.target.value })} className="input" />
                    <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      {uploadingField === 'audio_url' ? 'Uploading' : 'Upload'}
                      <input type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac" className="hidden" disabled={Boolean(uploadingField)} onChange={(e) => { handleUpload('audio_url', e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-500">Video File (MP4 / WebM, max 50MB)</label>
                  <div className="flex gap-2">
                    <input type="text" placeholder="Video URL or upload file" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} className="input" />
                    <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      {uploadingField === 'video_url' ? 'Uploading' : 'Upload'}
                      <input type="file" accept=".mp4,.webm,video/mp4,video/webm" className="hidden" disabled={Boolean(uploadingField)} onChange={(e) => { handleUpload('video_url', e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </div>
                </div>
              </div>

              <UploadProgressBar
                progress={uploadProgress}
                onCancel={() => abortRef.current?.abort()}
              />

              <div className="grid gap-4 md:grid-cols-3">
                <input type="text" placeholder="Prayer request section" value={form.prayer_request} onChange={(e) => setForm({ ...form, prayer_request: e.target.value })} className="input" />
                <input type="text" placeholder="Discussion prompt" value={form.discussion_prompt} onChange={(e) => setForm({ ...form, discussion_prompt: e.target.value })} className="input" />
                <input type="text" placeholder="Tags (comma-separated)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className="input" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                    className="rounded border-slate-300 text-primary"
                  />
                  Mark as Published (unchecked = Draft)
                </label>
                <button type="submit" className="btn-primary">
                  {editingId ? 'Update Devotional' : 'Save Devotional'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search devotionals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 py-2 w-56"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input py-2 w-36">
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={viewMode === 'grid' ? 'btn-primary py-1.5 px-2.5' : 'btn-secondary py-1.5 px-2.5'}
            aria-label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={viewMode === 'list' ? 'btn-primary py-1.5 px-2.5' : 'btn-secondary py-1.5 px-2.5'}
            aria-label="List view"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => {
            const badge = getStatusBadge(d);
            return (
              <div key={d.id} className="card flex flex-col justify-between p-5 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">{new Date(d.date).toLocaleDateString()}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <h3 className="font-bold text-ink dark:text-white">{d.title}</h3>
                  <p className="text-xs font-semibold text-primary">{d.scripture_reference}</p>
                  <p className="line-clamp-2 text-xs text-slate-500">{d.scripture_text}</p>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-darkborder">
                  <span>v{d.version || 1} &middot; {d.share_count || 0} shares</span>
                  {canEdit && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => handleEdit(d)} className="rounded-lg p-1.5 hover:bg-primary/10 hover:text-primary" aria-label={`Edit ${d.title}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDelete(d)} className="rounded-lg p-1.5 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${d.title}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-x-auto p-4">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-darkborder">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Scripture</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Shares</th>
                {canEdit && <th className="py-2">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const badge = getStatusBadge(d);
                return (
                  <tr key={d.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{new Date(d.date).toLocaleDateString()}</td>
                    <td className="py-2.5 pr-4 font-semibold">{d.title}</td>
                    <td className="py-2.5 pr-4 text-xs text-primary">{d.scripture_reference}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>{badge.label}</span>
                    </td>
                    <td className="py-2.5 pr-4">{d.share_count || 0}</td>
                    {canEdit && (
                      <td className="py-2.5 flex gap-1.5">
                        <button type="button" onClick={() => handleEdit(d)} className="btn-secondary py-1 px-2 text-xs">Edit</button>
                        <button type="button" onClick={() => handleDelete(d)} className="btn-secondary py-1 px-2 text-xs text-rose-600">Delete</button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
