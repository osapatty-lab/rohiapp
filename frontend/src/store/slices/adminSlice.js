import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

const errMsg = (err, fallback) => err.response?.data?.error || fallback;

// Analytics & System
export const fetchAdminAnalytics = createAsyncThunk('admin/analytics', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/analytics');
    return res.data.analytics;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load analytics'));
  }
});

export const fetchSystemStatus = createAsyncThunk('admin/systemStatus', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/system-status');
    return res.data.status;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load system status'));
  }
});

export const fetchAdminSettings = createAsyncThunk('admin/settings', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/settings');
    return res.data.settings;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load settings'));
  }
});

export const updateAdminSettings = createAsyncThunk('admin/updateSettings', async (settings, { rejectWithValue }) => {
  try {
    const res = await api.put('/admin/settings/update', { settings });
    return res.data.settings;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update settings'));
  }
});

export const createSystemBackup = createAsyncThunk('admin/createBackup', async (_, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/backup/create');
    return res.data.backup;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create backup'));
  }
});

export const fetchAuditLogs = createAsyncThunk('admin/auditLogs', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/audit-logs');
    return res.data.logs;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load audit logs'));
  }
});

// Devotionals
export const fetchAdminDevotions = createAsyncThunk('admin/devotions', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/devotionals/list');
    return res.data.devotions;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load devotions'));
  }
});

export const createAdminDevotion = createAsyncThunk('admin/createDevotion', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/devotionals/create', payload);
    return res.data.devotion;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create devotion'));
  }
});

export const updateAdminDevotion = createAsyncThunk('admin/updateDevotion', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/devotionals/update/${id}`, data);
    return res.data.devotion;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update devotion'));
  }
});

export const deleteAdminDevotion = createAsyncThunk('admin/deleteDevotion', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/devotionals/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete devotion'));
  }
});

// Announcements
export const fetchAnnouncements = createAsyncThunk('admin/announcements', async (params = {}, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/announcements/list', { params });
    return res.data.announcements;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load announcements'));
  }
});

export const createAnnouncement = createAsyncThunk('admin/createAnnouncement', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/announcements/create', payload);
    return res.data.announcement;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create announcement'));
  }
});

export const updateAnnouncement = createAsyncThunk('admin/updateAnnouncement', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/announcements/update/${id}`, data);
    return res.data.announcement;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update announcement'));
  }
});

export const deleteAnnouncement = createAsyncThunk('admin/deleteAnnouncement', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/announcements/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete announcement'));
  }
});

// Media Platforms
export const fetchMediaPlatforms = createAsyncThunk('admin/mediaPlatforms', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/media-platforms/list');
    return res.data.platforms;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load media platforms'));
  }
});

export const createMediaPlatform = createAsyncThunk('admin/createMediaPlatform', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/media-platforms/create', payload);
    return res.data.platform;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create media platform'));
  }
});

export const updateMediaPlatform = createAsyncThunk('admin/updateMediaPlatform', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/media-platforms/update/${id}`, data);
    return res.data.platform;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update media platform'));
  }
});

export const deleteMediaPlatform = createAsyncThunk('admin/deleteMediaPlatform', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/media-platforms/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete media platform'));
  }
});

// Podcast Episodes
export const fetchPodcastEpisodes = createAsyncThunk('admin/podcastEpisodes', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/podcast-episodes/list');
    return res.data.episodes;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load podcast episodes'));
  }
});

export const createPodcastEpisode = createAsyncThunk('admin/createPodcastEpisode', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/podcast-episodes/create', payload);
    return res.data.episode;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create podcast episode'));
  }
});

export const updatePodcastEpisode = createAsyncThunk('admin/updatePodcastEpisode', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/podcast-episodes/update/${id}`, data);
    return res.data.episode;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update podcast episode'));
  }
});

export const deletePodcastEpisode = createAsyncThunk('admin/deletePodcastEpisode', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/podcast-episodes/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete podcast episode'));
  }
});

// Social Links
export const fetchSocialLinks = createAsyncThunk('admin/socialLinks', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/social-links/list');
    return res.data.links;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load social links'));
  }
});

