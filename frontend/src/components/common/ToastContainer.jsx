import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { removeToast } from '../../store/slices/uiSlice';

function ToastItem({ toast }) {
  const dispatch = useDispatch();

  useEffect(() => {
    const timer = setTimeout(() => dispatch(removeToast(toast.id)), 4000);
    return () => clearTimeout(timer);
  }, [dispatch, toast.id]);

  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-100 dark:border-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-900 dark:bg-rose-950/90 dark:text-rose-100 dark:border-rose-800',
    info: 'border-primary/30 bg-white text-ink dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700'
  };

  const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;

  return (
    <div
      className={`animate-fade-in-up flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg ${styles[toast.type] || styles.info}`}
      role="status"
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="text-sm font-medium">{toast.message}</p>
      <button
        type="button"
        onClick={() => dispatch(removeToast(toast.id))}
        className="ml-auto rounded-lg p-1 opacity-70 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function ToastContainer() {
  const toasts = useSelector((state) => state.ui.toasts);
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-6"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
