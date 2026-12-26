import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Pencil, Trash2, Eye, Upload, ExternalLink } from 'lucide-react';
import { resolveMediaUrl, normalizeHref, isInternalRoute } from '../../services/api';
import { uploadAdminFile } from '../../services/uploadService';
import UploadProgressBar from '../common/UploadProgressBar';
import {
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';
import Modal from '../common/Modal';

const emptyForm = {
  title: '',
  content: '',
  image_url: '',
  link_url: '',
  priority_level: 3,
  visibility: 'all',
  is_active: true,
  published_at: '',
  expires_at: ''
};

const priorityColors = {
  5: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200',
  4: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200',
  3: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  2: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
  1: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
};

export default function AdminAnnouncementsManager({ announcements = [], canEdit = true }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const abortRef = useRef(null);

  const handleImageUpload = async (file) => {
    if (!file) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    try {
      const data = await uploadAdminFile(file, {
        signal: controller.signal,
        onProgress: (p) => setUploadProgress(p)
      });
      setForm((prev) => ({ ...prev, image_url: data.fullUrl || data.url }));
      dispatch(addToast({ type: 'success', message: 'Image uploaded.' }));
    } catch (err) {
      if (err.code === 'ERR_CANCELED') {
        dispatch(addToast({ type: 'info', message: 'Upload canceled.' }));
      } else {
        dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Upload failed.' }));
      }
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(null), 900);
      abortRef.current = null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      priority_level: Number(form.priority_level),
      published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null
    };
    const res = editingId
      ? await dispatch(updateAnnouncement({ id: editingId, data: payload }))
      : await dispatch(createAnnouncement(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingId ? 'Announcement updated.' : 'Announcement created.' }));
      setForm(emptyForm);
      setEditingId(null);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save announcement.' }));
    }
  };

  const handleEdit = (a) => {
    setEditingId(a.id);
    setForm({
      title: a.title || '',
      content: a.content || '',
      image_url: a.image_url || '',
      link_url: a.link_url || '',
      priority_level: a.priority_level || 3,
      visibility: a.visibility || 'all',
      is_active: Boolean(a.is_active),
      published_at: a.published_at ? new Date(a.published_at).toISOString().slice(0, 16) : '',
      expires_at: a.expires_at ? new Date(a.expires_at).toISOString().slice(0, 16) : ''
    });
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete announcement "${a.title}"?`)) return;
    const res = await dispatch(deleteAnnouncement(a.id));
    if (deleteAnnouncement.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Announcement deleted.' }));
    }
  };

  const filtered = announcements.filter((a) => {
    if (priorityFilter !== 'all' && String(a.priority_level) !== priorityFilter) return false;
    if (visibilityFilter !== 'all' && a.visibility !== visibilityFilter) return false;
    if (activeFilter === 'active' && !a.is_active) return false;
    if (activeFilter === 'inactive' && a.is_active) return false;
    const refDate = a.published_at || a.created_at;
    if (dateFrom && new Date(refDate) < new Date(dateFrom)) return false;
    if (dateTo && new Date(refDate) > new Date(`${dateTo}T23:59:59`)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
              {editingId ? `Edit Announcement #${editingId}` : 'Create Announcement'}
            </h2>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="btn-secondary py-1 text-xs">
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <input type="text" required placeholder="Announcement title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input md:col-span-2" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.priority_level} onChange={(e) => setForm({ ...form, priority_level: Number(e.target.value) })} className="input">
                {[5, 4, 3, 2, 1].map((p) => (
                  <option key={p} value={p}>Priority {p}</option>
                ))}
              </select>
              <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })} className="input">
                <option value="all">All Users</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <textarea rows={3} required placeholder="Announcement content..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input" />

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex gap-2">
                <input type="text" placeholder="Image URL or upload" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="input" />
                <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Uploading' : 'Image'}
                  <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => { handleImageUpload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>
              <UploadProgressBar
                progress={uploadProgress}
                onCancel={() => abortRef.current?.abort()}
              />
            </div>
            <div className="space-y-1.5">
              <input type="text" placeholder="Link URL (/events, /worship, or https://...)" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })} className="input" />
              <div className="flex flex-wrap gap-1.5">
                {['/events', '/worship', '/community', '/bible', '/notes', '/give', '/about', '/history'].map((route) => (
                  <button
                    key={route}
                    type="button"
                    onClick={() => setForm({ ...form, link_url: route })}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                      form.link_url === route
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-primary/10 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {route}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Publish At</label>
              <input type="datetime-local" value={form.published_at} onChange={(e) => setForm({ ...form, published_at: e.target.value })} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Expires At</label>
              <input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="input" />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300 text-primary" />
              Active
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPreviewItem(form)} className="btn-secondary">
                <Eye className="h-4 w-4" /> Preview
              </button>
              <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Publish Announcement'}</button>
            </div>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input py-1.5 w-32 text-xs">
          <option value="all">All Priorities</option>
          {[5, 4, 3, 2, 1].map((p) => <option key={p} value={String(p)}>Priority {p}</option>)}
        </select>
        <select value={visibilityFilter} onChange={(e) => setVisibilityFilter(e.target.value)} className="input py-1.5 w-32 text-xs">
          <option value="all">All Visibility</option>
          <option value="public">Public</option>
          <option value="private">Private</option>
        </select>
        <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} className="input py-1.5 w-32 text-xs">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input py-1.5 w-36 text-xs" aria-label="From date" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input py-1.5 w-36 text-xs" aria-label="To date" />
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card p-6 text-sm text-slate-500">No announcements match the current filters.</div>
        ) : (
          filtered.map((a) => (
            <div key={a.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
              {a.image_url && (
                <img src={resolveMediaUrl(a.image_url)} alt={a.title} className="h-24 w-full rounded-xl object-cover sm:w-36 shrink-0" />
              )}
              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${priorityColors[a.priority_level] || priorityColors[3]}`}>
                    P{a.priority_level}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {a.visibility}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${a.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {a.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <h3 className="font-bold text-ink dark:text-white">{a.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{a.content}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  {a.published_at && <span>Pub: {new Date(a.published_at).toLocaleDateString()}</span>}
                  {a.expires_at && <span>Exp: {new Date(a.expires_at).toLocaleDateString()}</span>}
                  {a.link_url && (
                    <a
                      href={normalizeHref(a.link_url)}
                      target={isInternalRoute(a.link_url) ? undefined : '_blank'}
                      rel={isInternalRoute(a.link_url) ? undefined : 'noopener noreferrer'}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> {normalizeHref(a.link_url)}
                    </a>
                  )}
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => setPreviewItem(a)} className="btn-secondary py-1.5 px-2.5 text-xs" aria-label="Preview">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                {canEdit && (
                  <>
                    <button type="button" onClick={() => handleEdit(a)} className="btn-secondary py-1.5 px-2.5 text-xs" aria-label="Edit">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => handleDelete(a)} className="btn-secondary py-1.5 px-2.5 text-xs text-rose-600" aria-label="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal isOpen={Boolean(previewItem)} onClose={() => setPreviewItem(null)} title="Announcement Preview">
        {previewItem && (
          <div className="space-y-3">
            {previewItem.image_url && (
              <img src={resolveMediaUrl(previewItem.image_url)} alt={previewItem.title} className="w-full max-h-56 rounded-xl object-cover" />
            )}
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${priorityColors[previewItem.priority_level] || priorityColors[3]}`}>
                Priority {previewItem.priority_level}
              </span>
              <span className="text-xs uppercase text-slate-400">{previewItem.visibility}</span>
            </div>
            <h3 className="text-lg font-extrabold text-ink dark:text-white">{previewItem.title || 'Untitled'}</h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{previewItem.content || 'No content added yet.'}</p>
            {previewItem.link_url && (
              <a
                href={normalizeHref(previewItem.link_url)}
                target={isInternalRoute(previewItem.link_url) ? undefined : '_blank'}
                rel={isInternalRoute(previewItem.link_url) ? undefined : 'noopener noreferrer'}
                className="btn-primary text-xs"
              >
                Open Link <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
