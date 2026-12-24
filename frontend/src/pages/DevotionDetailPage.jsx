import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Bookmark, CheckCircle2, Share2 } from 'lucide-react';
import { fetchDevotionById, saveDevotion, completeDevotion } from '../store/slices/devotionSlice';
import { fetchCommunityFeed } from '../store/slices/communitySlice';
import { updateStreakLocal } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ScriptureViewer from '../components/devotion/ScriptureViewer';
import MediaPlayer from '../components/devotion/MediaPlayer';
import PrayerRequests from '../components/devotion/PrayerRequests';
import ShareModal from '../components/devotion/ShareModal';
import CommentThread from '../components/community/CommentThread';

export default function DevotionDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { selected, loading, error } = useSelector((state) => state.devotion);
  const { comments } = useSelector((state) => state.community);
  const [notes, setNotes] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchDevotionById(id));
    dispatch(fetchCommunityFeed(id));
  }, [dispatch, id]);

  useEffect(() => {
    if (selected) setNotes(selected.notes || '');
  }, [selected]);

  if (loading && !selected) return <LoadingSpinner label="Loading devotion..." />;
  if (error && !selected) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold text-rose-600">{error}</p>
        <Link to="/history" className="btn-primary mt-4">
          Back to Library
        </Link>
      </div>
    );
  }
  if (!selected) return null;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/history" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Library
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to bookmark.' }));
              await dispatch(saveDevotion({ devotionId: selected.id, isSaved: !selected.is_saved, notes }));
              dispatch(addToast({ type: 'success', message: 'Bookmark updated.' }));
            }}
            className={selected.is_saved ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            {selected.is_saved ? 'Saved' : 'Bookmark'}
          </button>
          <button type="button" onClick={() => setShareOpen(true)} className="btn-secondary py-2 text-xs">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            Share
          </button>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {new Date(selected.date).toLocaleDateString()}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-ink dark:text-white md:text-3xl">
          {selected.title}
        </h1>
      </div>

      <ScriptureViewer
        reference={selected.scripture_reference}
        defaultText={selected.scripture_text}
        versions={selected.scripture_versions}
        preferredVersion={user?.preferences?.scripture_version || 'NIV'}
      />

      <MediaPlayer audioUrl={selected.audio_url} videoUrl={selected.video_url} title={selected.title} />

      <article className="card p-6 md:p-8">
        <div className="space-y-4 text-[15px] leading-7 text-slate-700 dark:text-slate-200">
          {String(selected.devotion_content || '')
            .split(/\n\n+/)
            .map((p, i) => (
              <p key={i}>{p}</p>
            ))}
        </div>

        <div className="mt-8 border-t border-slate-200 pt-5 dark:border-slate-800">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Your reflection notes..."
            className="input resize-none"
          />
          <button
            type="button"
            onClick={async () => {
              if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to mark complete.' }));
              const res = await dispatch(completeDevotion({ devotionId: selected.id, notes }));
              if (completeDevotion.fulfilled.match(res)) {
                dispatch(updateStreakLocal(res.payload.streak));
                dispatch(addToast({ type: 'success', message: 'Marked complete!' }));
              }
            }}
            className="btn-accent mt-3"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {selected.is_completed ? 'Update Notes' : 'Mark Completed'}
          </button>
        </div>
      </article>

      <PrayerRequests devotionId={selected.id} />
      <CommentThread comments={comments} devotionId={selected.id} prompt={selected.discussion_prompt} />
      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} devotion={selected} />
    </div>
  );
}
