import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Headphones, Video, Play, Pause } from 'lucide-react';
import { resolveMediaUrl, getYouTubeEmbedUrl } from '../../services/api';
import { playTrack } from '../../store/slices/playerSlice';

export default function MediaPlayer({ audioUrl, videoUrl, title }) {
  const dispatch = useDispatch();
  const { currentTrack, isPlaying } = useSelector((state) => state.player);

  if (!audioUrl && !videoUrl) return null;

  const trackId = `devotion-${title}`;
  const isCurrent = currentTrack?.id === trackId;
  const activePlaying = isCurrent && isPlaying;
  const ytEmbed = getYouTubeEmbedUrl(videoUrl);

  const handleAudioToggle = () => {
    dispatch(
      playTrack({
        id: trackId,
        title: title || 'Daily Audio Meditation',
        artist: 'Audio Meditation',
        audioUrl,
        coverUrl: '/rohi-logo.png'
      })
    );
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {audioUrl && (
        <div className="card flex flex-col justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Headphones className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink dark:text-white">Audio Meditation</h3>
              <p className="text-xs text-slate-500">Keeps playing while you browse the app</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAudioToggle}
            className={activePlaying ? 'btn-accent w-full py-2.5 text-xs' : 'btn-primary w-full py-2.5 text-xs'}
          >
            {activePlaying ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" /> Pause Audio Meditation
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" /> {isCurrent ? 'Resume Audio Meditation' : 'Play Audio Meditation'}
              </>
            )}
          </button>
        </div>
      )}

      {videoUrl && (
        <div className="card p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Video className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink dark:text-white">Worship Video</h3>
              <p className="text-xs text-slate-500">Piano &amp; worship moment</p>
            </div>
          </div>
          {ytEmbed ? (
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
              <iframe
                src={ytEmbed}
                title={`Worship video for ${title}`}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            </div>
          ) : (
            <video
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full rounded-xl bg-slate-950"
              aria-label={`Worship video for ${title}`}
            >
              <source src={resolveMediaUrl(videoUrl)} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      )}
    </div>
  );
}
