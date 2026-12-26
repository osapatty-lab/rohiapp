import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Bookmark,
  CheckCircle2,
  Share2,
  Download,
  Calendar,
  Flame,
  Megaphone,
  CalendarDays,
  MapPin,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  MessageSquare,
  HandHeart
} from 'lucide-react';
import api from '../services/api';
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
  const [notesOpen, setNotesOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [showAllAnnouncements, setShowAllAnnouncements] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [lowerTab, setLowerTab] = useState('prayer');

  useEffect(() => {
    dispatch(fetchTodayDevotion());
    api
      .get('/public/announcements')
      .then((res) => setAnnouncements(Array.isArray(res.data?.announcements) ? res.data.announcements : []))
      .catch(() => {});
    api
      .get('/events')
      .then((res) => setUpcomingEvents(Array.isArray(res.data?.events) ? res.data.events.slice(0, 3) : []))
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
  const topAnnouncement = announcements[0];

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in-up">
      {/* 1. Compact Collapsible Announcement Bar */}
      {topAnnouncement && (
        <section className="card border-l-4 border-l-primary px-4 py-2.5" aria-label="Announcements">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink dark:text-white sm:text-sm">
                  {topAnnouncement.title}
                </p>
                {showAllAnnouncements && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {topAnnouncement.content}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAllAnnouncements((v) => !v)}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-primary hover:bg-primary/10"
              aria-expanded={showAllAnnouncements}
            >
              {announcements.length > 1 ? `${announcements.length} updates` : showAllAnnouncements ? 'Hide' : 'Details'}
              {showAllAnnouncements ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
          {showAllAnnouncements && announcements.length > 1 && (
            <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5 dark:border-darkborder">
              {announcements.slice(1, 3).map((a) => (
                <div key={a.id} className="text-xs">
                  <p className="font-bold text-ink dark:text-white">{a.title}</p>
                  <p className="text-slate-600 dark:text-slate-300">{a.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Hero: Today's Devotional + Compact Streak Ring (Above the Fold) */}
      <div className="card flex flex-col justify-between gap-4 p-5 sm:p-6 md:flex-row md:items-center">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-primary">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {new Date(today.date).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric'
              })}
            </span>
            {(today.tags || []).slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink dark:text-white md:text-3xl">
            {today.title}
          </h1>
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleSaveBookmark}
              className={today.is_saved ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-secondary py-1.5 px-3 text-xs'}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              {today.is_saved ? 'Saved' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={handleOfflineToggle}
              className={offlineSaved ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-secondary py-1.5 px-3 text-xs'}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {offlineSaved ? 'Offline' : 'Save Offline'}
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="btn-secondary py-1.5 px-3 text-xs"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60 md:self-center">
          <CircularProgress
            value={streakValue}
            max={streakGoal}
            size={64}
            strokeWidth={7}
            label="Daily devotional streak"
            sublabel="days"
          />
          <div>
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-accent">
              <Flame className="h-3 w-3" aria-hidden="true" />
              Streak
            </p>
            <p className="text-xs font-semibold text-ink dark:text-white">
              {user ? `Best: ${user.longest_streak || 0} days` : 'Sign in to track'}
            </p>
            <p className="text-[11px] text-slate-500">Goal: {streakGoal} days</p>
          </div>
        </div>
      </div>

      {/* 3. Scripture Viewer (NIV / ESV / KJV) */}
      <ScriptureViewer
        reference={today.scripture_reference}
        defaultText={today.scripture_text}
        versions={today.scripture_versions}
        preferredVersion={user?.preferences?.scripture_version || 'NIV'}
      />

      {/* 4. Audio Meditation & Video Worship Clip */}
      <MediaPlayer audioUrl={today.audio_url} videoUrl={today.video_url} title={today.title} />

      {/* 5. Devotional Reading + Collapsible Reflection Drawer */}
      <article className="card p-5 sm:p-6 md:p-7">
        <div className="space-y-3.5 text-[15px] leading-7 text-slate-700 dark:text-slate-200">
          {String(today.devotion_content || '')
            .split(/\n\n+/)
            .map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
        </div>

        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
          {notesOpen && (
            <div className="mb-4 space-y-2">
              <label htmlFor="devotion-notes" className="block text-xs font-bold text-ink dark:text-white">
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
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className="btn-secondary py-2 text-xs"
            >
              <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
              {notesOpen ? 'Hide Reflection Notes' : notes ? 'Edit Reflection Notes' : 'Add Reflection Notes'}
            </button>

            <button
              type="button"
              onClick={handleComplete}
              className={today.is_completed ? 'btn-secondary py-2 text-xs' : 'btn-accent py-2 text-xs'}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {today.is_completed ? 'Completed Today' : 'Complete Today’s Devotion'}
            </button>
          </div>
        </div>
      </article>

      {/* 6. Tabbed Lower Section (Replaces Long Vertical Stack) */}
      <section className="space-y-4" aria-label="Community and church">
        <div
          className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1 dark:bg-darkcard"
          role="tablist"
          aria-label="Connect sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={lowerTab === 'prayer'}
            onClick={() => setLowerTab('prayer')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
              lowerTab === 'prayer'
                ? 'bg-white text-primary shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-ink dark:text-slate-300'
            }`}
          >
            <HandHeart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Prayer Wall</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={lowerTab === 'discussion'}
            onClick={() => setLowerTab('discussion')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
              lowerTab === 'discussion'
                ? 'bg-white text-primary shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-ink dark:text-slate-300'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Discussion{comments.length > 0 ? ` (${comments.length})` : ''}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={lowerTab === 'church'}
            onClick={() => setLowerTab('church')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
              lowerTab === 'church'
                ? 'bg-white text-primary shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-ink dark:text-slate-300'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Events &amp; Weather</span>
          </button>
        </div>

        {lowerTab === 'prayer' && <PrayerRequests devotionId={today.id} />}

        {lowerTab === 'discussion' && (
          <CommentThread
            comments={comments}
            devotionId={today.id}
            prompt={today.discussion_prompt}
          />
        )}

        {lowerTab === 'church' && (
          <div className="space-y-4">
            <WeatherWidget />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="card space-y-3 p-5">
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

              <div className="card flex flex-col justify-between space-y-3 p-5">
                <div className="space-y-1.5">
                  <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink dark:text-white">
                    <MapPin className="h-4 w-4 text-primary" /> Visit &amp; Support Our Church
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Find our church location on the map, service times, phone &amp; WhatsApp contacts, or give your offering online securely.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/about" className="btn-secondary py-1.5 text-xs">
                    <MapPin className="h-3.5 w-3.5" /> Directions &amp; Contact
                  </Link>
                  <Link to="/give" className="btn-primary py-1.5 text-xs">
                    <HeartHandshake className="h-3.5 w-3.5" /> Give Offering
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        devotion={today}
      />
    </div>
  );
}
