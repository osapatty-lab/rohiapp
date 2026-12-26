import { createSlice } from '@reduxjs/toolkit';

const playerSlice = createSlice({
  name: 'player',
  initialState: {
    currentTrack: null, // { id, title, artist, audioUrl, coverUrl }
    isPlaying: false
  },
  reducers: {
    playTrack(state, action) {
      const next = action.payload;
      if (!next?.audioUrl) return;
      if (state.currentTrack?.id === next.id) {
        state.isPlaying = !state.isPlaying;
      } else {
        state.currentTrack = next;
        state.isPlaying = true;
      }
    },
    togglePlayPause(state) {
      if (!state.currentTrack) return;
      state.isPlaying = !state.isPlaying;
    },
    setIsPlaying(state, action) {
      state.isPlaying = Boolean(action.payload);
    },
    stopTrack(state) {
      state.currentTrack = null;
      state.isPlaying = false;
    }
  }
});

export const { playTrack, togglePlayPause, setIsPlaying, stopTrack } = playerSlice.actions;
export default playerSlice.reducer;
