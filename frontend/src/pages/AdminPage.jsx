import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  BarChart3,
  FileText,
  Megaphone,
  Radio,
  Users,
  Settings,
  Flag,
  ShieldCheck,
  Music
} from 'lucide-react';
import {
  fetchAdminAnalytics,
  fetchSystemStatus,
  fetchAdminSettings,
  fetchAdminDevotions,
  fetchAnnouncements,
  fetchMediaPlatforms,
  fetchPodcastEpisodes,
  fetchSocialLinks,
  fetchAdminWorshipSongs,
  fetchAdminUsers,
  fetchAdminReports
} from '../store/slices/adminSlice';
import AdminDashboardOverview from '../components/admin/AdminDashboardOverview';
import AdminDevotionalsManager from '../components/admin/AdminDevotionalsManager';
import AdminAnnouncementsManager from '../components/admin/AdminAnnouncementsManager';
import AdminSocialMediaManager from '../components/admin/AdminSocialMediaManager';
import AdminMediaLibraryManager from '../components/admin/AdminMediaLibraryManager';
import AdminUsersManager from '../components/admin/AdminUsersManager';
import AdminSystemConfig from '../components/admin/AdminSystemConfig';
import AdminReportsManager from '../components/admin/AdminReportsManager';

export default function AdminPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    analytics,
    systemStatus,
    settings,
    devotions,
    announcements,
    mediaPlatforms,
    podcastEpisodes,
    socialLinks,
    worshipSongs,
    users,
    reports
  } = useSelector((state) => state.admin);

  const role = user?.role || 'analytics_viewer';
  const isSuper = role === 'admin' || role === 'super_admin';
  const canManageContent = isSuper || role === 'content_manager';
  const canManageSocial = isSuper || role === 'social_media_manager';

  const tabs = useMemo(() => {
    const list = [{ id: 'overview', label: 'Overview', icon: BarChart3 }];
    if (canManageContent || role === 'analytics_viewer') {
      list.push({ id: 'devotionals', label: 'Devotionals', icon: FileText });
      list.push({ id: 'announcements', label: 'Announcements', icon: Megaphone });
    }
    if (canManageSocial || role === 'analytics_viewer') {
      list.push({ id: 'social', label: 'Social & Podcasts', icon: Radio });
    }
    if (canManageContent || canManageSocial || role === 'analytics_viewer') {
      list.push({ id: 'media', label: 'Music & Videos', icon: Music });
    }
    if (isSuper) {
      list.push({ id: 'users', label: 'Users', icon: Users });
      list.push({ id: 'settings', label: 'System Config', icon: Settings });
    }
    if (canManageContent || role === 'analytics_viewer') {
      list.push({ id: 'reports', label: 'Reports', icon: Flag });
    }
    return list;
  }, [canManageContent, canManageSocial, isSuper, role]);

  const [tab, setTab] = useState('overview');

  useEffect(() => {
    dispatch(fetchAdminAnalytics());
    dispatch(fetchSystemStatus());
    dispatch(fetchAdminSettings());
    if (canManageContent || role === 'analytics_viewer') {
      dispatch(fetchAdminDevotions());
      dispatch(fetchAnnouncements());
      dispatch(fetchAdminReports());
    }
    if (canManageSocial || role === 'analytics_viewer') {
      dispatch(fetchMediaPlatforms());
      dispatch(fetchPodcastEpisodes());
      dispatch(fetchSocialLinks());
    }
    if (canManageContent || canManageSocial || role === 'analytics_viewer') {
      dispatch(fetchAdminWorshipSongs());
    }
    if (isSuper) {
      dispatch(fetchAdminUsers());
    }
  }, [dispatch, canManageContent, canManageSocial, isSuper, role]);

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">RohiApp Admin Panel</h1>
          <p className="mt-1 text-sm text-slate-500">
            Content management, social media &amp; podcast integrations, user controls, and system configuration.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {role.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={tab === id ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <AdminDashboardOverview analytics={analytics} systemStatus={systemStatus} reports={reports} />
      )}
      {tab === 'devotionals' && (
        <AdminDevotionalsManager devotions={devotions} canEdit={canManageContent} />
      )}
      {tab === 'announcements' && (
        <AdminAnnouncementsManager announcements={announcements} canEdit={canManageContent} />
      )}
      {tab === 'social' && (
        <AdminSocialMediaManager
          platforms={mediaPlatforms}
          episodes={podcastEpisodes}
          links={socialLinks}
          canEdit={canManageSocial}
        />
      )}
      {tab === 'media' && (
        <AdminMediaLibraryManager
          songs={worshipSongs}
          canEdit={canManageContent || canManageSocial}
        />
      )}
      {tab === 'users' && isSuper && <AdminUsersManager users={users} />}
      {tab === 'settings' && isSuper && (
        <AdminSystemConfig settings={settings} systemStatus={systemStatus} />
      )}
      {tab === 'reports' && (
        <AdminReportsManager reports={reports} canEdit={canManageContent} />
      )}
    </div>
  );
}
