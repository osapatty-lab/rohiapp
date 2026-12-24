import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const urlToken = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setFeedback(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send reset link.');
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/reset-password', { token, newPassword });
      setFeedback(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not reset password.');
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card p-6 md:p-8">
        <h1 className="text-center text-xl font-extrabold text-ink dark:text-white">
          {urlToken ? 'Set New Password' : 'Reset Your Password'}
        </h1>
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

        {urlToken ? (
          <form onSubmit={handleConfirmReset} className="mt-5 space-y-4">
            <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} className="input" placeholder="Reset token" />
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" placeholder="New password (min 8 chars)" />
            <button type="submit" className="btn-primary w-full">Reset Password</button>
          </form>
        ) : (
          <form onSubmit={handleRequestReset} className="mt-5 space-y-4">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="Enter your account email" />
            <button type="submit" className="btn-primary w-full">Send Reset Link</button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/login" className="font-bold text-primary hover:underline">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
