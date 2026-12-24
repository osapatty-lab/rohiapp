import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Flame,
  Sun,
  Moon,
  Contrast,
  WifiOff,
  LogOut,
  ShieldCheck,
  User as UserIcon
} from 'lucide-react';
import { logout } from '../../store/slices/authSlice';
import { toggleDarkMode, toggleHighContrast } from '../../store/slices/uiSlice';
import { ADMIN_ROLES } from '../common/ProtectedRoute';

const navLinks = [
  { to: '/', label: 'Today' },
  { to: '/history', label: 'Library' },
  { to: '/community', label: 'Community' },
  { to: '/worship', label: 'Worship' }
];

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { darkMode, highContrast, isOffline } = useSelector((state) => state.ui);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2EBE4] bg-surface/90 backdrop-blur-md dark:border-darkborder dark:bg-darkbg/90">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2.5 font-extrabold tracking-tight">
          <img
            src="/rohi-logo.png"
            alt="RohiApp logo"
            className="h-9 w-9 rounded-full bg-white object-cover ring-1 ring-primary/20"
          />
          <span className="text-xl text-ink dark:text-white">
            Rohi<span className="text-primary">App</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-primary/10 text-primary dark:bg-primary/20'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {ADMIN_ROLES.includes(user?.role) && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-accent/10 text-accent'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {isOffline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline
            </span>
          )}

          <button
            type="button"
            onClick={() => dispatch(toggleHighContrast())}
            className={`rounded-xl p-2 transition ${
              highContrast
                ? 'bg-primary text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
            aria-label="Toggle high contrast mode"
            title="High contrast mode"
          >
            <Contrast className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => dispatch(toggleDarkMode())}
            className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-ink transition hover:border-primary dark:border-slate-700 dark:text-slate-100"
                aria-label="Profile settings"
              >
                {user.profile_picture ? (
                  <img
                    src={user.profile_picture}
                    alt={user.username}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-primary" />
                )}
                <span className="hidden lg:inline">{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden rounded-xl p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 md:inline-flex"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary py-2 text-xs md:text-sm">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
