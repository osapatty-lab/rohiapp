import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import LoadingSpinner from './LoadingSpinner';

export const ADMIN_ROLES = [
  'admin',
  'super_admin',
  'content_manager',
  'social_media_manager',
  'analytics_viewer'
];

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, initialized } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return <LoadingSpinner label="Checking session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && !ADMIN_ROLES.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
