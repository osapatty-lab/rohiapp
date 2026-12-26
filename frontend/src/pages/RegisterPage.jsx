import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { registerUser, clearAuthError } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import SocialAuthModal from '../components/auth/SocialAuthModal';

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [socialProvider, setSocialProvider] = useState(null);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      username: form.username.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password
    };
    const res = await dispatch(registerUser(payload));
    if (registerUser.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: 'Account created! Verify your email to unlock all features.' }));
      navigate('/');
    }
  };

  return (
    <div className="mx-auto max-w-md py-8 animate-fade-in-up">
      <div className="card p-6 md:p-8">
        <div className="mb-2 flex justify-center">
          <img
            src="/rohi-logo.png"
            alt="RohiApp logo"
            className="h-14 w-14 rounded-full bg-white object-cover shadow-md ring-2 ring-primary/20"
          />
        </div>
        <h1 className="text-center text-2xl font-extrabold text-ink dark:text-white">Join RohiApp</h1>
        <p className="mt-1 text-center text-sm text-slate-500">Start a daily rhythm of Scripture &amp; community</p>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-username" className="mb-1 block text-xs font-bold">Username</label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              maxLength={40}
              pattern="[a-zA-Z0-9_.\-]+"
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="input"
              placeholder="e.g., maya_grace"
            />
            <p className="mt-1 text-[11px] text-slate-500">3–40 characters: letters, numbers, _, ., -</p>
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-bold">Email</label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs font-bold">Password (min 8 characters)</label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input pr-11"
                placeholder="Create a strong password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-accent w-full">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or sign up with</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setSocialProvider('google')} className="btn-secondary text-xs">
            Google
          </button>
          <button type="button" onClick={() => setSocialProvider('facebook')} className="btn-secondary text-xs">
            Facebook
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <SocialAuthModal
        provider={socialProvider}
        mode="signup"
        onClose={() => setSocialProvider(null)}
        onSuccess={() => navigate('/', { replace: true })}
      />
    </div>
  );
}
