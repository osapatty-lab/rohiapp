import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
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
import { resolveMediaUrl } from '../../services/api';
import { ADMIN_ROLES } from '../common/ProtectedRoute';

const navLinks = [
  { to: '/', label: 'Today' },
  { to: '/bible', label: 'Bible' },
  { to: '/notes', label: 'Notes' },
  { to: '/events', label: 'Events' },
  { to: '/worship', label: 'Worship' },
  { to: '/community', label: 'Community' },
  { to: '/give', label: 'Give' },
  { to: '/about', label: 'About' }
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
    <header className="sticky top-0 z-40 w-full border-b border-[#E2EBE4] bg-surface/95 backdrop-blur-md dark:border-darkborder dark:bg-darkbg/95">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-4">
        <Link to="/" className="flex shrink-0 items-center gap-2 font-extrabold tracking-tight">
          <img
            src="/rohi-logo.png"
            alt="RohiApp logo"
            className="h-8 w-8 rounded-full bg-white object-cover ring-1 ring-primary/20 sm:h-9 sm:w-9"
          />
          <span className="text-lg text-ink dark:text-white sm:text-xl">
            Rohi<span className="text-primary">App</span>
          </span>
        </Link>

        <nav className="hidden min-w-0 items-center gap-0.5 lg:flex lg:gap-1" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-semibold transition lg:px-2.5 lg:py-2 lg:text-sm ${
                  isActive
                    ? 'bg-primary/10 text-primary dark:bg-primary/25 dark:text-emerald-300'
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
                `inline-flex whitespace-nowrap items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-semibold transition lg:px-2.5 lg:py-2 lg:text-sm ${
                  isActive
                    ? 'bg-accent/10 text-accent'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {isOffline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => dispatch(toggleHighContrast())}
            className={`hidden rounded-xl p-2 transition sm:inline-flex ${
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
            <div className="flex items-center gap-1.5">
              <Link
                to="/profile"
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-2 py-1.5 text-xs font-semibold text-ink transition hover:border-primary dark:border-slate-700 dark:text-slate-100 sm:text-sm"
                aria-label="Profile settings"
              >
                {user.profile_picture ? (
                  <img
                    src={resolveMediaUrl(user.profile_picture)}
                    alt={user.username}
                    className="h-5 w-5 rounded-full object-cover sm:h-6 sm:w-6"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-primary" />
                )}
                <span className="hidden max-w-[90px] truncate xl:inline">{user.username}</span>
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
            <Link to="/login" className="btn-primary whitespace-nowrap px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
