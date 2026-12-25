import React from 'react';
import { Play, Pause, Download, Check, ExternalLink, ListPlus } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function SongCard({
  song,
  isPlaying,
  isOffline,
  playlists = [],
  onPlayToggle,
  onToggleOffline,
  onAddToPlaylist
}) {
  return (
    <article className="card flex flex-col gap-3 p-4 transition hover:shadow-md">
      <div className="flex items-center gap-3">
        <img
          src={resolveMediaUrl(song.cover_url) || `https://picsum.photos/seed/ff${song.id}/160/160`}
          alt={`${song.title} cover art`}
          className="h-14 w-14 rounded-xl object-cover"
          loading="lazy"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold text-ink dark:text-white">{song.title}</h3>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{song.artist}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
              {song.worship_style}
            </span>
            <span className="text-[11px] text-slate-400">{formatDuration(song.duration_seconds)}</span>
            {song.video_url && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                Video
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onPlayToggle(song)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:bg-secondary"
          aria-label={isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {song.spotify_url && (
            <a
              href={song.spotify_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              Spotify <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {song.apple_music_url && (
            <a
              href={song.apple_music_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
            >
              Apple Music <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {playlists.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onAddToPlaylist(Number(e.target.value), song);
                  e.target.value = '';
                }
              }}
              aria-label={`Add ${song.title} to playlist`}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">+ Playlist</option>
              {playlists.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onToggleOffline(song)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              isOffline
                ? 'bg-primary text-white'
                : 'border border-slate-200 text-slate-600 hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-300'
            }`}
            aria-label={isOffline ? 'Remove offline copy' : 'Download for offline listening'}
          >
            {isOffline ? <Check className="h-3 w-3" /> : <Download className="h-3 w-3" />}
            {isOffline ? 'Offline' : 'Save'}
          </button>
        </div>
      </div>
    </article>
  );
}
