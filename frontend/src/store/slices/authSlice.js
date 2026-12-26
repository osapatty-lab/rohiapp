import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';
import { disconnectSocket } from '../../services/socket';

export const fetchCurrentUser = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/auth/me');
    return res.data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Session expired');
  }
});

const getStoredToken = () =>
  localStorage.getItem('faithflow_token') || sessionStorage.getItem('faithflow_token');

const clearStoredToken = () => {
  localStorage.removeItem('faithflow_token');
  sessionStorage.removeItem('faithflow_token');
};

export const loginUser = createAsyncThunk('auth/login', async (payload, { rejectWithValue }) => {
  try {
    const { rememberMe = false, ...body } = payload;
    const res = await api.post('/auth/login', { ...body, rememberMe });
    clearStoredToken();
    if (rememberMe) {
      localStorage.setItem('faithflow_token', res.data.token);
      localStorage.setItem('rohiapp_remember_email', body.email);
    } else {
      sessionStorage.setItem('faithflow_token', res.data.token);
      localStorage.removeItem('rohiapp_remember_email');
    }
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Login failed');
  }
});

export const registerUser = createAsyncThunk('auth/register', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('faithflow_token', res.data.token);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Registration failed');
  }
});

export const socialLogin = createAsyncThunk('auth/social', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/social', payload);
    localStorage.setItem('faithflow_token', res.data.token);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Social sign-in failed');
  }
});

export const updateProfile = createAsyncThunk('auth/updateProfile', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.put('/users/profile', payload);
    return res.data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to update profile');
  }
});

export const updatePreferences = createAsyncThunk('auth/updatePreferences', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.put('/users/preferences', payload);
    return res.data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to save preferences');
  }
});

const initialState = {
  user: null,
  token: getStoredToken(),
  loading: false,
  initialized: !getStoredToken(),
  error: null
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.user = null;
      state.token = null;
      state.error = null;
      clearStoredToken();
      disconnectSocket();
    },
    setUser(state, action) {
      state.user = action.payload;
    },
    updateStreakLocal(state, action) {
      if (state.user) {
        state.user.current_streak = action.payload.current_streak;
        state.user.longest_streak = action.payload.longest_streak;
      }
    },
    clearAuthError(state) {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.user = action.payload;
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.loading = false;
        state.initialized = true;
        state.user = null;
        state.token = null;
        clearStoredToken();
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(socialLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(socialLogin.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.error = null;
      })
      .addCase(socialLogin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(updatePreferences.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  }
});

export const { logout, setUser, updateStreakLocal, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
