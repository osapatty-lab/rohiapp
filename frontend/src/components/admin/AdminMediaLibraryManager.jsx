import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Music, Video, Upload, Plus, Pencil, Trash2 } from 'lucide-react';
import { resolveMediaUrl, getYouTubeEmbedUrl } from '../../services/api';
import { uploadAdminFile } from '../../services/uploadService';
import UploadProgressBar from '../common/UploadProgressBar';
import {
  createAdminWorshipSong,
  updateAdminWorshipSong,
  deleteAdminWorshipSong
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const STYLES = ['Local', 'Contemporary', 'Gospel', 'Jazz', 'Afro Gospel', 'Sermon'];

const emptyForm = {
  title: '',
  artist: '',
  worship_style: 'Gospel',
  duration_seconds: 0,
  audio_url: '',
  video_url: '',
  cover_url: '',
  is_recommended: true
};

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AdminMediaLibraryManager({ songs = [], canEdit = true }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [uploadingField, setUploadingField] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const abortRef = useRef(null);

  const detectDuration = (file, kind) => {
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    const src = URL.createObjectURL(file);
    el.src = src;
    el.onloadedmetadata = () => {
      const secs = Math.round(el.duration || 0);
      if (secs > 0) setForm((prev) => ({ ...prev, duration_seconds: secs }));
      URL.revokeObjectURL(src);
    };
  };

  const handleUpload = async (field, file, kind) => {
    if (!file) return;
    if (kind === 'audio' || kind === 'video') detectDuration(file, kind);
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
    if (!form.audio_url && !form.video_url) {
      dispatch(addToast({ type: 'error', message: 'Please upload or enter an audio or video file.' }));
      return;
    }
    const payload = {
      ...form,
      duration_seconds: Number(form.duration_seconds) || 0,
      audio_url: form.audio_url || null,
      video_url: form.video_url || null,
      cover_url: form.cover_url || null
    };
    const res = editingId
      ? await dispatch(updateAdminWorshipSong({ id: editingId, data: payload }))
      : await dispatch(createAdminWorshipSong(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingId ? 'Media item updated.' : 'Music/video published to library!' }));
      setForm(emptyForm);
      setEditingId(null);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save media item.' }));
    }
  };

  const handleEdit = (s) => {
    setEditingId(s.id);
    setForm({
      title: s.title || '',
      artist: s.artist || '',
      worship_style: s.worship_style || 'Gospel',
      duration_seconds: s.duration_seconds || 0,
      audio_url: s.audio_url || '',
      video_url: s.video_url || '',
      cover_url: s.cover_url || '',
      is_recommended: Boolean(s.is_recommended)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete "${s.title}" from the library?`)) return;
    const res = await dispatch(deleteAdminWorshipSong(s.id));
    if (deleteAdminWorshipSong.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Media item deleted.' }));
    }
  };

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
              {editingId ? `Edit Media #${editingId}` : 'Upload Music or Video'}
            </h2>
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

          <div className="grid gap-4 md:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Track or video title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
            />
            <input
              type="text"
              placeholder="Artist / Speaker"
              value={form.artist}
              onChange={(e) => setForm({ ...form, artist: e.target.value })}
              className="input"
            />
            <select
              value={form.worship_style}
              onChange={(e) => setForm({ ...form, worship_style: e.target.value })}
              className="input"
            >
              {STYLES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Music className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Audio File or Direct Link (MP3, WAV, OGG, or URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste audio URL (https://...) or upload file"
                  value={form.audio_url}
                  onChange={(e) => setForm({ ...form, audio_url: e.target.value })}
                  className="input"
                />
                <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingField === 'audio_url' ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept=".mp3,.wav,.ogg,.m4a,.aac,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac"
                    className="hidden"
                    disabled={Boolean(uploadingField)}
                    onChange={(e) => {
                      handleUpload('audio_url', e.target.files?.[0], 'audio');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Video className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Video File or Link (MP4, WebM, or YouTube URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste MP4 or YouTube link, or upload file"
                  value={form.video_url}
                  onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                  className="input"
                />
                <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingField === 'video_url' ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept=".mp4,.webm,video/mp4,video/webm"
                    className="hidden"
                    disabled={Boolean(uploadingField)}
                    onChange={(e) => {
                      handleUpload('video_url', e.target.files?.[0], 'video');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Cover art image URL (optional)"
                value={form.cover_url}
                onChange={(e) => setForm({ ...form, cover_url: e.target.value })}
                className="input"
              />
              <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploadingField === 'cover_url' ? '...' : 'Cover'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={Boolean(uploadingField)}
                  onChange={(e) => {
                    handleUpload('cover_url', e.target.files?.[0], 'image');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <input
              type="number"
              min="0"
              placeholder="Duration (seconds — auto-detected)"
              value={form.duration_seconds}
              onChange={(e) => setForm({ ...form, duration_seconds: e.target.value })}
              className="input"
            />
          </div>

          <UploadProgressBar
            progress={uploadProgress}
            onCancel={() => abortRef.current?.abort()}
          />

          {(form.audio_url || form.video_url) && (
            <div className="grid gap-3 rounded-xl bg-surface p-3 dark:bg-darkbg md:grid-cols-2">
              {form.audio_url && (
                <audio controls preload="metadata" src={resolveMediaUrl(form.audio_url)} className="w-full" />
              )}
              {form.video_url &&
                (getYouTubeEmbedUrl(form.video_url) ? (
                  <iframe
                    src={getYouTubeEmbedUrl(form.video_url)}
                    title="Video preview"
                    className="aspect-video w-full rounded-lg border-0 bg-slate-950"
                    allowFullScreen
                  />
                ) : (
                  <video controls preload="metadata" src={resolveMediaUrl(form.video_url)} className="aspect-video w-full rounded-lg bg-slate-950" />
                ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_recommended}
                onChange={(e) => setForm({ ...form, is_recommended: e.target.checked })}
                className="rounded border-slate-300 text-primary"
              />
              Feature in Recommended section
            </label>
            <button type="submit" className="btn-primary">
              {editingId ? 'Update Media' : 'Publish to Library'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {songs.map((s) => (
          <div key={s.id} className="card space-y-3 p-4">
            <div className="flex items-start gap-3">
              {s.cover_url ? (
                <img src={resolveMediaUrl(s.cover_url)} alt={s.title} className="h-12 w-12 rounded-lg object-cover shrink-0" />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {s.video_url ? <Video className="h-5 w-5" /> : <Music className="h-5 w-5" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-ink dark:text-white">{s.title}</h3>
                <p className="truncate text-xs text-slate-500">{s.artist}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{s.worship_style}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {formatDuration(s.duration_seconds)}
                  </span>
                  {s.video_url && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-amber-800 dark:text-amber-200">Video</span>
                  )}
                </div>
              </div>
            </div>
            {s.audio_url && (
              <audio controls preload="none" src={resolveMediaUrl(s.audio_url)} className="w-full h-9" />
            )}
            {s.video_url &&
              (getYouTubeEmbedUrl(s.video_url) ? (
                <iframe
                  src={getYouTubeEmbedUrl(s.video_url)}
                  title={s.title}
                  loading="lazy"
                  className="aspect-video w-full rounded-lg border-0 bg-slate-950"
                  allowFullScreen
                />
              ) : (
                <video controls preload="metadata" src={resolveMediaUrl(s.video_url)} className="aspect-video w-full rounded-lg bg-slate-950" />
              ))}
            {canEdit && (
              <div className="flex justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-darkborder">
                <button type="button" onClick={() => handleEdit(s)} className="btn-secondary py-1 px-2 text-xs" aria-label={`Edit ${s.title}`}>
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => handleDelete(s)} className="btn-secondary py-1 px-2 text-xs text-rose-600" aria-label={`Delete ${s.title}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
