import React from 'react';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import ToastContainer from '../common/ToastContainer';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-surface text-ink dark:bg-darkbg dark:text-emerald-50">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:pb-12">
        {children}
      </main>
      <MobileNav />
      <ToastContainer />
    </div>
  );
}
