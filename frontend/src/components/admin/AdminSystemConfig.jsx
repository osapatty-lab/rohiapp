import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Save, Database, Shield, Palette, Bell, Wrench, Coins } from 'lucide-react';
import { updateAdminSettings, createSystemBackup, fetchSystemStatus } from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const DEFAULT_SETTINGS = {
  branding: { app_name: 'RohiApp', logo_url: '/rohi-logo.png', primary_color: '#009833', secondary_color: '#006B24', accent_color: '#D99B26' },
  notifications: { daily_push: true, email_digest: true, announcement_alerts: true, quiet_hours_start: '22:00', quiet_hours_end: '07:00' },
  maintenance: { enabled: false, message: 'RohiApp is undergoing scheduled maintenance.' },
  backup: { schedule: 'daily', retention_days: 30, time_utc: '02:00', auto_enabled: true },
  security: { session_timeout_minutes: 60, require_2fa_for_admins: false, max_login_attempts: 5, ip_allowlist: [] },
  currency: { code: 'GHS', symbol: '₵', locale: 'en-GH', label: 'Ghanaian Cedi' }
};

const CURRENCY_PRESETS = [
  { code: 'GHS', symbol: '₵', locale: 'en-GH', label: 'Ghanaian Cedi' },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', locale: 'en-IE', label: 'Euro' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'British Pound' },
  { code: 'NGN', symbol: '₦', locale: 'en-NG', label: 'Nigerian Naira' }
];

