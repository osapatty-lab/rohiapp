import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Music, Sparkles } from 'lucide-react';
import { fetchWorshipSongs, fetchPlaylists, addSongToPlaylist } from '../store/slices/worshipSlice';
import { addToast } from '../store/slices/uiSlice';
import { getOfflineSongs, saveSongOffline, removeSongOffline } from '../services/offlineStorage';
import SongCard from '../components/worship/SongCard';
import PlaylistManager from '../components/worship/PlaylistManager';

const STYLES = ['All', 'Contemporary', 'Acoustic', 'Lo-Fi Worship', 'Gospel', 'Hymns'];

export default function WorshipPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { songs, recommended, playlists } = useSelector((state) => state.worship);
  const [style, setStyle] = useState('All');
  const [currentSong, setCurrentSong] = useState(null);
  const [offlineIds, setOfflineIds] = useState([]);
  const audioRef = useRef(null);

  useEffect(() => {
    dispatch(fetchWorshipSongs(style));
  }, [dispatch, style]);

  useEffect(() => {
    if (user) dispatch(fetchPlaylists());
    setOfflineIds(getOfflineSongs().map((s) => s.id));
  }, [dispatch, user]);

  const handlePlayToggle = (song) => {
    if (currentSong?.id === song.id) {
      audioRef.current?.pause();
      setCurrentSong(null);
    } else {
      setCurrentSong(song);
      setTimeout(() => {
        audioRef.current?.play().catch(() => {});
      }, 50);
    }
  };

  const handleToggleOffline = async (song) => {
    if (offlineIds.includes(song.id)) {
      removeSongOffline(song.id);
      setOfflineIds((prev) => prev.filter((id) => id !== song.id));
      dispatch(addToast({ type: 'info', message: `Removed "${song.title}" from offline downloads.` }));
    } else {
      await saveSongOffline(song);
      setOfflineIds((prev) => [...prev, song.id]);
      dispatch(addToast({ type: 'success', message: `"${song.title}" saved for offline listening!` }));
    }
  };

  const handleAddToPlaylist = async (playlistId, song) => {
    await dispatch(addSongToPlaylist({ playlistId, song }));
    dispatch(addToast({ type: 'success', message: `Added "${song.title}" to playlist.` }));
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
            <Music className="h-6 w-6 text-primary" aria-hidden="true" />
            Worship Library
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Stream on Spotify or Apple Music, download for offline listening, and build custom playlists.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STYLES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                style === s
                  ? 'bg-primary text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-primary dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Active Mini Audio Player */}
      {currentSong && (
        <div className="card flex flex-col items-center gap-3 border-primary/40 bg-primary/5 p-4 sm:flex-row">
          <div className="flex-1">
            <p className="text-xs font-bold uppercase text-primary">Now Playing</p>
            <p className="text-sm font-bold text-ink dark:text-white">
              {currentSong.title} &middot; <span className="font-normal text-slate-500">{currentSong.artist}</span>
            </p>
          </div>
          <audio ref={audioRef} controls src={currentSong.audio_url} className="w-full sm:w-80" />
        </div>
      )}

      {/* Recommended Section */}
      {style === 'All' && recommended.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-accent">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Recommended For You
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {recommended.slice(0, 4).map((song) => (
              <SongCard
                key={`rec-${song.id}`}
                song={song}
                isPlaying={currentSong?.id === song.id}
                isOffline={offlineIds.includes(song.id)}
                playlists={playlists}
                onPlayToggle={handlePlayToggle}
                onToggleOffline={handleToggleOffline}
                onAddToPlaylist={handleAddToPlaylist}
              />
            ))}
          </div>
        </section>
      )}

      {/* All Songs */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          {style === 'All' ? 'All Worship Songs' : `${style} Tracks`}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {songs.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              isPlaying={currentSong?.id === song.id}
              isOffline={offlineIds.includes(song.id)}
              playlists={playlists}
              onPlayToggle={handlePlayToggle}
              onToggleOffline={handleToggleOffline}
              onAddToPlaylist={handleAddToPlaylist}
            />
          ))}
        </div>
      </section>

      <PlaylistManager />
    </div>
  );
}
