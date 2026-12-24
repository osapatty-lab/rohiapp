import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Calendar, MapPin, Plus, Check } from 'lucide-react';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';

export default function GroupEvents({ groupId }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [events, setEvents] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', eventDate: '', location: 'Online' });

  useEffect(() => {
    if (!groupId) return;
    api
      .get(`/community/groups/${groupId}/events`)
      .then((res) => setEvents(res.data.events || []))
      .catch(() => {});
  }, [groupId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to add an event.' }));
    try {
      const res = await api.post(`/community/groups/${groupId}/events`, form);
      setEvents((prev) => [...prev, res.data.event]);
      setForm({ title: '', eventDate: '', location: 'Online' });
      setShowForm(false);
      dispatch(addToast({ type: 'success', message: 'Event scheduled!' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not create event.' }));
    }
  };

  const handleAttendance = async (eventId, status) => {
    if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to track attendance.' }));
    try {
      await api.post(`/community/events/${eventId}/attendance`, { status });
      setEvents((prev) =>
        prev.map((ev) => (ev.id === eventId ? { ...ev, my_status: status } : ev))
      );
      dispatch(
        addToast({
          type: 'success',
          message: status === 'checked_in' ? 'Checked in!' : 'RSVP updated!'
        })
      );
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update attendance.' }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
          <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
          Events &amp; Attendance
        </h4>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="btn-secondary py-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Event
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-3">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Event title"
            className="input py-2 text-xs"
          />
          <input
            type="datetime-local"
            required
            value={form.eventDate}
            onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
            className="input py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Location"
              className="input py-2 text-xs"
            />
            <button type="submit" className="btn-primary py-2 text-xs">
              Save
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <p className="text-xs text-slate-500">No upcoming events scheduled.</p>
      ) : (
        events.map((ev) => (
          <div key={ev.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-bold text-ink dark:text-white">{ev.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>{new Date(ev.event_date).toLocaleString()}</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {ev.location}
                </span>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAttendance(ev.id, 'going')}
                className={ev.my_status === 'going' ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
              >
                Going
              </button>
              <button
                type="button"
                onClick={() => handleAttendance(ev.id, 'checked_in')}
                className={ev.my_status === 'checked_in' ? 'btn-accent py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Check In
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
