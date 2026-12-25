import React, { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  CalendarDays,
  Bell,
  BellRing,
  Clock,
  MapPin,
  Download,
  ExternalLink,
  Loader2
} from 'lucide-react';
import api from '../services/api';
import { addToast } from '../store/slices/uiSlice';

const CATEGORIES = ['all', 'service', 'youth', 'prayer', 'outreach', 'conference', 'special'];

function formatIcsDate(dateStr, timeStr = '09:00') {
  const cleanDate = String(dateStr).slice(0, 10).replace(/-/g, '');
  const [hh = '09', mm = '00'] = String(timeStr || '09:00').split(':');
  return `${cleanDate}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

function downloadIcs(event) {
  const start = formatIcsDate(event.event_date, event.start_time);
  const end = formatIcsDate(event.event_date, event.end_time || event.start_time || '11:00');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RohiApp//Church Calendar//EN',
    'BEGIN:VEVENT',
    `UID:rohiapp-event-${event.id}@rohiapp.pages.dev`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${(event.title || '').replace(/\n/g, ' ')}`,
    `DESCRIPTION:${(event.description || '').replace(/\n/g, ' ')}`,
    `LOCATION:${(event.location || '').replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(event.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

function googleCalendarUrl(event) {
  const start = formatIcsDate(event.event_date, event.start_time);
  const end = formatIcsDate(event.event_date, event.end_time || event.start_time || '11:00');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'Church Event',
    dates: `${start}/${end}`,
    details: event.description || '',
    location: event.location || ''
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function EventsPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadEvents = useCallback(async (cat = 'all') => {
    setLoading(true);
    try {
      const res = await api.get('/events', { params: cat !== 'all' ? { category: cat } : {} });
      setEvents(Array.isArray(res.data?.events) ? res.data.events : []);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(category);
  }, [category, loadEvents]);

  const handleToggleReminder = async (event) => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to save reminders inside your account.' }));
      return;
    }
    try {
      if (event.has_reminder) {
        await api.delete(`/events/${event.id}/reminder`);
        dispatch(addToast({ type: 'info', message: `Reminder removed for ${event.title}.` }));
      } else {
        await api.post(`/events/${event.id}/reminder`, { remind_before_minutes: 60 });
        dispatch(addToast({ type: 'success', message: `Reminder set! We'll remind you 1 hour before ${event.title}.` }));
      }
      loadEvents(category);
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update reminder.' }));
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in-up">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
          <CalendarDays className="h-6 w-6 text-primary" aria-hidden="true" />
          Church Calendar &amp; Events
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Stay updated on services, worship nights, prayer meetings, and outreach — set reminders or add to your phone calendar.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
              category === c
                ? 'bg-primary text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : events.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          No upcoming events in this category yet. Check back soon!
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((ev) => {
            const d = new Date(ev.event_date);
            const month = d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
            const day = d.getDate();
            const weekday = d.toLocaleDateString(undefined, { weekday: 'short' });
            return (
              <article key={ev.id} className="card flex flex-col gap-4 p-4 sm:p-5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <span className="text-[10px] font-bold tracking-wider">{month}</span>
                    <span className="text-xl font-extrabold leading-none">{day}</span>
                    <span className="text-[10px] font-semibold">{weekday}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {ev.category}
                      </span>
                      {ev.is_featured && (
                        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                          Featured
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-extrabold text-ink dark:text-white">{ev.title}</h2>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {ev.start_time}{ev.end_time ? ` – ${ev.end_time}` : ''}
                      </span>
                      {ev.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {ev.location}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {ev.description && (
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{ev.description}</p>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-darkborder">
                  <button
                    type="button"
                    onClick={() => handleToggleReminder(ev)}
                    className={ev.has_reminder ? 'btn-accent py-1.5 text-xs' : 'btn-primary py-1.5 text-xs'}
                  >
                    {ev.has_reminder ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                    {ev.has_reminder ? 'Reminder Set' : 'Remind Me'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadIcs(ev)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" /> .ics
                  </button>
                  <a
                    href={googleCalendarUrl(ev)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Google Cal <ExternalLink className="h-3 w-3" />
                  </a>
                  {Number(ev.reminder_count) > 0 && (
                    <span className="ml-auto text-[11px] text-slate-400">
                      {ev.reminder_count} reminded
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
