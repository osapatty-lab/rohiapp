import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  BookOpen,
  BookMarked,
  NotebookPen,
  CalendarDays,
  Menu,
  X,
  Music,
  Users,
  History,
  HeartHandshake,
  MapPin,
  User,
  ShieldCheck
} from 'lucide-react';
import { ADMIN_ROLES } from '../common/ProtectedRoute';

const primaryItems = [
  { to: '/', label: 'Today', icon: BookOpen },
  { to: '/bible', label: 'Bible', icon: BookMarked },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/events', label: 'Events', icon: CalendarDays }
];

const moreItems = [
  { to: '/worship', label: 'Worship & Podcasts', icon: Music },
  { to: '/community', label: 'Community Groups', icon: Users },
  { to: '/history', label: 'Devotional Library', icon: History },
  { to: '/give', label: 'Give / Offering', icon: HeartHandshake },
  { to: '/about', label: 'About Our Church', icon: MapPin },
  { to: '/profile', label: 'Profile & Settings', icon: User }
];

export default function MobileNav() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user } = useSelector((state) => state.auth);
  const isAdmin = ADMIN_ROLES.includes(user?.role);

  return (
    <>
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-[1px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation links"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#E2EBE4] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border-darkborder dark:bg-darkcard"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-extrabold text-ink dark:text-white">Explore RohiApp</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {moreItems.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#E2EBE4] bg-surface p-3 text-xs font-semibold text-ink transition active:scale-[0.99] dark:border-darkborder dark:bg-darkbg dark:text-emerald-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="leading-tight">{label}</span>
                </Link>
              ))}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-accent/15 p-3 text-xs font-bold text-ink dark:text-amber-200"
                >
                  <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                  Open Admin Panel
                </Link>
              )}
            </div>
            <div className="mt-4 flex items-center justify-center gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-darkborder">
              <Link to="/privacy" onClick={() => setDrawerOpen(false)} className="hover:text-primary hover:underline">
                Privacy Policy
              </Link>
              <span>&bull;</span>
              <Link to="/terms" onClick={() => setDrawerOpen(false)} className="hover:text-primary hover:underline">
                Terms of Service
              </Link>
            </div>
          </div>
        </div>
      )}

      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2EBE4] bg-surface/95 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-darkborder dark:bg-darkbg/95 lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 items-center">
          {primaryItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition ${
                  isActive ? 'text-primary dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold text-slate-500 transition dark:text-slate-400"
            aria-label="Open more pages"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
