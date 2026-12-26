import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Play, Pause, X, Music } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { togglePlayPause, setIsPlaying, stopTrack } from '../../store/slices/playerSlice';

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function GlobalAudioPlayer() {
  const dispatch = useDispatch();
  const { currentTrack, isPlaying } = useSelector((state) => state.player);
  const audioRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioSrc = currentTrack ? resolveMediaUrl(currentTrack.audioUrl) : '';

  // Load new track and sync playback state
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!currentTrack) {
      el.pause();
      el.removeAttribute('src');
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    if (el.getAttribute('data-track-id') !== String(currentTrack.id)) {
      el.src = audioSrc;
      el.setAttribute('data-track-id', String(currentTrack.id));
      el.load();
      setCurrentTime(0);
      setDuration(0);
    }

    if (isPlaying) {
      el.play().catch(() => {
        dispatch(setIsPlaying(false));
      });
    } else {
      el.pause();
    }
  }, [currentTrack, audioSrc, isPlaying, dispatch]);

  // Mobile / desktop lock-screen controls (Media Session API)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'RohiApp Audio',
        artist: currentTrack.artist || 'RohiApp',
        artwork: currentTrack.coverUrl
          ? [{ src: resolveMediaUrl(currentTrack.coverUrl), sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: '/rohi-logo.png', sizes: '512x512', type: 'image/png' }]
      });
      navigator.mediaSession.setActionHandler('play', () => dispatch(setIsPlaying(true)));
      navigator.mediaSession.setActionHandler('pause', () => dispatch(setIsPlaying(false)));
      navigator.mediaSession.setActionHandler('stop', () => dispatch(stopTrack()));
    } catch {
      // ignore if unsupported by browser
    }
  }, [currentTrack, dispatch]);

  const handleSeek = (e) => {
    const el = audioRef.current;
    const next = Number(e.target.value);
    if (el && Number.isFinite(next)) {
      el.currentTime = next;
      setCurrentTime(next);
    }
  };

  if (!currentTrack) {
    return <audio ref={audioRef} preload="metadata" className="hidden" />;
  }

  return (
    <>
      <audio
        ref={audioRef}
        preload="metadata"
        className="hidden"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onPlay={() => dispatch(setIsPlaying(true))}
        onPause={() => {
          if (currentTrack) dispatch(setIsPlaying(false));
        }}
        onEnded={() => dispatch(setIsPlaying(false))}
      />

      <aside
        className="fixed left-2 right-2 bottom-[66px] z-40 rounded-2xl border border-[#DCE8DE] bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-darkborder dark:bg-darkcard/95 lg:bottom-4 lg:left-auto lg:right-4 lg:w-[420px]"
        aria-label="Background audio player"
      >
        <div className="flex items-center gap-3">
          {currentTrack.coverUrl ? (
            <img
              src={resolveMediaUrl(currentTrack.coverUrl)}
              alt={currentTrack.title}
              className="h-11 w-11 shrink-0 rounded-xl object-cover"
            />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Music className="h-5 w-5" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold text-ink dark:text-white">
              {currentTrack.title}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {currentTrack.artist || 'RohiApp'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => dispatch(togglePlayPause())}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-sm transition hover:bg-secondary"
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => dispatch(stopTrack())}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Close audio player"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-2 text-[10px] font-medium text-slate-500">
          <span className="w-8 text-right tabular-nums">{formatTime(currentTime)}</span>
          <input
            type="range"
            min="0"
            max={duration || 1}
            step="0.5"
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeek}
            aria-label="Seek audio position"
            className="h-1.5 flex-1 cursor-pointer accent-primary"
          />
          <span className="w-8 tabular-nums">{formatTime(duration)}</span>
        </div>
      </aside>
    </>
  );
}