export const createSocialLink = createAsyncThunk('admin/createSocialLink', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/social-links/create', payload);
    return res.data.link;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create social link'));
  }
});

export const updateSocialLink = createAsyncThunk('admin/updateSocialLink', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/social-links/update/${id}`, data);
    return res.data.link;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update social link'));
  }
});

export const deleteSocialLink = createAsyncThunk('admin/deleteSocialLink', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/social-links/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete social link'));
  }
});

// Worship Media Library (Music & Videos)
export const fetchAdminWorshipSongs = createAsyncThunk('admin/worshipSongs', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/worship-songs/list');
    return res.data.songs;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load music & videos'));
  }
});

export const createAdminWorshipSong = createAsyncThunk('admin/createWorshipSong', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/worship-songs/create', payload);
    return res.data.song;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to add media item'));
  }
});

export const updateAdminWorshipSong = createAsyncThunk('admin/updateWorshipSong', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/worship-songs/update/${id}`, data);
    return res.data.song;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update media item'));
  }
});

export const deleteAdminWorshipSong = createAsyncThunk('admin/deleteWorshipSong', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/worship-songs/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete media item'));
  }
});

// Users
export const fetchAdminUsers = createAsyncThunk('admin/users', async (params = {}, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/users/list', { params });
    return res.data.users;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load users'));
  }
});

export const updateAdminUser = createAsyncThunk('admin/updateUser', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/users/update/${id}`, data);
    return res.data.user;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update user'));
  }
});

export const banAdminUser = createAsyncThunk('admin/banUser', async ({ id, reason = '' }, { rejectWithValue }) => {
  try {
    const res = await api.post(`/admin/users/ban/${id}`, { reason });
    return res.data.user;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to ban user'));
  }
});

export const unbanAdminUser = createAsyncThunk('admin/unbanUser', async (id, { rejectWithValue }) => {
  try {
    const res = await api.post(`/admin/users/unban/${id}`);
    return res.data.user;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to unban user'));
  }
});

export const deleteAdminUser = createAsyncThunk('admin/deleteUser', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/users/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete user'));
  }
});

// Reports
export const fetchAdminReports = createAsyncThunk('admin/reports', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/reports');
    return res.data.reports;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load reports'));
  }
});

export const updateAdminReport = createAsyncThunk('admin/updateReport', async ({ id, status }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/reports/${id}`, { status });
    return res.data.report;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update report'));
  }
});

// Church Calendar Events
export const fetchAdminEvents = createAsyncThunk('admin/events', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/events/list');
    return res.data.events;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load events'));
  }
});

export const createChurchEvent = createAsyncThunk('admin/createEvent', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/events/create', payload);
    return res.data.event;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create event'));
  }
});

export const updateChurchEvent = createAsyncThunk('admin/updateEvent', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/events/update/${id}`, data);
    return res.data.event;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update event'));
  }
});

export const deleteChurchEvent = createAsyncThunk('admin/deleteEvent', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/events/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete event'));
  }
});

// Donations / Offerings (Paystack)
export const fetchAdminDonations = createAsyncThunk('admin/donations', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/donations');
    return res.data;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load donations'));
  }
});

// Community Groups (Admin CRUD)
export const fetchAdminGroups = createAsyncThunk('admin/groups', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/groups/list');
    return res.data.groups;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to load community groups'));
  }
});

export const createAdminGroup = createAsyncThunk('admin/createGroup', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/groups/create', payload);
    return res.data.group;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to create group'));
  }
});

export const updateAdminGroup = createAsyncThunk('admin/updateGroup', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/admin/groups/update/${id}`, data);
    return res.data.group;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to update group'));
  }
});

export const deleteAdminGroup = createAsyncThunk('admin/deleteGroup', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/admin/groups/delete/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(errMsg(err, 'Failed to delete group'));
  }
});

