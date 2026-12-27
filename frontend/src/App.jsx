import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentUser } from './store/slices/authSlice';
import { setOfflineStatus } from './store/slices/uiSlice';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoadingSpinner from './components/common/LoadingSpinner';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

// Route-level code splitting for secondary and admin pages
const DevotionDetailPage = lazy(() => import('./pages/DevotionDetailPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const WorshipPage = lazy(() => import('./pages/WorshipPage'));
const BiblePage = lazy(() => import('./pages/BiblePage'));
const NotesPage = lazy(() => import('./pages/NotesPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const GivePage = lazy(() => import('./pages/GivePage'));
const AboutChurchPage = lazy(() => import('./pages/AboutChurchPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

export default function App() {
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);
  const { darkMode, highContrast } = useSelector((state) => state.ui);

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
    }
  }, [dispatch, token]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('high-contrast', highContrast);
  }, [darkMode, highContrast]);

  useEffect(() => {
    const onOnline = () => dispatch(setOfflineStatus(false));
    const onOffline = () => dispatch(setOfflineStatus(true));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [dispatch]);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Layout>
        <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/devotions/:id" element={<DevotionDetailPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/worship" element={<WorshipPage />} />
            <Route path="/bible" element={<BiblePage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/service" element={<Navigate to="/events" replace />} />
            <Route path="/services" element={<Navigate to="/events" replace />} />
            <Route path="/give" element={<GivePage />} />
            <Route path="/about" element={<AboutChurchPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/delete-account" element={<Navigate to="/privacy#data-deletion" replace />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}
