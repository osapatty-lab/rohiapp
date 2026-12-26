import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { loginUser, socialLogin } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import Modal from '../components/common/Modal';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error } = useSelector((state) => state.auth);
  const savedEmail = localStorage.getItem('rohiapp_remember_email') || '';
  const [email, setEmail] = useState(savedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(savedEmail));
  const [socialProvider, setSocialProvider] = useState(null);
  const [socialEmail, setSocialEmail] = useState('');
  const [socialName, setSocialName] = useState('');
  const [socialSubmitting, setSocialSubmitting] = useState(false);

  const destination = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(loginUser({ email, password, rememberMe }));
    if (loginUser.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: `Welcome back, @${res.payload.user.username}!` }));
      navigate(destination, { replace: true });
    }
  };

  const handleSocial = (provider) => {
    setSocialProvider(provider);
    setSocialEmail(savedEmail || '');
    setSocialName('');
  };

  const handleSocialSubmit = async (e) => {
    e.preventDefault();
    if (!socialEmail.trim() || !socialProvider) return;
    setSocialSubmitting(true);
    const res = await dispatch(
      socialLogin({
        provider: socialProvider,
        email: socialEmail.trim(),
        username: socialName.trim() || socialEmail.split('@')[0]
      })
    );
    setSocialSubmitting(false);
    if (socialLogin.fulfilled.match(res)) {
      const pLabel = socialProvider === 'google' ? 'Google' : 'Facebook';
      setSocialProvider(null);
      dispatch(addToast({ type: 'success', message: `Signed in with ${pLabel}!` }));
      navigate(destination, { replace: true });
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Sign-in failed. Please try again.' }));
    }
  };

  return (
    <div className="mx-auto max-w-md py-8 animate-fade-in-up">
      <div className="card p-6 md:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/rohi-logo.png"
            alt="RohiApp logo"
            className="h-14 w-14 rounded-full bg-white object-cover shadow-md ring-2 ring-primary/20"
          />
          <h1 className="mt-3 text-2xl font-extrabold text-ink dark:text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to continue your RohiApp streak</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-bold">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-bold">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pr-11"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-ink dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="remember-me" className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <input
                id="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Remember me &amp; save password
            </label>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or continue with</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => handleSocial('google')} className="btn-secondary text-xs">
            Google
          </button>
          <button type="button" onClick={() => handleSocial('facebook')} className="btn-secondary text-xs">
            Facebook
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          New to RohiApp?{' '}
          <Link to="/register" className="font-bold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      <Modal
        isOpen={Boolean(socialProvider)}
        onClose={() => setSocialProvider(null)}
        title={`Continue with ${socialProvider === 'facebook' ? 'Facebook' : 'Google'}`}
      >
        <form onSubmit={handleSocialSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Enter your {socialProvider === 'facebook' ? 'Facebook' : 'Google'} email to sign in or create your RohiApp account.
          </p>
          <input
            type="email"
            required
            autoComplete="email"
            value={socialEmail}
            onChange={(e) => setSocialEmail(e.target.value)}
            placeholder="you@gmail.com"
            className="input"
          />
          <input
            type="text"
            autoComplete="name"
            value={socialName}
            onChange={(e) => setSocialName(e.target.value)}
            placeholder="Your name (optional for returning users)"
            className="input"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSocialProvider(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={socialSubmitting} className="btn-primary">
              {socialSubmitting ? 'Signing in...' : 'Continue'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
