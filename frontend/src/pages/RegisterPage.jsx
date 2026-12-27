import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, UserPlus, CheckCircle2 } from 'lucide-react';
import { registerUser, clearAuthError } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import GoogleSignInButton from '../components/auth/GoogleSignInButton';

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);
  const loadedAtRef = useRef(Date.now());
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    website: ''
  });
  const [localError, setLocalError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [createdInfo, setCreatedInfo] = useState(null);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (form.password !== form.confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) || form.password.length < 8) {
      setLocalError('Password must be at least 8 characters and include both a letter and a number.');
      return;
    }

    if (!acceptedTerms) {
      setLocalError('Please agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }

    const payload = {
      username: form.username.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      website: form.website,
      formLoadedAt: loadedAtRef.current
    };
    const res = await dispatch(registerUser(payload));
    if (registerUser.fulfilled.match(res)) {
      const msg = res.payload.emailSent
        ? `Account created! Check ${payload.email} for your welcome email.`
        : 'Account created! Verify your email to unlock all features.';
      dispatch(addToast({ type: 'success', message: msg }));
      setCreatedInfo({ email: payload.email, emailSent: Boolean(res.payload.emailSent) });
    }
  };

  if (createdInfo) {
    return (
      <div className="mx-auto max-w-md py-8 animate-fade-in-up">
        <div className="card p-6 text-center md:p-8 space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">Welcome to RohiApp!</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {createdInfo.emailSent
              ? `We sent a welcome & verification email signed by the church to ${createdInfo.email}.`
              : `Your account (${createdInfo.email}) has been created and saved securely.`}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <button type="button" onClick={() => navigate('/')} className="btn-primary w-full">
              Go to Today&rsquo;s Devotion
            </button>
            <Link to="/verify-email" className="btn-secondary w-full text-xs">
              Verify Email
            </Link>
          </div>
        </div>
      </div>
    );
  }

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

        {(localError || error) && (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200" role="alert">
            {localError || error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Anti-spam honeypot field — hidden from humans */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="reg-website">Website</label>
            <input
              id="reg-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
          </div>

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
            <label htmlFor="reg-password" className="mb-1 block text-xs font-bold">Password</label>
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
                placeholder="At least 8 characters (letters + numbers)"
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
            <p className="mt-1 text-[11px] text-slate-500">Minimum 8 characters with at least one letter and one number.</p>
          </div>

          <div>
            <label htmlFor="reg-confirm-password" className="mb-1 block text-xs font-bold">Confirm Password</label>
            <input
              id="reg-confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              className="input"
              placeholder="Re-enter your password"
            />
          </div>

          <label htmlFor="reg-terms" className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <input
              id="reg-terms"
              type="checkbox"
              required
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="font-semibold text-primary hover:underline">
                Terms of Service
              </Link>
              , Community Guidelines, and{' '}
              <Link to="/privacy" className="font-semibold text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          <button type="submit" disabled={loading || !acceptedTerms} className="btn-accent w-full">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <GoogleSignInButton mode="signup" onSuccess={() => navigate('/', { replace: true })} />

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
