import { createSlice } from '@reduxjs/toolkit';

const savedDark = localStorage.getItem('faithflow_dark') === 'true';
const savedContrast = localStorage.getItem('faithflow_contrast') === 'true';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    darkMode: savedDark,
    highContrast: savedContrast,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    toasts: []
  },
  reducers: {
    toggleDarkMode(state) {
      state.darkMode = !state.darkMode;
      localStorage.setItem('faithflow_dark', String(state.darkMode));
    },
    toggleHighContrast(state) {
      state.highContrast = !state.highContrast;
      localStorage.setItem('faithflow_contrast', String(state.highContrast));
    },
    setOfflineStatus(state, action) {
      state.isOffline = action.payload;
    },
    addToast(state, action) {
      const id = Date.now() + Math.random();
      state.toasts.push({
        id,
        type: action.payload.type || 'info',
        message: action.payload.message
      });
    },
    removeToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    }
  }
});

export const { toggleDarkMode, toggleHighContrast, setOfflineStatus, addToast, removeToast } =
  uiSlice.actions;
export default uiSlice.reducer;
