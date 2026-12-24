import React from 'react';
import {
  Users,
  BookOpen,
  Megaphone,
  Radio,
  Activity,
  ShieldAlert,
  Server,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Coins
} from 'lucide-react';

function formatUptime(seconds = 0) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

export default function AdminDashboardOverview({ analytics, systemStatus, reports = [] }) {
  const pendingReports = reports.filter((r) => r.status === 'pending');

  const statCards = [
    { label: 'Total Users', value: analytics?.totalUsers ?? 0, sub: `${analytics?.dau ?? 0} active (DAU)`, icon: Users, tone: 'text-primary' },
    { label: 'Devotionals', value: analytics?.totalDevotions ?? 0, sub: `${analytics?.publishedDevotions ?? 0} published · ${analytics?.draftDevotions ?? 0} draft`, icon: BookOpen, tone: 'text-primary' },
    { label: 'Announcements', value: analytics?.totalAnnouncements ?? 0, sub: `${analytics?.activeAnnouncements ?? 0} active`, icon: Megaphone, tone: 'text-accent' },
    { label: 'Social & Podcasts', value: analytics?.totalEpisodes ?? 0, sub: `${analytics?.activePlatforms ?? 0} active platforms`, icon: Radio, tone: 'text-secondary' },
    { label: 'Completion Rate', value: `${analytics?.completionRate ?? 0}%`, sub: `${analytics?.totalCompletions ?? 0} completions`, icon: Activity, tone: 'text-primary' },
    { label: 'Bookmarks & Shares', value: analytics?.totalBookmarks ?? 0, sub: `${analytics?.totalShares ?? 0} shares`, icon: CheckCircle2, tone: 'text-secondary' },
    { label: 'Community', value: analytics?.totalComments ?? 0, sub: `${analytics?.totalPrayers ?? 0} prayers · ${analytics?.totalGroups ?? 0} groups`, icon: Users, tone: 'text-primary' },
    { label: 'Pending Reports', value: analytics?.pendingReports ?? pendingReports.length, sub: pendingReports.length ? 'Needs review' : 'All clear', icon: ShieldAlert, tone: pendingReports.length ? 'text-rose-600' : 'text-emerald-600' },
    {
      label: `Giving (${analytics?.currency?.code || 'GHS'})`,
      value: analytics?.givingSummary?.formattedTotal || `${analytics?.currency?.symbol || '₵'}0.00`,
      sub: `${analytics?.currency?.label || 'Ghanaian Cedi'} · Server-calculated`,
      icon: Coins,
      tone: 'text-accent'
    }
  ];

  const recentActivity = analytics?.recentActivity || systemStatus?.recentAuditLogs || [];

  return (
    <div className="space-y-6">
      {/* Quick Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, sub, icon: Icon, tone }) => (
          <div key={label} className="card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
            </div>
            <p className={`mt-2 text-3xl font-extrabold ${tone}`}>{value}</p>
            <p className="mt-1 text-xs text-slate-500">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* System Health */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
              <Server className="h-4 w-4 text-primary" aria-hidden="true" />
              System Health
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                systemStatus?.dbStatus === 'connected'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {systemStatus?.apiStatus === 'healthy' ? 'Operational' : 'Checking...'}
            </span>
          </div>
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Database Ping</dt>
              <dd className={`font-semibold ${systemStatus?.dbLatencyMs > 500 ? 'text-rose-600' : 'text-primary'}`}>
                {systemStatus ? `${systemStatus.dbLatencyMs} ms` : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Memory (Heap)</dt>
              <dd className="font-semibold">
                {systemStatus ? `${systemStatus.memory.heapUsedMB} / ${systemStatus.memory.heapTotalMB} MB` : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Uptime</dt>
              <dd className="font-semibold">{systemStatus ? formatUptime(systemStatus.uptimeSeconds) : '—'}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Maintenance Mode</dt>
              <dd className="font-semibold">
                {systemStatus?.maintenanceMode ? (
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Enabled
                  </span>
                ) : (
                  <span className="text-emerald-600">Disabled</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Node Runtime</dt>
              <dd className="font-mono text-xs">{systemStatus?.nodeVersion || '—'}</dd>
            </div>
          </dl>
        </div>

        {/* Recent Activity Timeline */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white mb-4">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            Recent Admin Activity
          </h2>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No recent audit events recorded yet.</p>
          ) : (
            <ul className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 dark:border-darkborder"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink dark:text-emerald-50">
                      <span className="text-primary">@{item.admin_username || 'system'}</span>{' '}
                      <span className="font-normal text-slate-500">performed</span>{' '}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                        {item.action}
                      </code>
                    </p>
                    {item.target_type && (
                      <p className="text-xs text-slate-400">
                        Target: {item.target_type} {item.target_id ? `#${item.target_id}` : ''}
                      </p>
                    )}
                  </div>
                  <time className="shrink-0 text-xs text-slate-400">
                    {new Date(item.created_at).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Notification Center Summary */}
      <div className="card p-5">
        <h2 className="text-sm font-bold text-ink dark:text-white mb-3">Notification Center</h2>
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 font-semibold text-primary">
            {analytics?.draftDevotions ?? 0} draft devotionals awaiting publish
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1.5 font-semibold text-amber-800 dark:text-amber-200">
            {analytics?.activeAnnouncements ?? 0} live announcements
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${
              pendingReports.length
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
            }`}
          >
            {pendingReports.length} moderation report{pendingReports.length === 1 ? '' : 's'} pending
          </span>
        </div>
      </div>
    </div>
  );
}
