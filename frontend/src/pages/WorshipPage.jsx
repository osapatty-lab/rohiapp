import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Music, Sparkles, ExternalLink, Video, Play, Pause, Headphones } from 'lucide-react';
import api, { resolveMediaUrl, normalizeHref, isInternalRoute, getYouTubeEmbedUrl } from '../services/api';
import { fetchWorshipSongs, fetchPlaylists, addSongToPlaylist } from '../store/slices/worshipSlice';
import { playTrack } from '../store/slices/playerSlice';
import { addToast } from '../store/slices/uiSlice';
import { getOfflineSongs, saveSongOffline, removeSongOffline } from '../services/offlineStorage';
import SongCard from '../components/worship/SongCard';
import PlaylistManager from '../components/worship/PlaylistManager';

const STYLES = ['All', 'Local', 'Contemporary', 'Gospel', 'Jazz', 'Afro Gospel', 'Sermon'];

export default function WorshipPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { songs, recommended, playlists } = useSelector((state) => state.worship);
  const { currentTrack, isPlaying } = useSelector((state) => state.player);
  const [style, setStyle] = useState('All');
  const [activeVideoSong, setActiveVideoSong] = useState(null);
  const [activeYouTubeId, setActiveYouTubeId] = useState(null);
  const [offlineIds, setOfflineIds] = useState([]);
  const [media, setMedia] = useState({
    platforms: [],
    episodes: [],
    autoPodcasts: [],
    autoVideos: []
  });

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
          episodes: Array.isArray(res.data?.episodes) ? res.data.episodes : [],
          autoPodcasts: Array.isArray(res.data?.autoPodcasts) ? res.data.autoPodcasts : [],
          autoVideos: Array.isArray(res.data?.autoVideos) ? res.data.autoVideos : []
        })
      )
      .catch(() => {});
  }, [dispatch, user]);

  const handlePlayToggle = (song) => {
    if (song.audio_url) {
      dispatch(
        playTrack({
          id: `song-${song.id}`,
          title: song.title,
          artist: song.artist || 'RohiApp Worship',
          audioUrl: song.audio_url,
          coverUrl: song.cover_url || null
        })
      );
    }
    if (song.video_url) {
      setActiveVideoSong((prev) => (prev?.id === song.id ? null : song));
    }
  };

  const handleEpisodePlay = (ep) => {
    const audioUrl = ep.audioUrl || ep.audio_file_url;
    if (!audioUrl) return;
    dispatch(
      playTrack({
        id: `ep-${ep.id}`,
        title: ep.title,
        artist: ep.showTitle || 'RohiApp Podcast',
        audioUrl,
        coverUrl: ep.artworkUrl || ep.cover_image_url || null
      })
    );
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

  const currentYtEmbed = getYouTubeEmbedUrl(activeVideoSong?.video_url);

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
            <Music className="h-6 w-6 text-primary" aria-hidden="true" />
            Worship &amp; Sermons
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Listen to uplifting music, audio sermons, and videos — save tracks offline and build playlists.
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar md:flex-wrap">
          {STYLES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                style === s
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-primary dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Video Player (only for video tracks; audio plays in persistent GlobalAudioPlayer) */}
      {activeVideoSong?.video_url && (
        <div className="card space-y-3 border-primary/40 bg-primary/5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase text-primary">Now Watching</p>
              <p className="truncate text-sm font-bold text-ink dark:text-white">
                {activeVideoSong.title} &middot; <span className="font-normal text-slate-500">{activeVideoSong.artist}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveVideoSong(null)}
              className="btn-secondary py-1 px-2.5 text-xs"
            >
              Close
            </button>
          </div>
          {currentYtEmbed ? (
            <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-xl bg-slate-950">
              <iframe
                src={currentYtEmbed}
                title={`Video for ${activeVideoSong.title}`}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <video
              controls
              playsInline
              preload="metadata"
              src={resolveMediaUrl(activeVideoSong.video_url)}
              className="aspect-video w-full max-w-2xl rounded-xl bg-slate-950"
              aria-label={`Video for ${activeVideoSong.title}`}
            />
          )}
        </div>
      )}

      {/* Featured Sermon & Podcast (Auto-features latest video & podcast + admin manual featured) */}
      {(media.autoVideos.length > 0 || media.autoPodcasts.length > 0 || media.episodes.length > 0) && (
        <section className="space-y-3" aria-label="Featured sermon and podcast">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
            Featured Sermon &amp; Podcast
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {media.autoVideos[0] && (
              <article className="card overflow-hidden flex flex-col">
                <div className="relative aspect-video w-full bg-slate-950">
                  {activeYouTubeId === media.autoVideos[0].videoId ? (
                    <iframe
                      src={`${media.autoVideos[0].embedUrl}?autoplay=1`}
                      title={media.autoVideos[0].title}
                      className="h-full w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveYouTubeId(media.autoVideos[0].videoId)}
                      className="group relative h-full w-full text-left"
                      aria-label={`Play featured video: ${media.autoVideos[0].title}`}
                    >
                      <img
                        src={media.autoVideos[0].thumbnail}
                        alt={media.autoVideos[0].title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition group-hover:bg-black/40">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-lg">
                          <Play className="h-5 w-5 fill-white ml-0.5" aria-hidden="true" />
                        </span>
                      </span>
                    </button>
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <span className="inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-200">
                    Latest Video
                  </span>
                  <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">
                    {media.autoVideos[0].title}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {media.autoVideos[0].publishedAt
                      ? new Date(media.autoVideos[0].publishedAt).toLocaleDateString()
                      : media.autoVideos[0].channelTitle}
                  </p>
                </div>
              </article>
            )}

            {media.autoPodcasts[0] && (
              <article className="card flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start gap-3">
                  {media.autoPodcasts[0].artworkUrl && (
                    <img
                      src={media.autoPodcasts[0].artworkUrl}
                      alt={media.autoPodcasts[0].title}
                      loading="lazy"
                      decoding="async"
                      className="h-20 w-20 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      Latest Podcast
                    </span>
                    <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">
                      {media.autoPodcasts[0].title}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {media.autoPodcasts[0].publishedAt
                        ? new Date(media.autoPodcasts[0].publishedAt).toLocaleDateString()
                        : media.autoPodcasts[0].showTitle}
                      {media.autoPodcasts[0].duration ? ` · ${media.autoPodcasts[0].duration}` : ''}
                    </p>
                  </div>
                </div>
                {media.autoPodcasts[0].description && (
                  <p className="line-clamp-3 text-xs text-slate-500 dark:text-slate-400">
                    {media.autoPodcasts[0].description}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleEpisodePlay(media.autoPodcasts[0])}
                  className={
                    currentTrack?.id === `ep-${media.autoPodcasts[0].id}` && isPlaying
                      ? 'btn-accent w-full py-2 text-xs'
                      : 'btn-primary w-full py-2 text-xs'
                  }
                >
                  {currentTrack?.id === `ep-${media.autoPodcasts[0].id}` && isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" /> Pause Podcast
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" /> Play Podcast (Background)
                    </>
                  )}
                </button>
              </article>
            )}

            {media.episodes.map((ep) => {
              const epPlaying = currentTrack?.id === `ep-${ep.id}` && isPlaying;
              return (
                <article key={`feat-ep-${ep.id}`} className="card flex flex-col justify-between gap-3 p-4">
                  <div className="flex items-start gap-3">
                    {ep.cover_image_url && (
                      <img
                        src={resolveMediaUrl(ep.cover_image_url)}
                        alt={ep.title}
                        loading="lazy"
                        decoding="async"
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                        Featured
                      </span>
                      <h3 className="text-sm font-bold text-ink dark:text-white">{ep.title}</h3>
                      <p className="text-xs text-slate-500">{ep.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEpisodePlay(ep)}
                    className={epPlaying ? 'btn-accent w-full py-2 text-xs' : 'btn-primary w-full py-2 text-xs'}
                  >
                    {epPlaying ? (
                      <>
                        <Pause className="h-4 w-4" aria-hidden="true" /> Pause Episode
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" aria-hidden="true" /> Play Episode (Background)
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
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
                isPlaying={(currentTrack?.id === `song-${song.id}` && isPlaying) || activeVideoSong?.id === song.id}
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

      {/* All Songs & Custom Media */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          {style === 'All' ? 'All Worship Music & Videos' : `${style} Tracks`}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {songs.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              isPlaying={(currentTrack?.id === `song-${song.id}` && isPlaying) || activeVideoSong?.id === song.id}
              isOffline={offlineIds.includes(song.id)}
              playlists={playlists}
              onPlayToggle={handlePlayToggle}
              onToggleOffline={handleToggleOffline}
              onAddToPlaylist={handleAddToPlaylist}
            />
          ))}
        </div>
      </section>

      {/* Auto-Fetched YouTube Video Sermons & Worship */}
      {media.autoVideos.length > 0 && (
        <section className="space-y-3" aria-label="Video sermons from YouTube">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-accent">
            <Video className="h-4 w-4" aria-hidden="true" />
            Latest Video Sermons (YouTube)
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.autoVideos.slice(0, 6).map((vid) => {
              const isPlaying = activeYouTubeId === vid.videoId;
              return (
                <article key={vid.id} className="card overflow-hidden flex flex-col">
                  <div className="relative aspect-video w-full bg-slate-950">
                    {isPlaying ? (
                      <iframe
                        src={`${vid.embedUrl}?autoplay=1`}
                        title={vid.title}
                        className="h-full w-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveYouTubeId(vid.videoId)}
                        className="group relative h-full w-full text-left"
                        aria-label={`Play video: ${vid.title}`}
                      >
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition group-hover:bg-black/40">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-lg">
                            <Play className="h-5 w-5 fill-white ml-0.5" aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                    <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{vid.title}</h3>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{vid.publishedAt ? new Date(vid.publishedAt).toLocaleDateString() : vid.channelTitle}</span>
                      <a
                        href={vid.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        YouTube <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Auto-Fetched Podcast Audio Sermons */}
      {media.autoPodcasts.length > 0 && (
        <section className="space-y-3" aria-label="Audio sermons from podcast">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-primary">
            <Headphones className="h-4 w-4" aria-hidden="true" />
            Audio Sermons (Podcast)
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {media.autoPodcasts.slice(0, 6).map((ep) => {
              const epPlaying = currentTrack?.id === `ep-${ep.id}` && isPlaying;
              return (
                <div key={ep.id} className="card flex flex-col justify-between space-y-3 p-4">
                  <div className="flex items-start gap-3">
                    {ep.artworkUrl && (
                      <img
                        src={ep.artworkUrl}
                        alt={ep.title}
                        loading="lazy"
                        decoding="async"
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{ep.title}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString() : ep.showTitle}
                        {ep.duration ? ` · ${ep.duration}` : ''}
                      </p>
                      {ep.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{ep.description}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEpisodePlay(ep)}
                    className={epPlaying ? 'btn-accent w-full py-2 text-xs' : 'btn-secondary w-full py-2 text-xs'}
                  >
                    {epPlaying ? (
                      <>
                        <Pause className="h-4 w-4" aria-hidden="true" /> Pause Audio Sermon
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" aria-hidden="true" /> Play Audio Sermon
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <PlaylistManager />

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
                  <div className="min-w-0">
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