export default function AdminSystemConfig({ settings = {}, systemStatus }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => {
    setForm({
      branding: { ...DEFAULT_SETTINGS.branding, ...(settings.branding || {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications || {}) },
      maintenance: { ...DEFAULT_SETTINGS.maintenance, ...(settings.maintenance || {}) },
      backup: { ...DEFAULT_SETTINGS.backup, ...(settings.backup || {}) },
      security: { ...DEFAULT_SETTINGS.security, ...(settings.security || {}) },
      currency: { ...DEFAULT_SETTINGS.currency, ...(settings.currency || {}) }
    });
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await dispatch(updateAdminSettings(form));
    setSaving(false);
    if (updateAdminSettings.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'System configuration saved.' }));
      dispatch(fetchSystemStatus());
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to save configuration.' }));
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    const res = await dispatch(createSystemBackup());
    setBackingUp(false);
    if (createSystemBackup.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: `Backup created: ${res.payload.filename}` }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Backup failed.' }));
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Branding */}
        <div className="card p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Palette className="h-4 w-4 text-primary" /> Branding</h2>
          <div className="grid gap-3">
            <input type="text" placeholder="App Name" value={form.branding.app_name} onChange={(e) => setForm({ ...form, branding: { ...form.branding, app_name: e.target.value } })} className="input" />
            <input type="text" placeholder="Logo URL" value={form.branding.logo_url} onChange={(e) => setForm({ ...form, branding: { ...form.branding, logo_url: e.target.value } })} className="input" />
            <div className="grid grid-cols-3 gap-3 text-xs">
              {['primary_color', 'secondary_color', 'accent_color'].map((k) => (
                <label key={k} className="space-y-1">
                  <span className="capitalize text-slate-500">{k.replace('_', ' ')}</span>
                  <input type="color" value={form.branding[k]} onChange={(e) => setForm({ ...form, branding: { ...form.branding, [k]: e.target.value } })} className="h-9 w-full rounded-lg border border-slate-200" />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="card p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Bell className="h-4 w-4 text-primary" /> Notifications</h2>
          <div className="space-y-2.5 text-sm">
            {[
              ['daily_push', 'Daily Devotional Push Alerts'],
              ['email_digest', 'Weekly Email Digest'],
              ['announcement_alerts', 'Announcement Broadcasts']
            ].map(([k, label]) => (
              <label key={k} className="flex items-center justify-between">
                <span>{label}</span>
                <input type="checkbox" checked={Boolean(form.notifications[k])} onChange={(e) => setForm({ ...form, notifications: { ...form.notifications, [k]: e.target.checked } })} className="rounded text-primary" />
              </label>
            ))}
          </div>
        </div>

        {/* Maintenance */}
        <div className="card p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Wrench className="h-4 w-4 text-amber-600" /> Maintenance Mode</h2>
          <label className="flex items-center justify-between text-sm">
            <span>Enable Maintenance Mode</span>
            <input type="checkbox" checked={Boolean(form.maintenance.enabled)} onChange={(e) => setForm({ ...form, maintenance: { ...form.maintenance, enabled: e.target.checked } })} className="rounded text-primary" />
          </label>
          <textarea rows={2} value={form.maintenance.message} onChange={(e) => setForm({ ...form, maintenance: { ...form.maintenance, message: e.target.value } })} className="input text-xs" />
        </div>

        {/* Security */}
        <div className="card p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Shield className="h-4 w-4 text-primary" /> Security Controls</h2>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Session Timeout (min)</span>
              <input type="number" min="5" value={form.security.session_timeout_minutes} onChange={(e) => setForm({ ...form, security: { ...form.security, session_timeout_minutes: Number(e.target.value) } })} className="input" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Max Login Attempts</span>
              <input type="number" min="1" value={form.security.max_login_attempts} onChange={(e) => setForm({ ...form, security: { ...form.security, max_login_attempts: Number(e.target.value) } })} className="input" />
            </label>
          </div>
          <label className="flex items-center justify-between text-sm">
            <span>Require 2FA for Admins</span>
            <input type="checkbox" checked={Boolean(form.security.require_2fa_for_admins)} onChange={(e) => setForm({ ...form, security: { ...form.security, require_2fa_for_admins: e.target.checked } })} className="rounded text-primary" />
          </label>
        </div>

        {/* Currency */}
        <div className="card p-5 space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Coins className="h-4 w-4 text-accent" /> Currency Settings</h2>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Default Currency</span>
              <select
                value={form.currency.code}
                onChange={(e) => {
                  const preset = CURRENCY_PRESETS.find((p) => p.code === e.target.value) || form.currency;
                  setForm({ ...form, currency: { ...preset } });
                }}
                className="input"
              >
                {CURRENCY_PRESETS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.label} ({p.code} / {p.symbol})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Symbol</span>
              <input
                type="text"
                value={form.currency.symbol}
                onChange={(e) => setForm({ ...form, currency: { ...form.currency, symbol: e.target.value } })}
                className="input"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Display Name</span>
              <input
                type="text"
                value={form.currency.label}
                onChange={(e) => setForm({ ...form, currency: { ...form.currency, label: e.target.value } })}
                className="input"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Backups */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Database className="h-4 w-4 text-primary" /> Backup Schedule & Snapshots</h2>
          <button type="button" onClick={handleBackup} disabled={backingUp} className="btn-secondary py-1.5 text-xs">
            {backingUp ? 'Creating...' : 'Create Backup Now'}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <select value={form.backup.schedule} onChange={(e) => setForm({ ...form, backup: { ...form.backup, schedule: e.target.value } })} className="input">
            <option value="hourly">Hourly</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          <input type="number" min="1" placeholder="Retention days" value={form.backup.retention_days} onChange={(e) => setForm({ ...form, backup: { ...form.backup, retention_days: Number(e.target.value) } })} className="input" />
          <input type="time" value={form.backup.time_utc} onChange={(e) => setForm({ ...form, backup: { ...form.backup, time_utc: e.target.value } })} className="input" />
        </div>
        {(systemStatus?.backups || []).length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-1.5 pr-3">Filename</th>
                  <th className="py-1.5 pr-3">Size</th>
                  <th className="py-1.5 pr-3">Status</th>
                  <th className="py-1.5">Created</th>
                </tr>
              </thead>
              <tbody>
                {systemStatus.backups.map((b) => (
                  <tr key={b.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-1.5 pr-3 font-mono">{b.filename}</td>
                    <td className="py-1.5 pr-3">{Math.round((Number(b.size_bytes) || 0) / 1024)} KB</td>
                    <td className="py-1.5 pr-3 text-emerald-600 font-semibold">{b.status}</td>
                    <td className="py-1.5">{new Date(b.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save System Settings'}
        </button>
      </div>
    </form>
  );
}
