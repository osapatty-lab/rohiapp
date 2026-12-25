import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Music, Sparkles, Radio, ExternalLink } from 'lucide-react';
import api, { resolveMediaUrl, normalizeHref, isInternalRoute } from '../services/api';
import { fetchWorshipSongs, fetchPlaylists, addSongToPlaylist } from '../store/slices/worshipSlice';
import { addToast } from '../store/slices/uiSlice';
import { getOfflineSongs, saveSongOffline, removeSongOffline } from '../services/offlineStorage';
import SongCard from '../components/worship/SongCard';
import PlaylistManager from '../components/worship/PlaylistManager';

const STYLES = ['All', 'Local', 'Contemporary', 'Gospel', 'Jazz', 'Afro Gospel', 'Sermon'];

export default function WorshipPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { songs, recommended, playlists } = useSelector((state) => state.worship);
  const [style, setStyle] = useState('All');
  const [currentSong, setCurrentSong] = useState(null);
  const [offlineIds, setOfflineIds] = useState([]);
  const [media, setMedia] = useState({ platforms: [], episodes: [] });
  const audioRef = useRef(null);

  useEffect(() => {
    dispatch(fetchWorshipSongs(style));
  }, [dispatch, style]);

  useEffect(() => {
    if (user) dispatch(fetchPlaylists());
    setOfflineIds(getOfflineSongs().map((s) => s.id));
    api
      .get('/public/media')
      .then((res) =>
        setMedia({
          platforms: Array.isArray(res.data?.platforms) ? res.data.platforms : [],
          episodes: Array.isArray(res.data?.episodes) ? res.data.episodes : []
        })
      )
      .catch(() => {});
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
            Listen to uplifting music and sermons, save tracks for offline listening, and build playlists.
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

      {/* Active Mini Audio / Video Player */}
      {currentSong && (
        <div className="card space-y-3 border-primary/40 bg-primary/5 p-4">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="flex-1">
              <p className="text-xs font-bold uppercase text-primary">Now Playing</p>
              <p className="text-sm font-bold text-ink dark:text-white">
                {currentSong.title} &middot; <span className="font-normal text-slate-500">{currentSong.artist}</span>
              </p>
            </div>
            {currentSong.audio_url && (
              <audio ref={audioRef} controls src={resolveMediaUrl(currentSong.audio_url)} className="w-full sm:w-80" />
            )}
          </div>
          {currentSong.video_url && (
            <video
              controls
              preload="metadata"
              src={resolveMediaUrl(currentSong.video_url)}
              className="aspect-video w-full max-w-xl rounded-xl bg-slate-950"
              aria-label={`Video for ${currentSong.title}`}
            />
          )}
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

      {/* Published Podcast Episodes */}
      {media.episodes.length > 0 && (
        <section className="space-y-3" aria-label="Podcast episodes">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-primary">
            <Radio className="h-4 w-4" aria-hidden="true" />
            Podcast Episodes
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {media.episodes.map((ep) => (
              <div key={ep.id} className="card space-y-3 p-4">
                <div className="flex items-start gap-3">
                  {ep.cover_image_url && (
                    <img
                      src={ep.cover_image_url}
                      alt={ep.title}
                      className="h-14 w-14 rounded-xl object-cover shrink-0"
                    />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-ink dark:text-white">{ep.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{ep.description}</p>
                  </div>
                </div>
                <audio controls preload="metadata" className="w-full" aria-label={`Podcast episode ${ep.title}`}>
                  <source src={resolveMediaUrl(ep.audio_file_url)} type="audio/mpeg" />
                </audio>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Media Platforms */}
      {media.platforms.length > 0 && (
        <section className="space-y-3" aria-label="Media platforms">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Connect &amp; Watch
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {media.platforms.map((p) => {
              const targetUrl = normalizeHref(p.platform_url);
              const isInternal = isInternalRoute(targetUrl);
              const content = (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase text-primary">{p.platform_name}</p>
                    <p className="truncate text-xs text-slate-500">{p.metadata?.title || 'Open channel'}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                </>
              );
              return isInternal ? (
                <Link
                  key={p.id}
                  to={targetUrl}
                  className="card flex items-center justify-between gap-2 p-4 transition hover:border-primary"
                >
                  {content}
                </Link>
              ) : (
                <a
                  key={p.id}
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="card flex items-center justify-between gap-2 p-4 transition hover:border-primary"
                >
                  {content}
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
