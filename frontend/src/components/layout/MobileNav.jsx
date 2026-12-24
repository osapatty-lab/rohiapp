import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, History, Users, Music, User } from 'lucide-react';

const items = [
  { to: '/', label: 'Today', icon: BookOpen },
  { to: '/history', label: 'Library', icon: History },
  { to: '/community', label: 'Groups', icon: Users },
  { to: '/worship', label: 'Worship', icon: Music },
  { to: '/profile', label: 'Profile', icon: User }
];

export default function MobileNav() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2EBE4] bg-surface/95 px-2 py-1.5 backdrop-blur-md dark:border-darkborder dark:bg-darkbg/95 md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="flex items-center justify-around">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition ${
                isActive ? 'text-primary' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
