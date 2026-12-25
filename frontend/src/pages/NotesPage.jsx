import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  NotebookPen,
  Plus,
  Search,
  Pin,
  Trash2,
  Save,
  Copy,
  BookOpen,
  Calendar,
  User as UserIcon,
  Loader2
} from 'lucide-react';
import api from '../services/api';
import { addToast } from '../store/slices/uiSlice';

const emptyNote = () => ({
  id: null,
  title: '',
  preacher: '',
  sermon_date: new Date().toISOString().slice(0, 10),
  scripture_ref: '',
  content: '',
  tags: '',
  is_pinned: false
});

export default function NotesPage() {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { user } = useSelector((state) => state.auth);

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(emptyNote());

  const fetchNotes = useCallback(
    async (q = '') => {
      if (!user) return;
      setLoading(true);
      try {
        const res = await api.get('/notes', { params: q ? { q } : {} });
        setNotes(Array.isArray(res.data?.notes) ? res.data.notes : []);
      } catch {
        dispatch(addToast({ type: 'error', message: 'Failed to load sermon notes.' }));
      } finally {
        setLoading(false);
      }
    },
    [dispatch, user]
  );

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // Pre-fill from Bible page ("Send to Sermon Notes")
  useEffect(() => {
    const ref = searchParams.get('ref');
    const quote = searchParams.get('quote');
    if (ref || quote) {
      setDraft({
        ...emptyNote(),
        title: ref ? `Notes on ${ref}` : 'Sermon Note',
        scripture_ref: ref || '',
        content: quote ? `${quote}\n\nMy reflection:\n` : ''
      });
    }
  }, [searchParams]);

  const handleSelectNote = (note) => {
    setDraft({
      id: note.id,
      title: note.title || '',
      preacher: note.preacher || '',
      sermon_date: note.sermon_date ? String(note.sermon_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
      scripture_ref: note.scripture_ref || '',
      content: note.content || '',
      tags: Array.isArray(note.tags) ? note.tags.join(', ') : '',
      is_pinned: Boolean(note.is_pinned)
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      dispatch(addToast({ type: 'info', message: 'Please enter a sermon title.' }));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim(),
        preacher: draft.preacher.trim(),
        sermon_date: draft.sermon_date,
        scripture_ref: draft.scripture_ref.trim(),
        content: draft.content,
        tags: draft.tags,
        is_pinned: draft.is_pinned
      };
      if (draft.id) {
        const res = await api.put(`/notes/${draft.id}`, payload);
        handleSelectNote(res.data.note);
        dispatch(addToast({ type: 'success', message: 'Sermon note updated.' }));
      } else {
        const res = await api.post('/notes', payload);
        handleSelectNote(res.data.note);
        dispatch(addToast({ type: 'success', message: 'Sermon note saved!' }));
      }
      fetchNotes(query);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not save note.' }));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this sermon note?')) return;
    try {
      await api.delete(`/notes/${id}`);
      if (draft.id === id) setDraft(emptyNote());
      fetchNotes(query);
      dispatch(addToast({ type: 'info', message: 'Note deleted.' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not delete note.' }));
    }
  };

  const handleTogglePin = async (note) => {
    try {
      await api.put(`/notes/${note.id}`, { is_pinned: !note.is_pinned });
      if (draft.id === note.id) setDraft((d) => ({ ...d, is_pinned: !note.is_pinned }));
      fetchNotes(query);
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update pin status.' }));
    }
  };

  const handleCopy = () => {
    const text = [
      draft.title,
      draft.preacher ? `Preacher: ${draft.preacher}` : '',
      draft.sermon_date ? `Date: ${draft.sermon_date}` : '',
      draft.scripture_ref ? `Scripture: ${draft.scripture_ref}` : '',
      '',
      draft.content
    ]
      .filter((line) => line !== undefined)
      .join('\n');
    navigator.clipboard?.writeText(text);
    dispatch(addToast({ type: 'success', message: 'Sermon note copied!' }));
  };

  if (!user) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center animate-fade-in-up">
        <NotebookPen className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-3 text-xl font-extrabold text-ink dark:text-white">Sermon Notes</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Sign in to take, pin, search, and sync your sermon notes safely across your phone and computer.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/login" className="btn-primary">Sign In</Link>
          <Link to="/register" className="btn-secondary">Create Account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
            <NotebookPen className="h-6 w-6 text-primary" aria-hidden="true" />
            Sermon Notes
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Take clean notes during Sunday service or Bible study.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDraft(emptyNote())}
          className="btn-primary py-2 text-xs sm:text-sm"
        >
          <Plus className="h-4 w-4" /> New Note
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Saved notes list */}
        <aside className="card p-4 lg:col-span-4 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchNotes(query);
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                fetchNotes(e.target.value);
              }}
              placeholder="Search notes, preacher, verse..."
              className="input pl-9 py-2"
            />
          </form>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : notes.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No sermon notes yet. Start writing your first note!
            </p>
          ) : (
            <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-xl border p-3 transition cursor-pointer ${
                    draft.id === n.id
                      ? 'border-primary bg-primary/5'
                      : 'border-slate-200 hover:border-primary/40 dark:border-darkborder'
                  }`}
                  onClick={() => handleSelectNote(n)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-bold text-ink dark:text-white line-clamp-1">{n.title}</h2>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePin(n);
                      }}
                      className={`shrink-0 rounded p-1 ${n.is_pinned ? 'text-accent' : 'text-slate-400 hover:text-primary'}`}
                      aria-label={n.is_pinned ? 'Unpin note' : 'Pin note'}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{n.content || 'No content yet...'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{String(n.sermon_date || '').slice(0, 10)}</span>
                    {n.scripture_ref && <span className="font-semibold text-primary">{n.scripture_ref}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Note editor */}
        <form onSubmit={handleSave} className="card p-4 sm:p-6 lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              {draft.id ? 'Editing Note' : 'New Sermon Note'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDraft((d) => ({ ...d, is_pinned: !d.is_pinned }))}
                className={draft.is_pinned ? 'btn-accent py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
              >
                <Pin className="h-3.5 w-3.5" />
                {draft.is_pinned ? 'Pinned' : 'Pin'}
              </button>
              <button type="button" onClick={handleCopy} className="btn-secondary py-1.5 text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              {draft.id && (
                <button
                  type="button"
                  onClick={() => handleDelete(draft.id)}
                  className="btn-secondary py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Sermon title (e.g. Walking in Peace)"
            className="input text-base font-bold"
            required
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <UserIcon className="h-3 w-3" /> Preacher
              </span>
              <input
                type="text"
                value={draft.preacher}
                onChange={(e) => setDraft({ ...draft, preacher: e.target.value })}
                placeholder="Pastor Alex"
                className="input py-2"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <Calendar className="h-3 w-3" /> Date
              </span>
              <input
                type="date"
                value={draft.sermon_date}
                onChange={(e) => setDraft({ ...draft, sermon_date: e.target.value })}
                className="input py-2"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <BookOpen className="h-3 w-3" /> Scripture Ref
              </span>
              <input
                type="text"
                value={draft.scripture_ref}
                onChange={(e) => setDraft({ ...draft, scripture_ref: e.target.value })}
                placeholder="John 14:27"
                className="input py-2"
              />
            </label>
          </div>

          <textarea
            rows={10}
            value={draft.content}
            onChange={(e) => setDraft({ ...draft, content: e.target.value })}
            placeholder="Start typing your sermon notes, key takeaways, and action points..."
            className="input resize-y leading-relaxed"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              placeholder="Tags (comma-separated: faith, prayer, grace)"
              className="input sm:max-w-xs py-2"
            />
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : draft.id ? 'Update Note' : 'Save Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
