import React from 'react';
import { useDispatch } from 'react-redux';
import { Copy, Share2 } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';

export default function ShareModal({ isOpen, onClose, devotion }) {
  const dispatch = useDispatch();
  if (!devotion) return null;

  const shareUrl = `${window.location.origin}/devotions/${devotion.id}`;
  const shareText = `${devotion.title} (${devotion.scripture_reference}) — Read today's devotion on RohiApp!`;

  const trackShare = async () => {
    try {
      await api.post(`/devotions/${devotion.id}/share`);
    } catch {
      // Non-blocking analytics increment
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      await trackShare();
      dispatch(addToast({ type: 'success', message: 'Devotion link copied to clipboard!' }));
      onClose();
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not copy link.' }));
    }
  };

  const platforms = [
    {
      name: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`
    },
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
    },
    {
      name: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`
    }
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Share Devotion">
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        Pass today&rsquo;s encouragement along to a friend or group chat.
      </p>
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {platforms.map((p) => (
          <a
            key={p.name}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackShare}
            className="btn-secondary text-xs"
          >
            <Share2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {p.name}
          </a>
        ))}
      </div>
      <button type="button" onClick={handleCopy} className="btn-primary w-full">
        <Copy className="h-4 w-4" aria-hidden="true" />
        Copy Share Link
      </button>
    </Modal>
  );
}