const adminSlice = createSlice({
  name: 'admin',
  initialState: {
    analytics: null,
    systemStatus: null,
    settings: {},
    auditLogs: [],
    devotions: [],
    announcements: [],
    mediaPlatforms: [],
    podcastEpisodes: [],
    socialLinks: [],
    worshipSongs: [],
    churchEvents: [],
    donations: [],
    donationsSummary: null,
    groups: [],
    users: [],
    reports: [],
    loading: false
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminAnalytics.fulfilled, (state, action) => {
        state.analytics = action.payload;
      })
      .addCase(fetchSystemStatus.fulfilled, (state, action) => {
        state.systemStatus = action.payload;
      })
      .addCase(fetchAdminSettings.fulfilled, (state, action) => {
        state.settings = action.payload;
      })
      .addCase(updateAdminSettings.fulfilled, (state, action) => {
        state.settings = action.payload;
      })
      .addCase(createSystemBackup.fulfilled, (state, action) => {
        if (state.systemStatus) {
          state.systemStatus.backups = [action.payload, ...(state.systemStatus.backups || [])];
        }
      })
      .addCase(fetchAuditLogs.fulfilled, (state, action) => {
        state.auditLogs = action.payload;
      })
      // Devotions
      .addCase(fetchAdminDevotions.fulfilled, (state, action) => {
        state.devotions = action.payload;
      })
      .addCase(createAdminDevotion.fulfilled, (state, action) => {
        state.devotions.unshift(action.payload);
      })
      .addCase(updateAdminDevotion.fulfilled, (state, action) => {
        const idx = state.devotions.findIndex((d) => d.id === action.payload.id);
        if (idx !== -1) state.devotions[idx] = action.payload;
      })
      .addCase(deleteAdminDevotion.fulfilled, (state, action) => {
        state.devotions = state.devotions.filter((d) => d.id !== action.payload);
      })
      // Announcements
      .addCase(fetchAnnouncements.fulfilled, (state, action) => {
        state.announcements = action.payload;
      })
      .addCase(createAnnouncement.fulfilled, (state, action) => {
        state.announcements.unshift(action.payload);
      })
      .addCase(updateAnnouncement.fulfilled, (state, action) => {
        const idx = state.announcements.findIndex((a) => a.id === action.payload.id);
        if (idx !== -1) state.announcements[idx] = action.payload;
      })
      .addCase(deleteAnnouncement.fulfilled, (state, action) => {
        state.announcements = state.announcements.filter((a) => a.id !== action.payload);
      })
      // Media Platforms
      .addCase(fetchMediaPlatforms.fulfilled, (state, action) => {
        state.mediaPlatforms = action.payload;
      })
      .addCase(createMediaPlatform.fulfilled, (state, action) => {
        state.mediaPlatforms.unshift(action.payload);
      })
      .addCase(updateMediaPlatform.fulfilled, (state, action) => {
        const idx = state.mediaPlatforms.findIndex((p) => p.id === action.payload.id);
        if (idx !== -1) state.mediaPlatforms[idx] = action.payload;
      })
      .addCase(deleteMediaPlatform.fulfilled, (state, action) => {
        state.mediaPlatforms = state.mediaPlatforms.filter((p) => p.id !== action.payload);
      })
      // Podcast Episodes
      .addCase(fetchPodcastEpisodes.fulfilled, (state, action) => {
        state.podcastEpisodes = action.payload;
      })
      .addCase(createPodcastEpisode.fulfilled, (state, action) => {
        state.podcastEpisodes.unshift(action.payload);
      })
      .addCase(updatePodcastEpisode.fulfilled, (state, action) => {
        const idx = state.podcastEpisodes.findIndex((e) => e.id === action.payload.id);
        if (idx !== -1) state.podcastEpisodes[idx] = action.payload;
      })
      .addCase(deletePodcastEpisode.fulfilled, (state, action) => {
        state.podcastEpisodes = state.podcastEpisodes.filter((e) => e.id !== action.payload);
      })
      // Social Links
      .addCase(fetchSocialLinks.fulfilled, (state, action) => {
        state.socialLinks = action.payload;
      })
      .addCase(createSocialLink.fulfilled, (state, action) => {
        state.socialLinks.push(action.payload);
      })
      .addCase(updateSocialLink.fulfilled, (state, action) => {
        const idx = state.socialLinks.findIndex((l) => l.id === action.payload.id);
        if (idx !== -1) state.socialLinks[idx] = action.payload;
      })
      .addCase(deleteSocialLink.fulfilled, (state, action) => {
        state.socialLinks = state.socialLinks.filter((l) => l.id !== action.payload);
      })
      // Worship Media Library
      .addCase(fetchAdminWorshipSongs.fulfilled, (state, action) => {
        state.worshipSongs = action.payload;
      })
      .addCase(createAdminWorshipSong.fulfilled, (state, action) => {
        state.worshipSongs.unshift(action.payload);
      })
      .addCase(updateAdminWorshipSong.fulfilled, (state, action) => {
        const idx = state.worshipSongs.findIndex((s) => s.id === action.payload.id);
        if (idx !== -1) state.worshipSongs[idx] = action.payload;
      })
      .addCase(deleteAdminWorshipSong.fulfilled, (state, action) => {
        state.worshipSongs = state.worshipSongs.filter((s) => s.id !== action.payload);
      })
      // Users
      .addCase(fetchAdminUsers.fulfilled, (state, action) => {
        state.users = action.payload;
      })
      .addCase(updateAdminUser.fulfilled, (state, action) => {
        const idx = state.users.findIndex((u) => u.id === action.payload.id);
        if (idx !== -1) state.users[idx] = { ...state.users[idx], ...action.payload };
      })
      .addCase(banAdminUser.fulfilled, (state, action) => {
        const idx = state.users.findIndex((u) => u.id === action.payload.id);
        if (idx !== -1) state.users[idx] = { ...state.users[idx], ...action.payload };
      })
      .addCase(unbanAdminUser.fulfilled, (state, action) => {
        const idx = state.users.findIndex((u) => u.id === action.payload.id);
        if (idx !== -1) state.users[idx] = { ...state.users[idx], ...action.payload };
      })
      .addCase(deleteAdminUser.fulfilled, (state, action) => {
        state.users = state.users.filter((u) => u.id !== action.payload);
      })
      // Reports
      .addCase(fetchAdminReports.fulfilled, (state, action) => {
        state.reports = action.payload;
      })
      .addCase(updateAdminReport.fulfilled, (state, action) => {
        const idx = state.reports.findIndex((r) => r.id === action.payload.id);
        if (idx !== -1) state.reports[idx] = { ...state.reports[idx], ...action.payload };
      })
      // Church Events
      .addCase(fetchAdminEvents.fulfilled, (state, action) => {
        state.churchEvents = action.payload;
      })
      .addCase(createChurchEvent.fulfilled, (state, action) => {
        state.churchEvents.unshift(action.payload);
      })
      .addCase(updateChurchEvent.fulfilled, (state, action) => {
        const idx = state.churchEvents.findIndex((e) => e.id === action.payload.id);
        if (idx !== -1) state.churchEvents[idx] = action.payload;
      })
      .addCase(deleteChurchEvent.fulfilled, (state, action) => {
        state.churchEvents = state.churchEvents.filter((e) => e.id !== action.payload);
      })
      // Donations
      .addCase(fetchAdminDonations.fulfilled, (state, action) => {
        state.donations = action.payload.donations || [];
        state.donationsSummary = action.payload.summary || null;
      })
      // Community Groups
      .addCase(fetchAdminGroups.fulfilled, (state, action) => {
        state.groups = action.payload || [];
      })
      .addCase(createAdminGroup.fulfilled, (state, action) => {
        state.groups.unshift(action.payload);
      })
      .addCase(updateAdminGroup.fulfilled, (state, action) => {
        const idx = state.groups.findIndex((g) => g.id === action.payload.id);
        if (idx !== -1) state.groups[idx] = { ...state.groups[idx], ...action.payload };
      })
      .addCase(deleteAdminGroup.fulfilled, (state, action) => {
        state.groups = state.groups.filter((g) => g.id !== action.payload);
      });
  }
});

export default adminSlice.reducer;
