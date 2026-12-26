import React, { useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Headphones,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Search,
  CheckCircle2,
  EyeOff
} from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { uploadAdminFile } from '../../services/uploadService';
import UploadProgressBar from '../common/UploadProgressBar';
import {
  createPodcastEpisode,
  updatePodcastEpisode,
  deletePodcastEpisode
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const emptyForm = {
  title: '',
  description: '',
  audio_file_url: '',
  cover_image_url: '',
  category_tags: '',
  duration: 0,
  publish_date: '',
  is_published: true
};

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AdminAudioMeditationsManager({ episodes = [], canEdit = true }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [uploadingField, setUploadingField] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const abortRef = useRef(null);

  const detectAudioDuration = (fileOrUrl) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const isBlob = fileOrUrl instanceof File;
    const src = isBlob ? URL.createObjectURL(fileOrUrl) : resolveMediaUrl(fileOrUrl);
    audio.src = src;
    audio.onloadedmetadata = () => {
      const secs = Math.round(audio.duration || 0);
      if (secs > 0) setForm((prev) => ({ ...prev, duration: secs }));
      if (isBlob) URL.revokeObjectURL(src);
    };
  };

  const handleUpload = async (field, file, kind) => {
    if (!file) return;
    if (kind === 'audio') detectAudioDuration(file);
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
      dispatch(addToast({ type: 'success', message: `${file.name} uploaded successfully.` }));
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
    if (!form.audio_file_url.trim()) {
      dispatch(addToast({ type: 'error', message: 'Please upload an audio file or paste an audio URL.' }));
      return;
    }
    const payload = {
      ...form,
      duration: Number(form.duration) || 0,
      publish_date: form.publish_date ? new Date(form.publish_date).toISOString() : null,
      category_tags: form.category_tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    const res = editingId
      ? await dispatch(updatePodcastEpisode({ id: editingId, data: payload }))
      : await dispatch(createPodcastEpisode(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(
        addToast({
          type: 'success',
          message: editingId ? 'Audio meditation updated.' : 'Audio meditation published!'
        })
      );
      setEditingId(null);
      setForm(emptyForm);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save audio meditation.' }));
    }
  };

  const handleEdit = (ep) => {
    setEditingId(ep.id);
    setForm({
      title: ep.title || '',
      description: ep.description || '',
      audio_file_url: ep.audio_file_url || '',
      cover_image_url: ep.cover_image_url || '',
      category_tags: Array.isArray(ep.category_tags) ? ep.category_tags.join(', ') : '',
      duration: ep.duration || 0,
      publish_date: ep.publish_date ? new Date(ep.publish_date).toISOString().slice(0, 16) : '',
      is_published: Boolean(ep.is_published)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePublished = async (ep) => {
    const res = await dispatch(
      updatePodcastEpisode({ id: ep.id, data: { is_published: !ep.is_published } })
    );
    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(
        addToast({
          type: 'success',
          message: ep.is_published ? 'Moved to drafts.' : `"${ep.title}" is now published.`
        })
      );
    }
  };

  const handleDelete = async (ep) => {
    if (!window.confirm(`Delete "${ep.title}"?`)) return;
    const res = await dispatch(deletePodcastEpisode(ep.id));
    if (deletePodcastEpisode.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Audio meditation deleted.' }));
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return episodes.filter((ep) => {
      const matchesQ =
        !q ||
        (ep.title || '').toLowerCase().includes(q) ||
        (ep.description || '').toLowerCase().includes(q) ||
        (Array.isArray(ep.category_tags) &&
          ep.category_tags.some((t) => String(t).toLowerCase().includes(q)));
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'published' && ep.is_published) ||
        (statusFilter === 'draft' && !ep.is_published);
      return matchesQ && matchesStatus;
    });
  }, [episodes, search, statusFilter]);

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-ink dark:text-white">
                <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
                {editingId ? `Edit Audio Meditation #${editingId}` : 'Add Audio Meditation or Podcast Episode'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Manage featured audio meditations (including &ldquo;Finding Peace in a Noisy World&rdquo;) and podcast episodes.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
                className="btn-secondary py-1 text-xs"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Title (e.g., Finding Peace in a Noisy World)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
            />
            <input
              type="text"
              placeholder="Tags (comma-separated, e.g. peace, prayer)"
              value={form.category_tags}
              onChange={(e) => setForm({ ...form, category_tags: e.target.value })}
              className="input"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Short reflection or episode description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input"
          />

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Headphones className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Audio File (MP3, WAV, OGG, M4A, AAC — or URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Paste audio URL or upload file"
                  value={form.audio_file_url}
                  onChange={(e) => setForm({ ...form, audio_file_url: e.target.value })}
                  onBlur={(e) => e.target.value && detectAudioDuration(e.target.value)}
                  className="input"
                />
                <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingField === 'audio_file_url' ? 'Uploading' : 'Audio'}
                  <input
                    type="file"
                    accept=".mp3,.wav,.ogg,.m4a,.aac,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac"
                    className="hidden"
                    disabled={Boolean(uploadingField)}
                    onChange={(e) => {
                      handleUpload('audio_file_url', e.target.files?.[0], 'audio');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">Cover Artwork URL (optional)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Cover image URL or upload"
                  value={form.cover_image_url}
                  onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
                  className="input"
                />
                <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingField === 'cover_image_url' ? 'Uploading' : 'Cover'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={Boolean(uploadingField)}
                    onChange={(e) => {
                      handleUpload('cover_image_url', e.target.files?.[0], 'image');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <UploadProgressBar
            progress={uploadProgress}
            onCancel={() => abortRef.current?.abort()}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Duration (seconds — auto-detected on upload)
              </label>
              <input
                type="number"
                min="0"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Publish Schedule</label>
              <input
                type="datetime-local"
                value={form.publish_date}
                onChange={(e) => setForm({ ...form, publish_date: e.target.value })}
                className="input"
              />
            </div>
          </div>

          {form.audio_file_url && (
            <div className="rounded-xl bg-surface p-3 dark:bg-darkbg">
              <audio controls preload="metadata" src={resolveMediaUrl(form.audio_file_url)} className="w-full" />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="rounded border-slate-300 text-primary"
              />
              Published (visible on Worship &amp; Featured Sermons)
            </label>
            <button type="submit" disabled={Boolean(uploadingField)} className="btn-primary">
              {editingId ? 'Update Meditation' : 'Save Meditation'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search meditations, descriptions, or tags..."
            className="input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-auto"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          No audio meditations match your filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ep) => (
            <div key={ep.id} className="card flex flex-col justify-between gap-3 p-4">
              <div className="space-y-2.5">
                <div className="flex items-start gap-3">
                  {ep.cover_image_url ? (
                    <img
                      src={resolveMediaUrl(ep.cover_image_url)}
                      alt={ep.title}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Headphones className="h-6 w-6" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{ep.title}</h3>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          ep.is_published
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                        }`}
                      >
                        {ep.is_published ? 'Published' : 'Draft'}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {formatDuration(ep.duration)}
                      </span>
                    </div>
                  </div>
                </div>
                {ep.description && (
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{ep.description}</p>
                )}
                {Array.isArray(ep.category_tags) && ep.category_tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {ep.category_tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
                {ep.audio_file_url && (
                  <audio
                    controls
                    preload="none"
                    src={resolveMediaUrl(ep.audio_file_url)}
                    className="h-9 w-full"
                    aria-label={`Preview ${ep.title}`}
                  />
                )}
              </div>

              {canEdit && (
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-darkborder">
                  <button
                    type="button"
                    onClick={() => handleTogglePublished(ep)}
                    className="btn-secondary py-1 px-2.5 text-[11px]"
                  >
                    {ep.is_published ? (
                      <>
                        <EyeOff className="h-3 w-3" aria-hidden="true" /> Unpublish
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Publish
                      </>
                    )}
                  </button>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(ep)}
                      className="btn-secondary py-1 px-2 text-xs"
                      aria-label={`Edit ${ep.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ep)}
                      className="btn-secondary py-1 px-2 text-xs text-rose-600"
                      aria-label={`Delete ${ep.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
