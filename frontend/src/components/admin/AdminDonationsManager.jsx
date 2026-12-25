import React from 'react';
import { HeartHandshake } from 'lucide-react';

export default function AdminDonationsManager({ donations = [], summary = null }) {
  const symbol = summary?.currency?.symbol || '₵';
  const total = Number(summary?.totalAmount || 0).toFixed(2);
  const monthly = Number(summary?.monthlyAmount || 0).toFixed(2);
  const count = summary?.successfulCount || 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Received</p>
          <p className="mt-1 text-2xl font-extrabold text-primary">
            {symbol}
            {total}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">This Month</p>
          <p className="mt-1 text-2xl font-extrabold text-ink dark:text-white">
            {symbol}
            {monthly}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Successful Gifts</p>
          <p className="mt-1 text-2xl font-extrabold text-accent">{count}</p>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <HeartHandshake className="h-4 w-4 text-primary" />
          Paystack Offerings &amp; Donations ({donations.length})
        </h2>
        {donations.length === 0 ? (
          <p className="text-xs text-slate-500">
            No donations recorded yet. Configure your Paystack keys under <strong>System Config → Paystack Giving</strong> to begin receiving offerings.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-400 dark:border-darkborder">
                <tr>
                  <th className="py-2 pr-3">Donor</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Reference</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {donations.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 pr-3">
                      <p className="font-bold text-ink dark:text-white">{d.donor_name}</p>
                      <p className="text-[11px] text-slate-500">{d.donor_email}</p>
                    </td>
                    <td className="py-2 pr-3">{d.category}</td>
                    <td className="py-2 pr-3 font-bold">
                      {symbol}
                      {Number(d.amount).toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 capitalize">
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
                    <td className="py-2 pr-3 font-mono text-[11px]">{d.reference}</td>
                    <td className="py-2 whitespace-nowrap">{new Date(d.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
