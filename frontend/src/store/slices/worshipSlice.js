import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchWorshipSongs = createAsyncThunk(
  'worship/fetchSongs',
  async (style = 'All', { rejectWithValue }) => {
    try {
      const res = await api.get('/worship/songs', { params: { style } });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to load songs');
    }
  }
);

export const fetchPlaylists = createAsyncThunk(
  'worship/fetchPlaylists',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/worship/playlists');
      return res.data.playlists;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to load playlists');
    }
  }
);

export const createPlaylist = createAsyncThunk(
  'worship/createPlaylist',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await api.post('/worship/playlists', payload);
      return res.data.playlist;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to create playlist');
    }
  }
);

export const addSongToPlaylist = createAsyncThunk(
  'worship/addSong',
  async ({ playlistId, song }, { rejectWithValue }) => {
    try {
      await api.post(`/worship/playlists/${playlistId}/songs`, { songId: song.id });
      return { playlistId, song };
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to add song');
    }
  }
);

export const removeSongFromPlaylist = createAsyncThunk(
  'worship/removeSong',
  async ({ playlistId, songId }, { rejectWithValue }) => {
    try {
      await api.delete(`/worship/playlists/${playlistId}/songs/${songId}`);
      return { playlistId, songId };
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to remove song');
    }
  }
);

const worshipSlice = createSlice({
  name: 'worship',
  initialState: {
    songs: [],
    recommended: [],
    playlists: [],
    loading: false,
    error: null
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorshipSongs.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchWorshipSongs.fulfilled, (state, action) => {
        state.loading = false;
        state.songs = action.payload.songs;
        state.recommended = action.payload.recommended;
      })
      .addCase(fetchWorshipSongs.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchPlaylists.fulfilled, (state, action) => {
        state.playlists = action.payload;
      })
      .addCase(createPlaylist.fulfilled, (state, action) => {
        state.playlists.unshift(action.payload);
      })
      .addCase(addSongToPlaylist.fulfilled, (state, action) => {
        const pl = state.playlists.find((p) => p.id === action.payload.playlistId);
        if (pl && !pl.songs.some((s) => s.id === action.payload.song.id)) {
          pl.songs.unshift(action.payload.song);
        }
      })
      .addCase(removeSongFromPlaylist.fulfilled, (state, action) => {
        const pl = state.playlists.find((p) => p.id === action.payload.playlistId);
        if (pl) {
          pl.songs = pl.songs.filter((s) => s.id !== action.payload.songId);
        }
      });
  }
});

export default worshipSlice.reducer;
