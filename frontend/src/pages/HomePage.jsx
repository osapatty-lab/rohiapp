import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Bookmark, CheckCircle2, Share2, Download, Calendar, Flame, Megaphone, ExternalLink, CalendarDays, MapPin, HeartHandshake } from 'lucide-react';
import api, { resolveMediaUrl, normalizeHref, isInternalRoute } from '../services/api';
import Modal from '../components/common/Modal';
import {
  fetchTodayDevotion,
  saveDevotion,
  completeDevotion
} from '../store/slices/devotionSlice';
import { fetchCommunityFeed } from '../store/slices/communitySlice';
import { updateStreakLocal } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import {
  isDevotionOffline,
  saveDevotionOffline,
  removeDevotionOffline
} from '../services/offlineStorage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import CircularProgress from '../components/common/CircularProgress';
import ScriptureViewer from '../components/devotion/ScriptureViewer';
import MediaPlayer from '../components/devotion/MediaPlayer';
import PrayerRequests from '../components/devotion/PrayerRequests';
import ShareModal from '../components/devotion/ShareModal';
import CommentThread from '../components/community/CommentThread';
import WeatherWidget from '../components/home/WeatherWidget';

export default function HomePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { today, loading, error } = useSelector((state) => state.devotion);
  const { comments } = useSelector((state) => state.community);
  const [notes, setNotes] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);

  useEffect(() => {
    dispatch(fetchTodayDevotion());
    api
      .get('/public/announcements')
      .then((res) => setAnnouncements(Array.isArray(res.data?.announcements) ? res.data.announcements : []))
      .catch(() => {});
    api
      .get('/events')
      .then((res) => setUpcomingEvents(Array.isArray(res.data?.events) ? res.data.events.slice(0, 2) : []))
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (today?.id) {
      setNotes(today.notes || '');
      setOfflineSaved(isDevotionOffline(today.id));
      dispatch(fetchCommunityFeed(today.id));
    }
  }, [dispatch, today?.id, today?.notes]);

  const handleSaveBookmark = async () => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to bookmark devotions.' }));
      return;
    }
    const nextSaved = !today.is_saved;
    await dispatch(saveDevotion({ devotionId: today.id, isSaved: nextSaved, notes }));
    dispatch(addToast({ type: 'success', message: nextSaved ? 'Saved to bookmarks!' : 'Removed from bookmarks.' }));
  };

  const handleComplete = async () => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to track your streak!' }));
      return;
    }
    const result = await dispatch(completeDevotion({ devotionId: today.id, notes }));
    if (completeDevotion.fulfilled.match(result)) {
      dispatch(updateStreakLocal(result.payload.streak));
      dispatch(addToast({ type: 'success', message: `Devotion completed! Streak: ${result.payload.streak.current_streak} days.` }));
      if (result.payload.newBadges?.length) {
        result.payload.newBadges.forEach((b) => {
          dispatch(addToast({ type: 'success', message: `Badge unlocked: ${b.badge_name}!` }));
        });
      }
    }
  };

  const handleOfflineToggle = () => {
    if (offlineSaved) {
      removeDevotionOffline(today.id);
      setOfflineSaved(false);
      dispatch(addToast({ type: 'info', message: 'Removed from offline library.' }));
    } else {
      saveDevotionOffline(today);
      setOfflineSaved(true);
      dispatch(addToast({ type: 'success', message: 'Saved for offline reading!' }));
    }
  };

  if (loading && !today) return <LoadingSpinner label="Loading today's devotion..." />;
  if (error && !today) {
    return (
      <div className="card p-8 text-center">
        <p className="text-base font-semibold text-rose-600">{error}</p>
        <button type="button" onClick={() => dispatch(fetchTodayDevotion())} className="btn-primary mt-4">
          Retry
        </button>
      </div>
    );
  }
  if (!today) return null;

  const streakValue = user?.current_streak || 0;
  const streakGoal = Math.max(7, Math.ceil((streakValue + 1) / 7) * 7);

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Live Church Announcements */}
      {announcements.length > 0 && (
        <section className="space-y-2.5" aria-label="Announcements">
          {announcements.slice(0, 2).map((a) => (
            <div
              key={a.id}
              className="card flex flex-col gap-3 border-l-4 border-l-primary p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-ink dark:text-white">{a.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{a.content}</p>
                </div>
              </div>
              {a.link_url ? (
                isInternalRoute(a.link_url) ? (
                  <Link
                    to={normalizeHref(a.link_url)}
                    className="btn-secondary shrink-0 py-1.5 text-xs"
                  >
                    Learn more
                  </Link>
                ) : (
                  <a
                    href={normalizeHref(a.link_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary shrink-0 py-1.5 text-xs"
                  >
                    Learn more <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedAnnouncement(a)}
                  className="btn-secondary shrink-0 py-1.5 text-xs"
                >
                  View details
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Weather & Local Tips */}
      <WeatherWidget />

      {/* Top Hero Header with Circular Progress Streak */}
      <div className="card flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {new Date(today.date).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric'
              })}
            </span>
            {today.tags?.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink dark:text-white md:text-3xl">
            {today.title}
          </h1>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleSaveBookmark}
              className={today.is_saved ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              {today.is_saved ? 'Saved' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={handleOfflineToggle}
              className={offlineSaved ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {offlineSaved ? 'Available Offline' : 'Save Offline'}
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="btn-secondary py-2 text-xs"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 self-start rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60 md:self-center">
          <CircularProgress
            value={streakValue}
            max={streakGoal}
            size={84}
            strokeWidth={8}
            label="Daily devotional streak"
            sublabel="days"
          />
          <div>
            <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-accent">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Daily Streak
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink dark:text-white">
              {user ? `Best: ${user.longest_streak || 0} days` : 'Sign in to track'}
            </p>
            <p className="text-xs text-slate-500">
              Goal: {streakGoal}-day rhythm
            </p>
          </div>
        </div>
      </div>

      {/* Scripture with NIV / ESV / KJV switcher */}
      <ScriptureViewer
        reference={today.scripture_reference}
        defaultText={today.scripture_text}
        versions={today.scripture_versions}
        preferredVersion={user?.preferences?.scripture_version || 'NIV'}
      />

      {/* Audio Meditation & Video Worship Clip */}
      <MediaPlayer audioUrl={today.audio_url} videoUrl={today.video_url} title={today.title} />

      {/* Daily Devotion Content */}
      <article className="card p-6 md:p-8">
        <div className="space-y-4 text-[15px] leading-7 text-slate-700 dark:text-slate-200 md:text-base">
          {String(today.devotion_content || '')
            .split(/\n\n+/)
            .map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
        </div>

        {/* Reflection Notes + Mark Complete */}
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
          <label htmlFor="devotion-notes" className="mb-2 block text-sm font-bold text-ink dark:text-white">
            Personal Reflection &amp; Notes
          </label>
          <textarea
            id="devotion-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write down what stood out to you or a prayer for today..."
            className="input resize-none"
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {today.is_completed
                ? `Completed ${today.completed_at ? new Date(today.completed_at).toLocaleDateString() : 'today'}`
                : 'Complete today’s devotion to keep your streak going'}
            </span>
            <button
              type="button"
              onClick={handleComplete}
              className={today.is_completed ? 'btn-secondary' : 'btn-accent'}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {today.is_completed ? 'Update Notes & Completed' : 'Complete Today’s Devotion'}
            </button>
          </div>
        </div>
      </article>

      {/* Prayer Wall */}
      <PrayerRequests devotionId={today.id} />

      {/* Discussion Prompt & Community Comment Thread */}
      <CommentThread
        comments={comments}
        devotionId={today.id}
        prompt={today.discussion_prompt}
      />

      {/* Quick Upcoming Events & About Church strip */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink dark:text-white">
              <CalendarDays className="h-4 w-4 text-primary" /> Upcoming Events
            </h2>
            <Link to="/events" className="text-xs font-bold text-primary hover:underline">
              See all
            </Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-slate-500">Check the church calendar for upcoming services.</p>
          ) : (
            <ul className="space-y-2">
              {upcomingEvents.map((ev) => (
                <li key={ev.id} className="rounded-xl bg-surface p-3 text-xs dark:bg-darkbg">
                  <p className="font-bold text-ink dark:text-white">{ev.title}</p>
                  <p className="mt-0.5 text-slate-500">
                    {new Date(ev.event_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {ev.start_time}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card flex flex-col justify-between p-5 space-y-3">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink dark:text-white">
              <MapPin className="h-4 w-4 text-primary" /> Visit &amp; Support Our Church
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Find our location on the map, service times, phone &amp; WhatsApp contacts, or give your offering securely via Paystack.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/about" className="btn-secondary py-2 text-xs">
              <MapPin className="h-3.5 w-3.5 text-primary" /> Directions &amp; Contact
            </Link>
            <Link to="/give" className="btn-primary py-2 text-xs">
              <HeartHandshake className="h-3.5 w-3.5" /> Give Offering
            </Link>
          </div>
        </div>
      </section>

      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} devotion={today} />
      <Modal
        isOpen={Boolean(selectedAnnouncement)}
        onClose={() => setSelectedAnnouncement(null)}
        title={selectedAnnouncement?.title || 'Announcement'}
      >
        {selectedAnnouncement && (
          <div className="space-y-3">
            {selectedAnnouncement.image_url && (
              <img
                src={resolveMediaUrl(selectedAnnouncement.image_url)}
                alt={selectedAnnouncement.title}
                className="w-full max-h-56 rounded-xl object-cover"
              />
            )}
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {selectedAnnouncement.content}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
