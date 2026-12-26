import React from 'react';
import { useSelector } from 'react-redux';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import GlobalAudioPlayer from './GlobalAudioPlayer';
import ToastContainer from '../common/ToastContainer';

export default function Layout({ children }) {
  const hasTrack = useSelector((state) => Boolean(state.player?.currentTrack));

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-surface text-ink dark:bg-darkbg dark:text-emerald-50">
      <Navbar />
      <main
        id="main-content"
        className={`mx-auto w-full max-w-6xl px-3 pt-4 sm:px-4 sm:pt-6 ${
          hasTrack ? 'pb-44 lg:pb-28' : 'pb-24 lg:pb-12'
        }`}
      >
        {children}
      </main>
      <GlobalAudioPlayer />
      <MobileNav />
      <ToastContainer />
    </div>
  );
}
