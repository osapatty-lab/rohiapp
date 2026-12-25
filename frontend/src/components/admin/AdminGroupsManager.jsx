import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Users, Plus, Pencil, Trash2, X, MessageSquare } from 'lucide-react';
import {
  createAdminGroup,
  updateAdminGroup,
  deleteAdminGroup
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const CATEGORIES = ['General', 'Prayer', 'Bible Study', 'Youth', 'Women', 'Men', 'Outreach', 'Worship'];

const EMPTY = {
  name: '',
  category: 'Prayer',
  description: ''
};

export default function AdminGroupsManager({ groups = [], canEdit = true }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const res = editingId
      ? await dispatch(updateAdminGroup({ id: editingId, data: form }))
      : await dispatch(createAdminGroup(form));
    setSaving(false);

    if (!res.error) {
      dispatch(addToast({ type: 'success', message: editingId ? 'Group updated!' : 'Group created!' }));
      setForm(EMPTY);
      setEditingId(null);
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save group.' }));
    }
  };

  const startEdit = (g) => {
    setEditingId(g.id);
    setForm({
      name: g.name || '',
      category: g.category || 'General',
      description: g.description || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (g) => {
    if (!window.confirm(`Delete community group "${g.name}"? This also removes its messages.`)) return;
    const res = await dispatch(deleteAdminGroup(g.id));
    if (!res.error) {
      dispatch(addToast({ type: 'info', message: 'Group deleted.' }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not delete group.' }));
    }
  };

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSubmit} className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
              {editingId ? `Edit Community Group #${editingId}` : 'Create Community Group'}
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
              required
              placeholder="Group name (e.g. Young Adults Prayer Circle)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <textarea
            rows={2}
            placeholder="Brief description of this group..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input"
          />

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary py-2 text-xs">
              <Plus className="h-4 w-4" />
              {saving ? 'Saving...' : editingId ? 'Update Group' : 'Create Group'}
            </button>
          </div>
        </form>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-sm font-bold">All Community Groups ({groups.length})</h2>
        {groups.length === 0 ? (
          <p className="text-xs text-slate-500">No community groups yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <div key={g.id} className="rounded-2xl border border-[#E2EBE4] p-4 space-y-2.5 dark:border-darkborder">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      {g.category || 'General'}
                    </span>
                    <h3 className="mt-1 truncate text-sm font-bold text-ink dark:text-white">{g.name}</h3>
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-primary"
                        aria-label={`Edit ${g.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(g)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${g.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {g.description || 'No description'}
                </p>
                <div className="flex items-center gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-darkborder">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" /> {g.member_count ?? 0} members
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3 w-3" /> {g.message_count ?? 0} messages
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
