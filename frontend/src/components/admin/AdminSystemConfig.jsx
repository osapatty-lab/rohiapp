import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Save, Database, Shield, Palette, Bell, Wrench, Coins, Church, CreditCard, Mail } from 'lucide-react';
import api from '../../services/api';
import { updateAdminSettings, createSystemBackup, fetchSystemStatus } from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

const DEFAULT_SETTINGS = {
  branding: { app_name: 'RohiApp', logo_url: '/rohi-logo.png', primary_color: '#009833', secondary_color: '#006B24', accent_color: '#D99B26' },
  notifications: { daily_push: true, email_digest: true, announcement_alerts: true, quiet_hours_start: '22:00', quiet_hours_end: '07:00' },
  maintenance: { enabled: false, message: 'RohiApp is undergoing scheduled maintenance.' },
  backup: { schedule: 'daily', retention_days: 30, time_utc: '02:00', auto_enabled: true },
  security: { session_timeout_minutes: 60, require_2fa_for_admins: false, max_login_attempts: 5, ip_allowlist: [] },
  currency: { code: 'GHS', symbol: '₵', locale: 'en-GH', label: 'Ghanaian Cedi' },
  church_info: {
    name: 'Rohi Fellowship Church',
    tagline: 'Raising a Spirit-led generation rooted in Scripture',
    about: 'We are a vibrant, welcoming community passionate about daily devotion, authentic worship, and serving our city.',
    address: '14 Independence Avenue, Osu, Accra, Ghana',
    latitude: 5.56,
    longitude: -0.1816,
    map_query: 'Osu, Accra, Ghana',
    phone: '+233 30 200 1234',
    whatsapp: '+233502001234',
    email: 'hello@rohiapp.church',
    service_times: 'Sundays 8:00 AM & 10:30 AM • Wednesdays 6:30 PM (Bible Study)'
  },
  paystack: {
    enabled: false,
    test_mode: true,
    public_key: '',
    secret_key: '',
    has_public_key: false,
    has_secret_key: false,
    categories: 'Tithe, Offering, Missions, Building Fund, Welfare',
    preset_amounts: '20, 50, 100, 200, 500'
  },
  oauth: {
    google_client_id: ''
  },
  smtp: {
    provider: 'brevo',
    api_key: '',
    has_api_key: false,
    host: '',
    port: 587,
    user: '',
    pass: '',
    from: '',
    has_pass: false
  }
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
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');

  useEffect(() => {
    const ps = settings.paystack || {};
    setForm({
      branding: { ...DEFAULT_SETTINGS.branding, ...(settings.branding || {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications || {}) },
      maintenance: { ...DEFAULT_SETTINGS.maintenance, ...(settings.maintenance || {}) },
      backup: { ...DEFAULT_SETTINGS.backup, ...(settings.backup || {}) },
      security: { ...DEFAULT_SETTINGS.security, ...(settings.security || {}) },
      currency: { ...DEFAULT_SETTINGS.currency, ...(settings.currency || {}) },
      church_info: { ...DEFAULT_SETTINGS.church_info, ...(settings.church_info || {}) },
      paystack: {
        ...DEFAULT_SETTINGS.paystack,
        ...ps,
        public_key: '',
        secret_key: '',
        categories: Array.isArray(ps.categories) ? ps.categories.join(', ') : ps.categories || DEFAULT_SETTINGS.paystack.categories,
        preset_amounts: Array.isArray(ps.preset_amounts) ? ps.preset_amounts.join(', ') : ps.preset_amounts || DEFAULT_SETTINGS.paystack.preset_amounts
      },
      oauth: { ...DEFAULT_SETTINGS.oauth, ...(settings.oauth || {}) },
      smtp: {
        ...DEFAULT_SETTINGS.smtp,
        ...(settings.smtp || {}),
        pass: '',
        api_key: ''
      }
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

  const handleTestEmail = async () => {
    setTestingEmail(true);
    try {
      const res = await api.post('/admin/settings/test-email', { email: testEmailTo.trim() || undefined });
      dispatch(addToast({ type: 'success', message: res.data.message || 'Test email sent!' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Test email failed.' }));
    } finally {
      setTestingEmail(false);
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

        {/* Church Info & Location */}
        <div className="card p-5 space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Church className="h-4 w-4 text-primary" /> Church Info &amp; Location (About Page)</h2>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <input type="text" placeholder="Church Name" value={form.church_info.name} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, name: e.target.value } })} className="input" />
            <input type="text" placeholder="Tagline" value={form.church_info.tagline} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, tagline: e.target.value } })} className="input" />
            <input type="text" placeholder="Physical Address" value={form.church_info.address} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, address: e.target.value } })} className="input" />
            <input type="text" placeholder="Google Maps Search Query" value={form.church_info.map_query} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, map_query: e.target.value } })} className="input" />
            <input type="number" step="0.0001" placeholder="Latitude (e.g. 5.5600)" value={form.church_info.latitude} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, latitude: Number(e.target.value) } })} className="input" />
            <input type="number" step="0.0001" placeholder="Longitude (e.g. -0.1816)" value={form.church_info.longitude} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, longitude: Number(e.target.value) } })} className="input" />
            <input type="text" placeholder="Phone Number" value={form.church_info.phone} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, phone: e.target.value } })} className="input" />
            <input type="text" placeholder="WhatsApp Number (digits + country code)" value={form.church_info.whatsapp} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, whatsapp: e.target.value } })} className="input" />
            <input type="email" placeholder="Contact Email" value={form.church_info.email} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, email: e.target.value } })} className="input" />
            <input type="text" placeholder="Service Times" value={form.church_info.service_times} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, service_times: e.target.value } })} className="input" />
          </div>
          <textarea rows={2} placeholder="Brief description about your church..." value={form.church_info.about} onChange={(e) => setForm({ ...form, church_info: { ...form.church_info, about: e.target.value } })} className="input text-xs" />
        </div>

        {/* Paystack Giving Configuration */}
        <div className="card p-5 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold"><CreditCard className="h-4 w-4 text-primary" /> Paystack Giving Configuration (Offerings &amp; Donations)</h2>
            <div className="flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${form.paystack.has_public_key ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {form.paystack.has_public_key ? 'Public key: Saved' : 'Public key: Missing'}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${form.paystack.has_secret_key ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {form.paystack.has_secret_key ? 'Secret key: Saved' : 'Secret key: Missing'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(form.paystack.enabled)} onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, enabled: e.target.checked } })} className="rounded text-primary" />
              Enable online giving
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(form.paystack.test_mode)} onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, test_mode: e.target.checked } })} className="rounded text-primary" />
              Test Mode
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Paystack Public Key (leave blank to keep saved key)</span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={form.paystack.has_public_key ? 'Saved securely — leave blank to keep' : 'Enter Paystack Public Key'}
                value={form.paystack.public_key}
                onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, public_key: e.target.value } })}
                className="input"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Paystack Secret Key (leave blank to keep saved key)</span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={form.paystack.has_secret_key ? 'Saved securely — leave blank to keep' : 'Enter Paystack Secret Key'}
                value={form.paystack.secret_key}
                onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, secret_key: e.target.value } })}
                className="input"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Giving Categories (comma-separated)</span>
              <input type="text" value={form.paystack.categories} onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, categories: e.target.value } })} className="input" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Preset Amounts (comma-separated)</span>
              <input type="text" value={form.paystack.preset_amounts} onChange={(e) => setForm({ ...form, paystack: { ...form.paystack, preset_amounts: e.target.value } })} className="input" />
            </label>
          </div>
        </div>
      </div>

      {/* Google Sign-In & Church Email (SMTP) */}
      <div className="card p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Mail className="h-4 w-4 text-primary" /> Google Sign-In &amp; Church Emails (SMTP)
        </h2>
        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <label className="space-y-1 md:col-span-2">
            <span className="font-semibold text-slate-500">Google OAuth Client ID (enables real Gmail account picker)</span>
            <input
              type="text"
              placeholder="1234567890-xxxxx.apps.googleusercontent.com"
              value={form.oauth.google_client_id}
              onChange={(e) => setForm({ ...form, oauth: { ...form.oauth, google_client_id: e.target.value } })}
              className="input"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-semibold text-slate-500">Email Delivery Method</span>
            <select
              value={form.smtp.provider || 'brevo'}
              onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, provider: e.target.value } })}
              className="input"
            >
              <option value="brevo">Brevo — Free HTTPS API (Recommended for Render, 300 free emails/day)</option>
              <option value="resend">Resend — Free HTTPS API</option>
              <option value="smtp">Standard SMTP (Local / Paid Servers Only)</option>
            </select>
          </label>

          {(form.smtp.provider === 'brevo' || form.smtp.provider === 'resend') ? (
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-500">
                {form.smtp.provider === 'brevo' ? 'Brevo' : 'Resend'} API Key{' '}
                {form.smtp.has_api_key ? '(Saved — leave blank to keep)' : ''}
              </span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={form.smtp.has_api_key ? '•••••••• (saved)' : form.smtp.provider === 'brevo' ? 'xkeysib-...' : 're_...'}
                value={form.smtp.api_key}
                onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, api_key: e.target.value } })}
                className="input"
              />
            </label>
          ) : (
            <>
              <div className="md:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                Note: Free cloud hosts like Render block outbound SMTP ports (25/465/587). Use <strong>Brevo (Free HTTPS API)</strong> above so emails send reliably from Render.
              </div>
              <label className="space-y-1">
                <span className="font-semibold text-slate-500">SMTP Host (e.g., smtp.gmail.com)</span>
                <input
                  type="text"
                  placeholder="smtp.gmail.com"
                  value={form.smtp.host}
                  onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, host: e.target.value } })}
                  className="input"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-500">SMTP Port</span>
                <input
                  type="number"
                  placeholder="587"
                  value={form.smtp.port}
                  onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, port: Number(e.target.value) || 587 } })}
                  className="input"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-500">SMTP Username (Church Email)</span>
                <input
                  type="text"
                  placeholder="hello@therohichurch.org"
                  value={form.smtp.user}
                  onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, user: e.target.value } })}
                  className="input"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-500">
                  SMTP Password / App Password {form.smtp.has_pass ? '(Saved — leave blank to keep)' : ''}
                </span>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder={form.smtp.has_pass ? '•••••••• (saved)' : 'Enter app password'}
                  value={form.smtp.pass}
                  onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, pass: e.target.value } })}
                  className="input"
                />
              </label>
            </>
          )}

          <label className="space-y-1 md:col-span-2">
            <span className="font-semibold text-slate-500">From Address (emails are automatically signed by your Church Name)</span>
            <input
              type="text"
              placeholder="The Rohi Church <hello@therohichurch.org>"
              value={form.smtp.from}
              onChange={(e) => setForm({ ...form, smtp: { ...form.smtp, from: e.target.value } })}
              className="input"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="email"
            placeholder="Send test email to..."
            value={testEmailTo}
            onChange={(e) => setTestEmailTo(e.target.value)}
            className="input max-w-xs text-xs"
          />
          <button type="button" onClick={handleTestEmail} disabled={testingEmail} className="btn-secondary py-1.5 text-xs">
            {testingEmail ? 'Sending...' : 'Send Test Email'}
          </button>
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
