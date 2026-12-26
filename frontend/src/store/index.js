import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import devotionReducer from './slices/devotionSlice';
import communityReducer from './slices/communitySlice';
import worshipReducer from './slices/worshipSlice';
import adminReducer from './slices/adminSlice';
import uiReducer from './slices/uiSlice';
import playerReducer from './slices/playerSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    devotion: devotionReducer,
    community: communityReducer,
    worship: worshipReducer,
    admin: adminReducer,
    ui: uiReducer,
    player: playerReducer
  }
});

export default store;
