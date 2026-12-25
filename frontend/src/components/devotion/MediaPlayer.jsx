import React from 'react';
import { Headphones, Video } from 'lucide-react';
import { resolveMediaUrl, getYouTubeEmbedUrl } from '../../services/api';

export default function MediaPlayer({ audioUrl, videoUrl, title }) {
  if (!audioUrl && !videoUrl) return null;
  const ytEmbed = getYouTubeEmbedUrl(videoUrl);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {audioUrl && (
        <div className="card p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Headphones className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink dark:text-white">Audio Meditation</h3>
              <p className="text-xs text-slate-500">3–5 min guided reflection</p>
            </div>
          </div>
          <audio controls preload="metadata" className="w-full" aria-label={`Audio meditation for ${title}`}>
            <source src={resolveMediaUrl(audioUrl)} type="audio/mpeg" />
            Your browser does not support the audio element.
          </audio>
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
