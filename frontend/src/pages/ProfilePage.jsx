import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Award, Camera, Save, LogOut, Lock, Eye, EyeOff, Trash2, ShieldOff, ShieldCheck, FileText } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { updateProfile, updatePreferences, setUser, logout } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import CircularProgress from '../components/common/CircularProgress';
import Modal from '../components/common/Modal';

const WORSHIP_STYLES = ['Local', 'Contemporary', 'Gospel', 'Jazz', 'Afro Gospel', 'Sermon'];
const CONTENT_FILTERS = ['Anxiety & Peace', 'Relationships', 'Purpose', 'Faith Foundations', 'Mental Health'];

export default function ProfilePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [progress, setProgress] = useState(null);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [privacy, setPrivacy] = useState(user?.privacy_settings || {});
  const [notifications, setNotifications] = useState(user?.notification_preferences || {});
  const [preferences, setPreferences] = useState(
    user?.preferences || {
      scripture_version: 'NIV',
      worship_styles: [],
      notification_frequency: 'daily',
      content_filters: []
    }
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    api
      .get('/users/progress')
      .then((res) => setProgress(res.data))
      .catch(() => {});
    api
      .get('/users/blocked')
      .then((res) => setBlockedUsers(Array.isArray(res.data?.blockedUsers) ? res.data.blockedUsers : []))
      .catch(() => {});
  }, []);

  const handleUnblock = async (blockedId, blockedUsername) => {
    try {
      await api.delete(`/users/block/${blockedId}`);
      setBlockedUsers((prev) => prev.filter((u) => Number(u.id) !== Number(blockedId)));
      dispatch(addToast({ type: 'info', message: `@${blockedUsername} has been unblocked.` }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not unblock user.' }));
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (deleteConfirmation.trim() !== 'DELETE') {
      dispatch(addToast({ type: 'error', message: 'Please type DELETE to confirm.' }));
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await api.delete('/users/me', {
        data: {
          password: deletePassword,
          confirmation: deleteConfirmation.trim()
        }
      });
      setDeleteModalOpen(false);
      dispatch(logout());
      dispatch(addToast({ type: 'success', message: res.data?.message || 'Account deleted.' }));
      navigate('/', { replace: true });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not delete account.' }));
    } finally {
      setDeletingAccount(false);
    }
  };

  useEffect(() => {
    if (user) {
      setUsername(user.username || '');
      setBio(user.bio || '');
      setPrivacy(user.privacy_settings || {});
      setNotifications(user.notification_preferences || {});
      if (user.preferences) setPreferences(user.preferences);
    }
  }, [user]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const res = await dispatch(
      updateProfile({
        username,
        bio,
        privacy_settings: privacy,
        notification_preferences: notifications
      })
    );
    if (updateProfile.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Profile updated!' }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not update profile.' }));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      dispatch(addToast({ type: 'error', message: 'New password must be at least 8 characters.' }));
      return;
    }
    if (newPassword !== confirmPassword) {
      dispatch(addToast({ type: 'error', message: 'New passwords do not match.' }));
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword,
        newPassword
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      dispatch(addToast({ type: 'success', message: res.data?.message || 'Password updated!' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not change password.' }));
    } finally {
      setChangingPassword(false);
    }
  };

  const handlePreferencesSave = async () => {
    const res = await dispatch(updatePreferences(preferences));
    if (updatePreferences.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Personalization preferences saved!' }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Could not save preferences.' }));
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      const res = await api.post('/users/avatar', formData);
      dispatch(setUser(res.data.user));
      dispatch(addToast({ type: 'success', message: 'Profile picture updated!' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Upload failed. Please try a JPG or PNG image.' }));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const toggleArrayPref = (key, value) => {
    const current = preferences[key] || [];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    setPreferences({ ...preferences, [key]: next });
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-primary to-accent text-2xl font-extrabold text-white">
              {user?.profile_picture ? (
                <img src={resolveMediaUrl(user.profile_picture)} alt={user.username} className="h-full w-full object-cover" />
              ) : (
                (user?.username || 'F')[0].toUpperCase()
              )}
            </div>
            <label
              className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-primary shadow-md ring-2 ring-primary/20 hover:bg-primary hover:text-white"
              title={uploadingAvatar ? 'Uploading...' : 'Upload profile picture'}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <input type="file" accept="image/*" onChange={handleAvatarUpload} disabled={uploadingAvatar} className="hidden" />
            </label>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-ink dark:text-white">@{user?.username}</h1>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              user?.is_verified
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
            }`}>
              {user?.is_verified ? 'Verified Account' : 'Email Unverified'}
            </span>
          </div>
        </div>
        <button type="button" onClick={() => dispatch(logout())} className="btn-secondary text-xs">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      {/* Progress & Badges */}
      <section className="card grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex items-center gap-5">
          <CircularProgress
            value={progress?.current_streak ?? user?.current_streak ?? 0}
            max={Math.max(7, (progress?.longest_streak ?? 7))}
            size={96}
            sublabel="streak"
          />
          <div className="space-y-1 text-sm">
            <p><span className="font-bold">{progress?.total_completed ?? 0}</span> Completed</p>
            <p><span className="font-bold">{progress?.total_saved ?? 0}</span> Bookmarks</p>
            <p><span className="font-bold">{progress?.longest_streak ?? user?.longest_streak ?? 0}</span> Best Streak</p>
          </div>
        </div>

        <div>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
            <Award className="h-4 w-4 text-accent" aria-hidden="true" />
            Achievement Badges
          </h2>
          {progress?.badges?.length ? (
            <div className="flex flex-wrap gap-2">
              {progress.badges.map((b) => (
                <div
                  key={b.badge_key}
                  className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs"
                  title={b.badge_description}
                >
                  <p className="font-bold text-primary">{b.badge_name}</p>
                  <p className="text-[10px] text-slate-500">{b.badge_description}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Complete your first devotion to unlock badges!</p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile & Privacy */}
        <form onSubmit={handleProfileSave} className="card space-y-4 p-6">
          <h2 className="text-base font-bold text-ink dark:text-white">Profile, Privacy &amp; Notifications</h2>
          <div>
            <label className="mb-1 block text-xs font-bold">Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Bio</label>
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="input resize-none" />
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-xs font-bold uppercase text-slate-400">Privacy Settings</p>
            {[
              ['profile_visible', 'Public profile visible to community'],
              ['show_streak', 'Show my devotional streak'],
              ['allow_tagging', 'Allow @mentions in comments']
            ].map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(privacy[key])}
                  onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                  className="rounded border-slate-300 text-primary focus:ring-primary"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-xs font-bold uppercase text-slate-400">Notification Preferences</p>
            {[
              ['daily_reminder', 'Daily devotion reminders'],
              ['community_replies', 'Comment replies & mentions'],
              ['group_messages', 'Prayer group chat alerts'],
              ['email_digest', 'Weekly email digest']
            ].map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(notifications[key])}
                  onChange={(e) => setNotifications({ ...notifications, [key]: e.target.checked })}
                  className="rounded border-slate-300 text-primary focus:ring-primary"
                />
                {label}
              </label>
            ))}
          </div>

          <button type="submit" className="btn-primary w-full">
            <Save className="h-4 w-4" aria-hidden="true" />
            Save Profile Settings
          </button>
        </form>

        {/* Personalization */}
        <section className="card space-y-5 p-6">
          <h2 className="text-base font-bold text-ink dark:text-white">Personalization</h2>

          <div>
            <label className="mb-1.5 block text-xs font-bold">Favorite Scripture Version</label>
            <div className="flex gap-2">
              {['NIV', 'ESV', 'KJV'].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPreferences({ ...preferences, scripture_version: v })}
                  className={preferences.scripture_version === v ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold">Notification Frequency</label>
            <select
              value={preferences.notification_frequency || 'daily'}
              onChange={(e) => setPreferences({ ...preferences, notification_frequency: e.target.value })}
              className="input"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="off">Off</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold">Preferred Worship Styles</label>
            <div className="flex flex-wrap gap-2">
              {WORSHIP_STYLES.map((style) => {
                const active = (preferences.worship_styles || []).includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleArrayPref('worship_styles', style)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active ? 'bg-accent text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold">Content Filters</label>
            <div className="flex flex-wrap gap-2">
              {CONTENT_FILTERS.map((topic) => {
                const active = (preferences.content_filters || []).includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleArrayPref('content_filters', topic)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active ? 'bg-secondary text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="button" onClick={handlePreferencesSave} className="btn-accent w-full">
            <Save className="h-4 w-4" aria-hidden="true" />
            Save Preferences
          </button>
        </section>
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink dark:text-white">
            <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
            Change Password
          </h2>
          <button
            type="button"
            onClick={() => setShowPasswords((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPasswords ? 'Hide' : 'Show'}
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            type={showPasswords ? 'text' : 'password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            autoComplete="current-password"
            className="input"
          />
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            autoComplete="new-password"
            className="input"
          />
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            autoComplete="new-password"
            className="input"
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={changingPassword} className="btn-primary">
            <Lock className="h-4 w-4" aria-hidden="true" />
            {changingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Blocked Users */}
      <section className="card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink dark:text-white">
          <ShieldOff className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Blocked Users ({blockedUsers.length})
        </h2>
        {blockedUsers.length === 0 ? (
          <p className="text-xs text-slate-500">
            You haven&rsquo;t blocked anyone. You can block abusive users when reporting a comment, prayer request, or group message.
          </p>
        ) : (
          <div className="space-y-2">
            {blockedUsers.map((bu) => (
              <div
                key={bu.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-darkborder"
              >
                <span className="font-semibold text-ink dark:text-white">@{bu.username}</span>
                <button
                  type="button"
                  onClick={() => handleUnblock(bu.id, bu.username)}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Legal Links */}
      <section className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-ink dark:text-white">Legal &amp; Privacy</h2>
          <p className="text-xs text-slate-500">Read our data handling practices and community guidelines.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/privacy" className="btn-secondary py-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Privacy Policy
          </Link>
          <Link to="/terms" className="btn-secondary py-1.5 text-xs">
            <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Terms of Service
          </Link>
        </div>
      </section>

      {/* Danger Zone — Delete Account (Apple 5.1.1(v) & Google Play Data Deletion) */}
      <section className="card border border-rose-200 bg-rose-50/40 p-6 space-y-3 dark:border-rose-900/60 dark:bg-rose-950/20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-rose-700 dark:text-rose-300">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Danger Zone — Delete Account
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Permanently delete your account, profile, sermon notes, bookmarks, comments, and devotional history. This action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeletePassword('');
              setDeleteConfirmation('');
              setDeleteModalOpen(true);
            }}
            className="shrink-0 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700"
          >
            Delete My Account
          </button>
        </div>
      </section>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Permanently Delete Account"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This permanently deletes <strong>@{user?.username}</strong> along with your profile, notes, bookmarks, comments, prayer requests, and reading history.
          </p>

          {user?.has_password !== false && user?.auth_provider !== 'google' && (
            <div>
              <label htmlFor="delete-acct-password" className="mb-1 block text-xs font-bold">
                Current Password
              </label>
              <input
                id="delete-acct-password"
                type="password"
                required
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your current password"
                className="input"
              />
            </div>
          )}

          {user?.auth_provider === 'google' && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Your account uses Google Sign-In, so no password is required.
            </p>
          )}

          <div>
            <label htmlFor="delete-acct-confirm" className="mb-1 block text-xs font-bold">
              Type <span className="font-mono text-rose-600">DELETE</span> to confirm
            </label>
            <input
              id="delete-acct-confirm"
              type="text"
              required
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="DELETE"
              className="input font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deletingAccount || deleteConfirmation.trim() !== 'DELETE'}
              className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {deletingAccount ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
