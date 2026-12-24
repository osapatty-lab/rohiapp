import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Pencil, Trash2, Upload, Radio, Link2, Code2, Globe } from 'lucide-react';
import api from '../../services/api';
import {
  createMediaPlatform,
  updateMediaPlatform,
  deleteMediaPlatform,
  createPodcastEpisode,
  updatePodcastEpisode,
  deletePodcastEpisode,
  createSocialLink,
  updateSocialLink,
  deleteSocialLink
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

function generateEmbedCode(platform, url) {
  if (!url) return '';
  if (platform === 'youtube') {
    const listMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (listMatch) {
      return `<iframe width="560" height="315" src="https://www.youtube.com/embed/videoseries?list=${listMatch[1]}" title="YouTube playlist" frameborder="0" allowfullscreen></iframe>`;
    }
    const vidMatch = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    if (vidMatch) {
      return `<iframe width="560" height="315" src="https://www.youtube.com/embed/${vidMatch[1]}" title="YouTube video" frameborder="0" allowfullscreen></iframe>`;
    }
  }
  if (platform === 'facebook') {
    return `<iframe src="https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(url)}&tabs=timeline" width="340" height="500" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true"></iframe>`;
  }
  if (platform === 'instagram') {
    return `<blockquote class="instagram-media" data-instgrm-permalink="${url}" data-instgrm-version="14"></blockquote>`;
  }
  return '';
}

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AdminSocialMediaManager({
  platforms = [],
  episodes = [],
  links = [],
  canEdit = true
}) {
  const dispatch = useDispatch();
  const [section, setSection] = useState('platforms');

  // Platform form state
  const [pForm, setPForm] = useState({
    platform_name: 'youtube',
    platform_url: '',
    embed_code: '',
    is_active: true,
    metadata: { title: '', description: '', category_tags: '', cover_art: '', hashtags: '', privacy: 'public', schedule: '' }
  });
  const [editingPlatformId, setEditingPlatformId] = useState(null);

  // Podcast episode form state
  const [epForm, setEpForm] = useState({
    title: '',
    description: '',
    audio_file_url: '',
    cover_image_url: '',
    category_tags: '',
    duration: 0,
    publish_date: '',
    is_published: false
  });
  const [editingEpId, setEditingEpId] = useState(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Social link form state
  const [lForm, setLForm] = useState({
    platform_name: 'youtube',
    url: '',
    icon_class: 'fab fa-youtube',
    display_order: 0,
    is_active: true
  });
  const [editingLinkId, setEditingLinkId] = useState(null);

  const detectAudioDuration = (fileOrUrl) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const isBlob = fileOrUrl instanceof File;
    const src = isBlob ? URL.createObjectURL(fileOrUrl) : fileOrUrl;
    audio.src = src;
    audio.onloadedmetadata = () => {
      const secs = Math.round(audio.duration || 0);
      if (secs > 0) setEpForm((prev) => ({ ...prev, duration: secs }));
      if (isBlob) URL.revokeObjectURL(src);
    };
  };

  const handleAudioUpload = async (file) => {
    if (!file) return;
    detectAudioDuration(file);
    setUploadingAudio(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/admin/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setEpForm((prev) => ({ ...prev, audio_file_url: res.data.url }));
      dispatch(addToast({ type: 'success', message: `${file.name} uploaded.` }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Audio upload failed.' }));
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSavePlatform = async (e) => {
    e.preventDefault();
    const payload = {
      platform_name: pForm.platform_name,
      platform_url: pForm.platform_url,
      embed_code: pForm.embed_code,
      is_active: pForm.is_active,
      metadata: {
        ...pForm.metadata,
        category_tags: typeof pForm.metadata.category_tags === 'string'
          ? pForm.metadata.category_tags.split(',').map((t) => t.trim()).filter(Boolean)
          : pForm.metadata.category_tags,
        hashtags: typeof pForm.metadata.hashtags === 'string'
          ? pForm.metadata.hashtags.split(',').map((t) => t.trim()).filter(Boolean)
          : pForm.metadata.hashtags
      }
    };
    const res = editingPlatformId
      ? await dispatch(updateMediaPlatform({ id: editingPlatformId, data: payload }))
      : await dispatch(createMediaPlatform(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingPlatformId ? 'Platform updated.' : 'Platform added.' }));
      setEditingPlatformId(null);
      setPForm({
        platform_name: 'youtube',
        platform_url: '',
        embed_code: '',
        is_active: true,
        metadata: { title: '', description: '', category_tags: '', cover_art: '', hashtags: '', privacy: 'public', schedule: '' }
      });
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save platform.' }));
    }
  };

  const handleSaveEpisode = async (e) => {
    e.preventDefault();
    const payload = {
      ...epForm,
      duration: Number(epForm.duration) || 0,
      publish_date: epForm.publish_date ? new Date(epForm.publish_date).toISOString() : null,
      category_tags: epForm.category_tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    const res = editingEpId
      ? await dispatch(updatePodcastEpisode({ id: editingEpId, data: payload }))
      : await dispatch(createPodcastEpisode(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingEpId ? 'Episode updated.' : 'Episode created.' }));
      setEditingEpId(null);
      setEpForm({
        title: '',
        description: '',
        audio_file_url: '',
        cover_image_url: '',
        category_tags: '',
        duration: 0,
        publish_date: '',
        is_published: false
      });
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save episode.' }));
    }
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    const payload = { ...lForm, display_order: Number(lForm.display_order) || 0 };
    const res = editingLinkId
      ? await dispatch(updateSocialLink({ id: editingLinkId, data: payload }))
      : await dispatch(createSocialLink(payload));

    if (res.meta.requestStatus === 'fulfilled') {
      dispatch(addToast({ type: 'success', message: editingLinkId ? 'Social link updated.' : 'Social link added.' }));
      setEditingLinkId(null);
      setLForm({ platform_name: 'youtube', url: '', icon_class: 'fab fa-youtube', display_order: 0, is_active: true });
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save link.' }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'platforms', label: 'Media Platforms', icon: Globe },
          { id: 'podcasts', label: 'Podcast Episodes', icon: Radio },
          { id: 'links', label: 'Social Links', icon: Link2 }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={section === id ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {/* MEDIA PLATFORMS */}
      {section === 'platforms' && (
        <div className="space-y-6">
          {canEdit && (
            <form onSubmit={handleSavePlatform} className="card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <Plus className="h-4 w-4 text-primary" />
                  {editingPlatformId ? `Edit Platform #${editingPlatformId}` : 'Add Media Platform'}
                </h2>
                {editingPlatformId && (
                  <button type="button" onClick={() => setEditingPlatformId(null)} className="btn-secondary py-1 text-xs">Cancel</button>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <select value={pForm.platform_name} onChange={(e) => setPForm({ ...pForm, platform_name: e.target.value })} className="input">
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook</option>
                  <option value="instagram">Instagram</option>
                  <option value="podcast">Podcast RSS</option>
                </select>
                <input type="url" required placeholder="Platform / RSS URL" value={pForm.platform_url} onChange={(e) => setPForm({ ...pForm, platform_url: e.target.value })} className="input md:col-span-2" />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <input type="text" placeholder="Title / Label" value={pForm.metadata.title || ''} onChange={(e) => setPForm({ ...pForm, metadata: { ...pForm.metadata, title: e.target.value } })} className="input" />
                <input type="text" placeholder="Category tags (comma-separated)" value={pForm.metadata.category_tags || ''} onChange={(e) => setPForm({ ...pForm, metadata: { ...pForm.metadata, category_tags: e.target.value } })} className="input" />
                <input type="text" placeholder="Hashtags (e.g. #RohiApp,#Faith)" value={pForm.metadata.hashtags || ''} onChange={(e) => setPForm({ ...pForm, metadata: { ...pForm.metadata, hashtags: e.target.value } })} className="input" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-500">Embed Code</label>
                  <button
                    type="button"
                    onClick={() => setPForm({ ...pForm, embed_code: generateEmbedCode(pForm.platform_name, pForm.platform_url) })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <Code2 className="h-3.5 w-3.5" /> Auto-generate embed
                  </button>
                </div>
                <textarea rows={3} placeholder="<iframe>...</iframe>" value={pForm.embed_code} onChange={(e) => setPForm({ ...pForm, embed_code: e.target.value })} className="input font-mono text-xs" />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={pForm.is_active} onChange={(e) => setPForm({ ...pForm, is_active: e.target.checked })} className="rounded border-slate-300 text-primary" />
                  Active
                </label>
                <button type="submit" className="btn-primary">{editingPlatformId ? 'Update Platform' : 'Save Platform'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {platforms.map((p) => (
              <div key={p.id} className="card p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold uppercase text-primary">{p.platform_name}</span>
                  <span className={`text-xs font-bold ${p.is_active ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {p.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="truncate text-sm font-semibold">{p.metadata?.title || p.platform_url}</p>
                <a href={p.platform_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-primary hover:underline">
                  {p.platform_url}
                </a>
                {canEdit && (
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => dispatch(updateMediaPlatform({ id: p.id, data: { is_active: !p.is_active } }))}
                      className="btn-secondary py-1 text-xs"
                    >
                      {p.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlatformId(p.id);
                        setPForm({
                          platform_name: p.platform_name,
                          platform_url: p.platform_url,
                          embed_code: p.embed_code || '',
                          is_active: Boolean(p.is_active),
                          metadata: {
                            title: p.metadata?.title || '',
                            description: p.metadata?.description || '',
                            category_tags: Array.isArray(p.metadata?.category_tags) ? p.metadata.category_tags.join(', ') : '',
                            cover_art: p.metadata?.cover_art || '',
                            hashtags: Array.isArray(p.metadata?.hashtags) ? p.metadata.hashtags.join(', ') : '',
                            privacy: p.metadata?.privacy || 'public',
                            schedule: p.metadata?.schedule || ''
                          }
                        });
                      }}
                      className="btn-secondary py-1 px-2 text-xs"
                      aria-label="Edit platform"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => window.confirm('Delete platform?') && dispatch(deleteMediaPlatform(p.id))}
                      className="btn-secondary py-1 px-2 text-xs text-rose-600"
                      aria-label="Delete platform"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PODCAST EPISODES */}
      {section === 'podcasts' && (
        <div className="space-y-6">
          {canEdit && (
            <form onSubmit={handleSaveEpisode} className="card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <Plus className="h-4 w-4 text-primary" />
                  {editingEpId ? `Edit Episode #${editingEpId}` : 'Add Podcast Episode'}
                </h2>
                {editingEpId && (
                  <button type="button" onClick={() => setEditingEpId(null)} className="btn-secondary py-1 text-xs">Cancel</button>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <input type="text" required placeholder="Episode title" value={epForm.title} onChange={(e) => setEpForm({ ...epForm, title: e.target.value })} className="input" />
                <input type="text" placeholder="Category tags (comma-separated)" value={epForm.category_tags} onChange={(e) => setEpForm({ ...epForm, category_tags: e.target.value })} className="input" />
              </div>
              <textarea rows={2} placeholder="Episode description..." value={epForm.description} onChange={(e) => setEpForm({ ...epForm, description: e.target.value })} className="input" />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex gap-2">
                  <input type="text" required placeholder="Audio file URL (auto-detects duration)" value={epForm.audio_file_url} onChange={(e) => setEpForm({ ...epForm, audio_file_url: e.target.value })} onBlur={(e) => e.target.value && detectAudioDuration(e.target.value)} className="input" />
                  <label className="btn-secondary shrink-0 cursor-pointer px-3 text-xs">
                    <Upload className="h-4 w-4" />
                    {uploadingAudio ? '...' : 'Audio'}
                    <input type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" className="hidden" onChange={(e) => handleAudioUpload(e.target.files?.[0])} />
                  </label>
                </div>
                <input type="text" placeholder="Cover art URL" value={epForm.cover_image_url} onChange={(e) => setEpForm({ ...epForm, cover_image_url: e.target.value })} className="input" />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Duration (seconds — auto-detected on upload)</label>
                  <input type="number" min="0" value={epForm.duration} onChange={(e) => setEpForm({ ...epForm, duration: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Publish Schedule</label>
                  <input type="datetime-local" value={epForm.publish_date} onChange={(e) => setEpForm({ ...epForm, publish_date: e.target.value })} className="input" />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={epForm.is_published} onChange={(e) => setEpForm({ ...epForm, is_published: e.target.checked })} className="rounded border-slate-300 text-primary" />
                  Published
                </label>
                <button type="submit" className="btn-primary">{editingEpId ? 'Update Episode' : 'Save Episode'}</button>
              </div>
            </form>
          )}

          <div className="card overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Duration</th>
                  <th className="py-2 pr-4">Publish Date</th>
                  <th className="py-2 pr-4">Status</th>
                  {canEdit && <th className="py-2">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {episodes.map((ep) => (
                  <tr key={ep.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-4 font-semibold">{ep.title}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{formatDuration(ep.duration)}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{ep.publish_date ? new Date(ep.publish_date).toLocaleDateString() : '—'}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ep.is_published ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {ep.is_published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-2.5 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEpId(ep.id);
                            setEpForm({
                              title: ep.title,
                              description: ep.description || '',
                              audio_file_url: ep.audio_file_url || '',
                              cover_image_url: ep.cover_image_url || '',
                              category_tags: Array.isArray(ep.category_tags) ? ep.category_tags.join(', ') : '',
                              duration: ep.duration || 0,
                              publish_date: ep.publish_date ? new Date(ep.publish_date).toISOString().slice(0, 16) : '',
                              is_published: Boolean(ep.is_published)
                            });
                          }}
                          className="btn-secondary py-1 px-2 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => window.confirm('Delete episode?') && dispatch(deletePodcastEpisode(ep.id))}
                          className="btn-secondary py-1 px-2 text-xs text-rose-600"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SOCIAL LINKS */}
      {section === 'links' && (
        <div className="space-y-6">
          {canEdit && (
            <form onSubmit={handleSaveLink} className="card space-y-4 p-6">
              <h2 className="text-base font-bold">{editingLinkId ? `Edit Social Link #${editingLinkId}` : 'Add Social Link'}</h2>
              <div className="grid gap-4 md:grid-cols-4">
                <select value={lForm.platform_name} onChange={(e) => setLForm({ ...lForm, platform_name: e.target.value })} className="input">
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook</option>
                  <option value="instagram">Instagram</option>
                  <option value="twitter">Twitter / X</option>
                </select>
                <input type="url" required placeholder="Profile URL" value={lForm.url} onChange={(e) => setLForm({ ...lForm, url: e.target.value })} className="input md:col-span-2" />
                <input type="number" placeholder="Order" value={lForm.display_order} onChange={(e) => setLForm({ ...lForm, display_order: e.target.value })} className="input" />
              </div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={lForm.is_active} onChange={(e) => setLForm({ ...lForm, is_active: e.target.checked })} className="rounded border-slate-300 text-primary" />
                  Active
                </label>
                <button type="submit" className="btn-primary">{editingLinkId ? 'Update Link' : 'Add Link'}</button>
              </div>
            </form>
          )}
          <div className="card overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Platform</th>
                  <th className="py-2 pr-4">URL</th>
                  <th className="py-2 pr-4">Status</th>
                  {canEdit && <th className="py-2">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-4">{l.display_order}</td>
                    <td className="py-2.5 pr-4 font-bold uppercase text-primary">{l.platform_name}</td>
                    <td className="py-2.5 pr-4 truncate max-w-xs"><a href={l.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">{l.url}</a></td>
                    <td className="py-2.5 pr-4">{l.is_active ? 'Active' : 'Inactive'}</td>
                    {canEdit && (
                      <td className="py-2.5 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLinkId(l.id);
                            setLForm({ platform_name: l.platform_name, url: l.url, icon_class: l.icon_class || '', display_order: l.display_order || 0, is_active: Boolean(l.is_active) });
                          }}
                          className="btn-secondary py-1 px-2 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => window.confirm('Delete link?') && dispatch(deleteSocialLink(l.id))}
                          className="btn-secondary py-1 px-2 text-xs text-rose-600"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
