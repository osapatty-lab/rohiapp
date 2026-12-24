import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import Modal from '../common/Modal';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';

export default function ReportModal({ isOpen, onClose, targetType, targetId }) {
  const dispatch = useDispatch();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setLoading(true);
    try {
      await api.post('/community/report', {
        targetType,
        targetId,
        reason: reason.trim()
      });
      dispatch(addToast({ type: 'success', message: 'Report submitted for moderation review.' }));
      setReason('');
      onClose();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.response?.data?.error || 'Could not submit report.' }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Report Content">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Help keep RohiApp safe and encouraging. Tell us why you&rsquo;re flagging this content.
        </p>
        <textarea
          rows={3}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe the issue..."
          className="input resize-none"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={loading || reason.trim().length < 4} className="btn-accent">
            Submit Report
          </button>
        </div>
      </form>
    </Modal>
  );
}
