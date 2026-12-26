import React from 'react';
import { X, Loader2, CheckCircle2 } from 'lucide-react';

function formatBytes(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

export default function UploadProgressBar({ progress, onCancel }) {
  if (!progress) return null;

  const { fileName, loaded = 0, total = 0, percent = 0, stage = 'uploading' } = progress;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const isProcessing = stage === 'processing';
  const isDone = stage === 'done';

  const statusLabel = isDone
    ? 'Upload complete'
    : isProcessing
      ? 'Saving to cloud storage...'
      : `Uploading... ${clamped}%`;

  return (
    <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 dark:border-primary/30 dark:bg-primary/10">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-1.5 font-semibold text-ink dark:text-white">
          {isDone ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
          )}
          <span className="truncate">{fileName}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[11px] font-bold text-primary">
          <span>
            {total > 0 ? `${formatBytes(loaded)} / ${formatBytes(total)}` : `${clamped}%`}
          </span>
          {onCancel && !isDone && !isProcessing && (
            <button
              type="button"
              onClick={onCancel}
              aria-label={`Cancel upload of ${fileName}`}
              className="rounded-md p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={statusLabel}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
      >
        <div
          className={`h-full rounded-full transition-all duration-150 ${
            isDone
              ? 'bg-emerald-500'
              : isProcessing
                ? 'animate-pulse bg-accent'
                : 'bg-primary'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>

      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{statusLabel}</p>
    </div>
  );
}
