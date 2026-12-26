import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const urlToken = params.get('token') || '';

  const [email, setEmail] = useState('');
  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const showResetForm = Boolean(token) && !resetDone;

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setFeedback(res.data.message);
      if (res.data.resetToken) {
        setToken(res.data.resetToken);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', { token, newPassword });
      setFeedback(res.data.message || 'Password reset successfully!');
      setResetDone(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10 animate-fade-in-up">
      <div className="card p-6 md:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {resetDone ? <CheckCircle2 className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
          </span>
          <h1 className="mt-3 text-xl font-extrabold text-ink dark:text-white">
            {resetDone ? 'Password Updated!' : showResetForm ? 'Set New Password' : 'Reset Your Password'}
          </h1>
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200">
            {feedback}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        )}

        {resetDone ? (
          <div className="mt-5">
            <Link to="/login" className="btn-primary w-full">Sign In with New Password</Link>
          </div>
        ) : showResetForm ? (
          <form onSubmit={handleConfirmReset} className="mt-5 space-y-4">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input pr-11"
                placeholder="New password (min 8 chars)"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input"
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Updating...' : 'Save New Password'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRequestReset} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder="Enter your account email"
              autoComplete="email"
            />
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Checking...' : 'Continue'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/login" className="font-bold text-primary hover:underline">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
