import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const verify = async (t) => {
    if (!t) return;
    setStatus('loading');
    try {
      const res = await api.post('/auth/verify-email', { token: t });
      setStatus('success');
      setMessage(res.data.message);
    } catch (err) {
      setStatus('error');
      setMessage(err.response?.data?.error || 'Verification failed.');
    }
  };

  useEffect(() => {
    const initial = params.get('token');
    if (initial) verify(initial);
  }, [params]);

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card p-6 text-center">
        <h1 className="text-xl font-extrabold text-ink dark:text-white">Email Verification</h1>
        {status === 'success' && (
          <div className="mt-4 flex flex-col items-center gap-2 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
            <p className="text-sm font-semibold">{message}</p>
            <Link to="/" className="btn-primary mt-3">Go to Today&rsquo;s Devotion</Link>
          </div>
        )}
        {status === 'error' && (
          <div className="mt-4 flex flex-col items-center gap-2 text-rose-600">
            <AlertCircle className="h-10 w-10" />
            <p className="text-sm font-semibold">{message}</p>
          </div>
        )}
        {status !== 'success' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify(token);
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste verification token"
              className="input"
            />
            <button type="submit" disabled={!token} className="btn-primary w-full">
              Verify Email
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
