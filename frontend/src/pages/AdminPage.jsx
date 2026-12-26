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
  Music,
  Headphones,
  CalendarDays,
  HeartHandshake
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
  fetchAdminEvents,
  fetchAdminGroups,
  fetchAdminDonations,
  fetchAdminUsers,
  fetchAdminReports
} from '../store/slices/adminSlice';
import AdminDashboardOverview from '../components/admin/AdminDashboardOverview';
import AdminDevotionalsManager from '../components/admin/AdminDevotionalsManager';
import AdminAnnouncementsManager from '../components/admin/AdminAnnouncementsManager';
import AdminSocialMediaManager from '../components/admin/AdminSocialMediaManager';
import AdminAudioMeditationsManager from '../components/admin/AdminAudioMeditationsManager';
import AdminMediaLibraryManager from '../components/admin/AdminMediaLibraryManager';
import AdminEventsManager from '../components/admin/AdminEventsManager';
import AdminGroupsManager from '../components/admin/AdminGroupsManager';
import AdminDonationsManager from '../components/admin/AdminDonationsManager';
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
    churchEvents,
    groups,
    donations,
    donationsSummary,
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
      list.push({ id: 'events', label: 'Events', icon: CalendarDays });
      list.push({ id: 'groups', label: 'Groups', icon: Users });
    }
    if (canManageSocial || role === 'analytics_viewer') {
      list.push({ id: 'social', label: 'Social & Podcasts', icon: Radio });
    }
    if (canManageContent || canManageSocial || role === 'analytics_viewer') {
      list.push({ id: 'meditations', label: 'Audio Meditations', icon: Headphones });
      list.push({ id: 'media', label: 'Music & Videos', icon: Music });
    }
    if (isSuper) {
      list.push({ id: 'giving', label: 'Giving', icon: HeartHandshake });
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
      dispatch(fetchAdminEvents());
      dispatch(fetchAdminGroups());
      dispatch(fetchAdminReports());
    }
    if (canManageSocial || role === 'analytics_viewer') {
      dispatch(fetchMediaPlatforms());
      dispatch(fetchSocialLinks());
    }
    if (canManageContent || canManageSocial || role === 'analytics_viewer') {
      dispatch(fetchPodcastEpisodes());
      dispatch(fetchAdminWorshipSongs());
    }
    if (isSuper) {
      dispatch(fetchAdminUsers());
      dispatch(fetchAdminDonations());
    }
  }, [dispatch, canManageContent, canManageSocial, isSuper, role]);

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">RohiApp Admin Panel</h1>
          <p className="mt-1 text-sm text-slate-500">
            Content, events, music &amp; videos, Paystack giving, users, and system configuration.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {role.replace(/_/g, ' ')}
        </span>
      </div>

      <div
        className="flex flex-nowrap gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap"
        role="tablist"
        aria-label="Admin sections"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`${tab === id ? 'btn-primary' : 'btn-secondary'} shrink-0 whitespace-nowrap py-2 text-xs`}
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
      {tab === 'events' && (
        <AdminEventsManager events={churchEvents} canEdit={canManageContent} />
      )}
      {tab === 'groups' && (
        <AdminGroupsManager groups={groups} canEdit={canManageContent} />
      )}
      {tab === 'social' && (
        <AdminSocialMediaManager
          platforms={mediaPlatforms}
          episodes={podcastEpisodes}
          links={socialLinks}
          canEdit={canManageSocial}
          canEditEpisodes={canManageContent || canManageSocial}
        />
      )}
      {tab === 'meditations' && (
        <AdminAudioMeditationsManager
          episodes={podcastEpisodes}
          canEdit={canManageContent || canManageSocial}
        />
      )}
      {tab === 'media' && (
        <AdminMediaLibraryManager
          songs={worshipSongs}
          canEdit={canManageContent || canManageSocial}
        />
      )}
      {tab === 'giving' && isSuper && (
        <AdminDonationsManager donations={donations} summary={donationsSummary} />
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
