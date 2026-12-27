import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { HeartHandshake, ShieldCheck, CheckCircle2, AlertCircle, Loader2, Receipt } from 'lucide-react';
import api from '../services/api';
import { addToast } from '../store/slices/uiSlice';

export default function GivePage() {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useSelector((state) => state.auth);

  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [myDonations, setMyDonations] = useState([]);

  const [form, setForm] = useState({
    category: 'Offering',
    amount: '50',
    donor_name: user?.username || '',
    donor_email: user?.email || '',
    note: ''
  });

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        donor_name: f.donor_name || user.username || '',
        donor_email: f.donor_email || user.email || ''
      }));
    }
  }, [user]);

  useEffect(() => {
    api
      .get('/giving/config')
      .then((res) => {
        setConfig(res.data);
        if (res.data?.categories?.length) {
          setForm((f) => ({ ...f, category: res.data.categories[0] }));
        }
        if (res.data?.presetAmounts?.length) {
          setForm((f) => ({ ...f, amount: String(res.data.presetAmounts[1] || res.data.presetAmounts[0]) }));
        }
      })
      .catch(() => setConfig(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    api
      .get('/giving/my-donations')
      .then((res) => setMyDonations(Array.isArray(res.data?.donations) ? res.data.donations : []))
      .catch(() => {});
  }, [user, receipt]);

  // Verify Paystack redirect callback ?reference=...
  useEffect(() => {
    const ref = searchParams.get('reference') || searchParams.get('trxref');
    if (!ref) return;
    api
      .get(`/giving/verify/${encodeURIComponent(ref)}`)
      .then((res) => {
        if (res.data?.verified) {
          setReceipt(res.data.donation);
          dispatch(addToast({ type: 'success', message: 'Thank you! Your gift has been verified.' }));
        } else {
          dispatch(addToast({ type: 'error', message: res.data?.message || 'Payment could not be verified.' }));
        }
      })
      .catch(() => {
        dispatch(addToast({ type: 'error', message: 'Could not verify transaction reference.' }));
      })
      .finally(() => {
        searchParams.delete('reference');
        searchParams.delete('trxref');
        setSearchParams(searchParams, { replace: true });
      });
  }, [searchParams, setSearchParams, dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(form.amount);
    if (!numericAmount || numericAmount <= 0) {
      dispatch(addToast({ type: 'info', message: 'Please enter a valid amount.' }));
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/giving/initialize', {
        donor_name: form.donor_name,
        donor_email: form.donor_email,
        amount: numericAmount,
        category: form.category,
        note: form.note
      });
      if (res.data?.authorization_url) {
        window.location.href = res.data.authorization_url;
      }
    } catch (err) {
      dispatch(
        addToast({
          type: 'error',
          message: err.response?.data?.error || 'Could not start Paystack payment.'
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const symbol = config?.currency?.symbol || '₵';
  const code = config?.currency?.code || 'GHS';
  const categories = config?.categories || ['Tithe', 'Offering', 'Missions', 'Building Fund', 'Welfare'];
  const presets = config?.presetAmounts || [20, 50, 100, 200, 500];

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in-up">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
          <HeartHandshake className="h-6 w-6 text-primary" aria-hidden="true" />
          Give &amp; Offerings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Support the ministry securely online with Paystack (Mobile Money, Visa, Mastercard).
        </p>
      </div>

      {receipt && (
        <div className="card border-l-4 border-l-emerald-500 p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-600 font-bold">
            <CheckCircle2 className="h-5 w-5" />
            Gift Received — Thank You!
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Reference: <span className="font-mono font-bold">{receipt.reference}</span> • Amount:{' '}
            <span className="font-bold">
              {symbol}
              {Number(receipt.amount).toFixed(2)} ({receipt.currency})
            </span>{' '}
            • Category: {receipt.category}
          </p>
        </div>
      )}

      {!config?.enabled && (
        <div className="card flex items-start gap-2.5 border-l-4 border-l-accent p-4 text-xs text-slate-700 dark:text-slate-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p>Online giving is currently unavailable. Please check back shortly.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-5 sm:p-6 space-y-5">
        {/* Category */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Giving Category</label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setForm({ ...form, category: cat })}
                className={form.category === cat ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Amount */}
        <div className="space-y-2">
          <label htmlFor="give-amount" className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Amount ({code} {symbol})
          </label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {presets.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setForm({ ...form, amount: String(amt) })}
                className={`rounded-xl border py-2 text-sm font-bold transition ${
                  Number(form.amount) === amt
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-200 bg-surface text-ink hover:border-primary dark:border-darkborder dark:bg-darkbg dark:text-white'
                }`}
              >
                {symbol}
                {amt}
              </button>
            ))}
          </div>
          <input
            id="give-amount"
            name="amount"
            type="number"
            min="1"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder={`Custom amount (${symbol})`}
            className="input text-base font-bold"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500">Full Name</span>
            <input
              id="give-donor-name"
              name="donor_name"
              type="text"
              value={form.donor_name}
              onChange={(e) => setForm({ ...form, donor_name: e.target.value })}
              placeholder="Kwame Mensah"
              className="input"
              required
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-500">Email (for receipt)</span>
            <input
              id="give-donor-email"
              name="donor_email"
              type="email"
              value={form.donor_email}
              onChange={(e) => setForm({ ...form, donor_email: e.target.value })}
              placeholder="you@example.com"
              className="input"
              required
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500">Note / Prayer Request (optional)</span>
          <textarea
            id="give-note"
            name="note"
            rows={2}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Optional note for the finance team..."
            className="input resize-none"
          />
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Secured by Paystack
          </span>
          <button type="submit" disabled={submitting || !config?.enabled} className="btn-primary">
            {submitting ? 'Redirecting...' : `Give ${symbol}${Number(form.amount || 0).toFixed(2)} with Paystack`}
          </button>
        </div>

        <p className="border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-darkborder dark:text-slate-400">
          All tithes, offerings, and donations are 100% voluntary charitable contributions supporting church ministry and do not unlock digital features, subscriptions, or in-app goods.
        </p>
      </form>

      {user && myDonations.length > 0 && (
        <div className="card p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
            <Receipt className="h-4 w-4 text-primary" /> My Giving History
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {myDonations.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 pr-3">{new Date(d.created_at).toLocaleDateString()}</td>
                    <td className="py-2 pr-3">{d.category}</td>
                    <td className="py-2 pr-3 font-bold">
                      {symbol}
                      {Number(d.amount).toFixed(2)}
                    </td>
                    <td className="py-2 capitalize">
                      <span
                        className={
                          d.status === 'success'
                            ? 'font-semibold text-emerald-600'
                            : d.status === 'failed'
                              ? 'text-rose-600'
                              : 'text-amber-600'
                        }
                      >
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
