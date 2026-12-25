import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { CalendarDays, Plus, Trash2, Edit3, X } from 'lucide-react';
import {
  createChurchEvent,
  updateChurchEvent,
  deleteChurchEvent
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const EMPTY = {
  title: '',
  description: '',
  category: 'service',
  location: '',
  event_date: new Date().toISOString().slice(0, 10),
  start_time: '09:00',
  end_time: '11:00',
  is_featured: false,
  is_published: true
};

export default function AdminEventsManager({ events = [], canEdit = true }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.event_date) return;
    setSaving(true);
    const action = editingId
      ? updateChurchEvent({ id: editingId, data: form })
      : createChurchEvent(form);
    const res = await dispatch(action);
    setSaving(false);
    if (!res.error) {
      dispatch(addToast({ type: 'success', message: editingId ? 'Event updated!' : 'Event created!' }));
      setForm(EMPTY);
      setEditingId(null);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save event.' }));
    }
  };

  const startEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title || '',
      description: ev.description || '',
      category: ev.category || 'service',
      location: ev.location || '',
      event_date: ev.event_date ? String(ev.event_date).slice(0, 10) : EMPTY.event_date,
      start_time: ev.start_time || '09:00',
      end_time: ev.end_time || '',
      is_featured: Boolean(ev.is_featured),
      is_published: Boolean(ev.is_published)
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this church event?')) return;
    const res = await dispatch(deleteChurchEvent(id));
    if (!res.error) {
      dispatch(addToast({ type: 'info', message: 'Event deleted.' }));
    }
  };

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <CalendarDays className="h-4 w-4 text-primary" />
              {editingId ? 'Edit Church Event' : 'Add Church Calendar Event'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY);
                }}
                className="btn-secondary py-1 text-xs"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Event title (e.g. Sunday Celebration)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
              required
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input"
            >
              <option value="service">Service</option>
              <option value="youth">Youth</option>
              <option value="prayer">Prayer</option>
              <option value="outreach">Outreach</option>
              <option value="conference">Conference</option>
              <option value="special">Special</option>
            </select>
            <input
              type="date"
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              className="input"
              required
            />
            <input
              type="text"
              placeholder="Location (e.g. Main Sanctuary, Osu)"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="input"
            />
            <input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="input"
            />
            <input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              className="input"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Event description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                  className="rounded text-primary"
                />
                Featured event
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="rounded text-primary"
                />
                Published
              </label>
            </div>
            <button type="submit" disabled={saving} className="btn-primary py-2 text-xs">
              <Plus className="h-4 w-4" />
              {saving ? 'Saving...' : editingId ? 'Update Event' : 'Add Event'}
            </button>
          </div>
        </form>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-sm font-bold">Church Events ({events.length})</h2>
        {events.length === 0 ? (
          <p className="text-xs text-slate-500">No events scheduled yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Date &amp; Time</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Reminders</th>
                  {canEdit && <th className="py-2 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-bold text-ink dark:text-white">{ev.title}</p>
                      {ev.location && <p className="text-[11px] text-slate-500">{ev.location}</p>}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {String(ev.event_date).slice(0, 10)} · {ev.start_time}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{ev.category}</td>
                    <td className="py-2.5 pr-3">{ev.reminder_count || 0}</td>
                    {canEdit && (
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(ev)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-primary"
                          aria-label="Edit event"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
