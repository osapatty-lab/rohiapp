import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchAdminAnalytics = createAsyncThunk('admin/analytics', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/analytics');
    return res.data.analytics;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to load analytics');
  }
});

export const fetchAdminDevotions = createAsyncThunk('admin/devotions', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/devotions');
    return res.data.devotions;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to load devotions');
  }
});

export const createAdminDevotion = createAsyncThunk('admin/createDevotion', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/admin/devotions', payload);
    return res.data.devotion;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create devotion');
  }
});

export const fetchAdminUsers = createAsyncThunk('admin/users', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/users');
    return res.data.users;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to load users');
  }
});

export const fetchAdminReports = createAsyncThunk('admin/reports', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/admin/reports');
    return res.data.reports;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to load reports');
  }
});

const adminSlice = createSlice({
  name: 'admin',
  initialState: {
    analytics: null,
    devotions: [],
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
      .addCase(fetchAdminDevotions.fulfilled, (state, action) => {
        state.devotions = action.payload;
      })
      .addCase(createAdminDevotion.fulfilled, (state, action) => {
        state.devotions.unshift(action.payload);
      })
      .addCase(fetchAdminUsers.fulfilled, (state, action) => {
        state.users = action.payload;
      })
      .addCase(fetchAdminReports.fulfilled, (state, action) => {
        state.reports = action.payload;
      });
  }
});

export default adminSlice.reducer;
