import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Modal from '../common/Modal';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';

export default function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetUserId = null,
  targetUsername = '',
  onBlocked = null
}) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [reason, setReason] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [loading, setLoading] = useState(false);

  const canBlock =
    Boolean(user) &&
    Boolean(targetUserId) &&
    Number(targetUserId) !== Number(user.id);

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
      if (alsoBlock && canBlock) {
        await api.post(`/users/block/${targetUserId}`);
        dispatch(
          addToast({
            type: 'success',
            message: `Report submitted and @${targetUsername || 'user'} has been blocked.`
          })
        );
        if (onBlocked) onBlocked(targetUserId);
      } else {
        dispatch(addToast({ type: 'success', message: 'Report submitted for moderation review.' }));
      }
      setReason('');
      setAlsoBlock(false);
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
        {canBlock && (
          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-darkborder dark:bg-slate-800/50 dark:text-slate-200">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span>
              Also block <strong>@{targetUsername || 'this user'}</strong> (hide all their posts from my feed)
            </span>
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={loading || reason.trim().length < 4} className="btn-accent">
            {alsoBlock && canBlock ? 'Report & Block' : 'Submit Report'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
