import React from 'react';
import { useDispatch } from 'react-redux';
import { updateAdminReport } from '../../store/slices/adminSlice';
import { addToast } from '../../store/slices/uiSlice';

export default function AdminReportsManager({ reports = [], canEdit = true }) {
  const dispatch = useDispatch();

  const handleStatus = async (reportId, status) => {
    const res = await dispatch(updateAdminReport({ id: reportId, status }));
    if (updateAdminReport.fulfilled.match(res)) {
      dispatch(addToast({ type: 'success', message: `Report marked ${status}.` }));
    } else {
      dispatch(addToast({ type: 'error', message: res.payload || 'Failed to update report.' }));
    }
  };

  return (
    <div className="card space-y-3 p-5">
      <h2 className="text-base font-bold text-ink dark:text-white">Moderation Reports</h2>
      {reports.length === 0 ? (
        <p className="text-sm text-slate-500">No content reports pending review.</p>
      ) : (
        reports.map((r) => (
          <div
            key={r.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-darkborder sm:flex-row sm:items-center"
          >
            <div>
              <p className="text-xs font-bold uppercase text-accent">
                {r.target_type} #{r.target_id} &middot; {r.status}
              </p>
              <p className="mt-1 text-sm">{r.reason}</p>
              <p className="text-xs text-slate-400">Reported by @{r.reporter_username}</p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleStatus(r.id, 'reviewed')} className="btn-secondary py-1.5 text-xs">
                  Reviewed
                </button>
                <button type="button" onClick={() => handleStatus(r.id, 'dismissed')} className="btn-secondary py-1.5 text-xs">
                  Dismiss
                </button>
                <button type="button" onClick={() => handleStatus(r.id, 'removed')} className="btn-secondary py-1.5 text-xs text-rose-600">
                  Remove
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
