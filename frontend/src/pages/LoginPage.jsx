import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Flame, LogIn } from 'lucide-react';
import { loginUser, socialLogin } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error } = useSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const destination = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(loginUser({ email, password }));
    if (loginUser.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: `Welcome back, @${res.payload.user.username}!` }));
      navigate(destination, { replace: true });
    }
  };

  const handleSocial = async (provider) => {
    const res = await dispatch(
      socialLogin({
        provider,
        email: `${provider}.demo@faithflow.app`,
        providerId: `${provider}-oauth-demo-id`,
        username: `${provider}_friend`
      })
    );
    if (socialLogin.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: `Signed in with ${provider}!` }));
      navigate(destination, { replace: true });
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
              type="email"
              required
              autoComplete="email"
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
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder="••••••••"
            />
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
    </div>
  );
}
