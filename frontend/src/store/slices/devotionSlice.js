import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';
import { getOfflineDevotions, saveDevotionOffline } from '../../services/offlineStorage';

export const fetchTodayDevotion = createAsyncThunk(
  'devotion/fetchToday',
  async (_, { rejectWithValue }) => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await api.get('/devotions/today', { params: { tz } });
      if (!res.data || !res.data.devotion) {
        return rejectWithValue('Backend API is not connected yet. Set API_BASE_URL in Netlify once your Render server is live.');
      }
      saveDevotionOffline(res.data.devotion);
      return res.data.devotion;
    } catch (err) {
      const cached = getOfflineDevotions()[0];
      if (cached) return cached;
      return rejectWithValue(err.response?.data?.error || 'Could not load today’s devotion');
    }
  }
);

export const fetchDevotionById = createAsyncThunk(
  'devotion/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const res = await api.get(`/devotions/${id}`);
      return res.data.devotion;
    } catch (err) {
      const cached = getOfflineDevotions().find((d) => String(d.id) === String(id));
      if (cached) return cached;
      return rejectWithValue(err.response?.data?.error || 'Devotion not found');
    }
  }
);

export const fetchDevotionHistory = createAsyncThunk(
  'devotion/fetchHistory',
  async (tag = '', { rejectWithValue }) => {
    try {
      const res = await api.get('/devotions/history', { params: tag ? { tag } : {} });
      return res.data.devotions;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to load history');
    }
  }
);

export const fetchSavedDevotions = createAsyncThunk(
  'devotion/fetchSaved',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/devotions/saved');
      return res.data.devotions;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to load saved devotions');
    }
  }
);

export const saveDevotion = createAsyncThunk(
  'devotion/save',
  async ({ devotionId, isSaved, notes }, { rejectWithValue }) => {
    try {
      const res = await api.post('/devotions/save', { devotionId, isSaved, notes });
      return { devotionId, ...res.data.userDevotion };
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Could not save devotion');
    }
  }
);

export const completeDevotion = createAsyncThunk(
  'devotion/complete',
  async ({ devotionId, notes }, { rejectWithValue }) => {
    try {
      const date = new Date().toISOString().slice(0, 10);
      const res = await api.post('/devotions/complete', { devotionId, notes, date });
      return { devotionId, ...res.data };
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Could not complete devotion');
    }
  }
);

const devotionSlice = createSlice({
  name: 'devotion',
  initialState: {
    today: null,
    selected: null,
    history: [],
    saved: [],
    loading: false,
    error: null
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTodayDevotion.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTodayDevotion.fulfilled, (state, action) => {
        state.loading = false;
        state.today = action.payload;
      })
      .addCase(fetchTodayDevotion.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchDevotionById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDevotionById.fulfilled, (state, action) => {
        state.loading = false;
        state.selected = action.payload;
      })
      .addCase(fetchDevotionById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchDevotionHistory.fulfilled, (state, action) => {
        state.history = action.payload;
      })
      .addCase(fetchSavedDevotions.fulfilled, (state, action) => {
        state.saved = action.payload;
      })
      .addCase(saveDevotion.fulfilled, (state, action) => {
        const { devotionId, is_saved, notes } = action.payload;
        if (state.today && state.today.id === devotionId) {
          state.today.is_saved = is_saved;
          if (notes !== undefined) state.today.notes = notes;
        }
        if (state.selected && state.selected.id === devotionId) {
          state.selected.is_saved = is_saved;
          if (notes !== undefined) state.selected.notes = notes;
        }
      })
      .addCase(completeDevotion.fulfilled, (state, action) => {
        const { devotionId, userDevotion } = action.payload;
        if (state.today && state.today.id === devotionId) {
          state.today.is_completed = true;
          state.today.completed_at = userDevotion.completed_at;
          state.today.notes = userDevotion.notes;
        }
        if (state.selected && state.selected.id === devotionId) {
          state.selected.is_completed = true;
          state.selected.completed_at = userDevotion.completed_at;
          state.selected.notes = userDevotion.notes;
        }
      });
  }
});

export default devotionSlice.reducer;
