import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Search, Download, Ban, CheckCircle, KeyRound, Trash2, Activity } from 'lucide-react';
import api from '../../services/api';
import {
  fetchAdminUsers,
  updateAdminUser,
  banAdminUser,
  unbanAdminUser,
  deleteAdminUser
} from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';
import Modal from '../common/Modal';

const ROLE_OPTIONS = [
  'user',
  'admin',
  'super_admin',
  'content_manager',
  'social_media_manager',
  'analytics_viewer'
];

export default function AdminUsersManager({ users = [] }) {
  const dispatch = useDispatch();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkRole, setBulkRole] = useState('user');
  const [activityModal, setActivityModal] = useState(null);

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchesQ = !q || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'banned' && u.is_banned) ||
      (statusFilter === 'active' && !u.is_banned);
    return matchesQ && matchesRole && matchesStatus;
  });

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((u) => u.id));
    }
  };

  const handleBulk = async (action, role) => {
    if (!selectedIds.length) return;
    try {
      await api.post('/admin/users/bulk', { userIds: selectedIds, action, role });
      dispatch(addToast({ type: 'success', message: `Bulk ${action} applied to ${selectedIds.length} user(s).` }));
      setSelectedIds([]);
      dispatch(fetchAdminUsers());
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Bulk action failed.' }));
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/admin/users/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `rohiapp-users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      dispatch(addToast({ type: 'success', message: 'Users CSV exported.' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'CSV export failed.' }));
    }
  };

  const handleResetPassword = async (u) => {
    try {
      const res = await api.post(`/admin/users/reset-password/${u.id}`);
      dispatch(addToast({ type: 'success', message: res.data.message }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Reset failed.' }));
    }
  };

  const handleViewActivity = async (u) => {
    try {
      const res = await api.get(`/admin/users/${u.id}`);
      setActivityModal(res.data);
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not load user activity.' }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              placeholder="Search username or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 py-1.5 w-60 text-xs"
            />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input py-1.5 w-44 text-xs">
            <option value="all">All Roles</option>
            {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input py-1.5 w-32 text-xs">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="banned">Banned</option>
          </select>
        </div>
        <button type="button" onClick={handleExport} className="btn-secondary py-1.5 text-xs">
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {selectedIds.length > 0 && (
        <div className="card flex flex-wrap items-center gap-2 border-primary/40 bg-primary/5 p-3 text-xs">
          <span className="font-bold text-primary">{selectedIds.length} selected</span>
          <button type="button" onClick={() => handleBulk('ban')} className="btn-secondary py-1 text-xs text-rose-600">Ban Selected</button>
          <button type="button" onClick={() => handleBulk('unban')} className="btn-secondary py-1 text-xs">Unban Selected</button>
          <select value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} className="input py-1 w-40 text-xs">
            {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button type="button" onClick={() => handleBulk('role', bulkRole)} className="btn-primary py-1 text-xs">Apply Role</button>
        </div>
      )}

      <div className="card overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-400 dark:border-darkborder">
            <tr>
              <th className="py-2 pr-2">
                <input type="checkbox" checked={filtered.length > 0 && selectedIds.length === filtered.length} onChange={toggleSelectAll} aria-label="Select all users" />
              </th>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Streak</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800/60">
                <td className="py-2.5 pr-2">
                  <input type="checkbox" checked={selectedIds.includes(u.id)} onChange={() => toggleSelect(u.id)} aria-label={`Select ${u.username}`} />
                </td>
                <td className="py-2.5 pr-4">
                  <p className="font-semibold">@{u.username}</p>
                  <p className="text-xs text-slate-400">{u.email}</p>
                </td>
                <td className="py-2.5 pr-4">
                  <select
                    value={u.role}
                    onChange={(e) => dispatch(updateAdminUser({ id: u.id, data: { role: e.target.value } }))}
                    className="input py-1 text-xs w-44"
                  >
                    {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
                <td className="py-2.5 pr-4">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${u.is_banned ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {u.is_banned ? 'Banned' : 'Active'}
                  </span>
                </td>
                <td className="py-2.5 pr-4 text-xs">{u.current_streak}d</td>
                <td className="py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => handleViewActivity(u)} className="btn-secondary py-1 px-2 text-xs" title="Activity log">
                      <Activity className="h-3.5 w-3.5" />
                    </button>
                    {u.is_banned ? (
                      <button type="button" onClick={() => dispatch(unbanAdminUser(u.id))} className="btn-secondary py-1 px-2 text-xs text-emerald-600" title="Unban user">
                        <CheckCircle className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button type="button" onClick={() => dispatch(banAdminUser({ id: u.id }))} className="btn-secondary py-1 px-2 text-xs text-amber-600" title="Ban user">
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button type="button" onClick={() => handleResetPassword(u)} className="btn-secondary py-1 px-2 text-xs" title="Reset password">
                      <KeyRound className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => window.confirm(`Delete @${u.username}?`) && dispatch(deleteAdminUser(u.id))}
                      className="btn-secondary py-1 px-2 text-xs text-rose-600"
                      title="Delete user"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(activityModal)} onClose={() => setActivityModal(null)} title={activityModal ? `Activity: @${activityModal.user.username}` : 'Activity'}>
        {activityModal && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-bold text-xs uppercase text-slate-400 mb-1">Recent Completions ({activityModal.activity.completions.length})</h4>
              <ul className="space-y-1 text-xs">
                {activityModal.activity.completions.map((c) => (
                  <li key={`${c.devotion_id}-${c.completed_at}`}>{c.title} — {c.completed_at ? new Date(c.completed_at).toLocaleDateString() : ''}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-xs uppercase text-slate-400 mb-1">Recent Comments ({activityModal.activity.comments.length})</h4>
              <ul className="space-y-1 text-xs">
                {activityModal.activity.comments.map((c) => (
                  <li key={c.id} className="truncate">{c.content}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-xs uppercase text-slate-400 mb-1">Admin Events ({activityModal.activity.adminEvents.length})</h4>
              <ul className="space-y-1 text-xs">
                {activityModal.activity.adminEvents.map((e) => (
                  <li key={e.id}><code>{e.action}</code> — {new Date(e.created_at).toLocaleString()}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
