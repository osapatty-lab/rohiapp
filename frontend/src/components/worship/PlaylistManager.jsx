import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ListMusic, Plus, Trash2 } from 'lucide-react';
import { createPlaylist, removeSongFromPlaylist } from '../../store/slices/worshipSlice';
import { addToast } from '../../store/slices/uiSlice';

export default function PlaylistManager() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { playlists } = useSelector((state) => state.worship);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to create custom playlists.' }));
      return;
    }
    if (!name.trim()) return;
    await dispatch(createPlaylist({ name: name.trim(), description: description.trim() }));
    setName('');
    setDescription('');
    dispatch(addToast({ type: 'success', message: 'Playlist created!' }));
  };

  return (
    <section className="card p-5" aria-label="Sermon playlists">
      <div className="mb-4 flex items-center gap-2">
        <ListMusic className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="text-base font-bold text-ink dark:text-white">Sermon Playlist</h2>
      </div>

      <form onSubmit={handleCreate} className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New sermon playlist name..."
          className="input py-2 text-sm"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description (optional)"
          className="input py-2 text-sm"
        />
        <button type="submit" disabled={!name.trim()} className="btn-primary py-2 text-sm">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create
        </button>
      </form>

      {!user ? (
        <p className="text-sm text-slate-500">Sign in to build and sync sermon playlists.</p>
      ) : playlists.length === 0 ? (
        <p className="text-sm text-slate-500">No sermon playlists yet. Create your first one above!</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {playlists.map((pl) => (
            <div key={pl.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="text-sm font-bold text-ink dark:text-white">{pl.name}</h3>
              {pl.description && <p className="mt-0.5 text-xs text-slate-500">{pl.description}</p>}
              <ul className="mt-3 space-y-1.5">
                {pl.songs?.length ? (
                  pl.songs.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-800/60"
                    >
                      <span className="truncate font-medium">
                        {s.title} <span className="text-slate-400">— {s.artist}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => dispatch(removeSongFromPlaylist({ playlistId: pl.id, songId: s.id }))}
                        className="text-slate-400 hover:text-rose-500"
                        aria-label={`Remove ${s.title} from ${pl.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="text-xs text-slate-400">No songs added yet.</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
