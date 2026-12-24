import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Trophy, Plus, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { addToast } from '../../store/slices/uiSlice';

export default function GroupChallenges({ groupId }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [challenges, setChallenges] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [targetDays, setTargetDays] = useState(7);

  useEffect(() => {
    if (!groupId) return;
    api
      .get(`/community/groups/${groupId}/challenges`)
      .then((res) => setChallenges(res.data.challenges || []))
      .catch(() => {});
  }, [groupId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to create a challenge.' }));
    try {
      const res = await api.post(`/community/groups/${groupId}/challenges`, {
        title: title.trim(),
        targetDays: Number(targetDays)
      });
      setChallenges((prev) => [res.data.challenge, ...prev]);
      setTitle('');
      setShowForm(false);
      dispatch(addToast({ type: 'success', message: 'Challenge created!' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not create challenge.' }));
    }
  };

  const handleLogDay = async (challengeId) => {
    if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to log progress.' }));
    try {
      const res = await api.post(`/community/challenges/${challengeId}/progress`);
      setChallenges((prev) =>
        prev.map((c) =>
          c.id === challengeId ? { ...c, my_progress: res.data.progress.progress_days } : c
        )
      );
      dispatch(addToast({ type: 'success', message: 'Daily challenge progress logged!' }));
    } catch {
      dispatch(addToast({ type: 'error', message: 'Could not update progress.' }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
          <Trophy className="h-4 w-4 text-accent" aria-hidden="true" />
          Group Challenges
        </h4>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="btn-secondary py-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-[1fr_100px_auto]">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Challenge title..."
            className="input py-2 text-xs"
          />
          <input
            type="number"
            min={1}
            max={365}
            value={targetDays}
            onChange={(e) => setTargetDays(e.target.value)}
            className="input py-2 text-xs"
            aria-label="Target days"
          />
          <button type="submit" className="btn-primary py-2 text-xs">
            Create
          </button>
        </form>
      )}

      {challenges.length === 0 ? (
        <p className="text-xs text-slate-500">No active challenges yet.</p>
      ) : (
        challenges.map((c) => {
          const pct = Math.min(100, Math.round(((c.my_progress || 0) / (c.target_days || 1)) * 100));
          return (
            <div key={c.id} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-ink dark:text-white">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.my_progress || 0} / {c.target_days} days &middot; {c.participant_count || 0} joined
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLogDay(c.id)}
                  className="btn-primary py-1.5 text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  +1 Day
                </button>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
