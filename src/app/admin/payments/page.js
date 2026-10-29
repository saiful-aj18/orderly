'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, Search } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const label = (value = '') => String(value).replaceAll('_', ' ');
const badge = {
  paid: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-stone-200 text-stone-700',
};

export default function AdminPaymentsPage() {
  const [data, setData] = useState({ summary: {}, paidByMethod: [], payments: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [filters, setFilters] = useState({ search: '', status: '', method: '' });
  const [query, setQuery] = useState(filters);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(filters), 350);
    return () => clearTimeout(timer);
  }, [filters]);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page) });
      for (const key of ['search', 'status', 'method']) if (query[key]) params.set(key, query[key]);
      const response = await fetch(`/api/admin/payments?${params}`, { cache: 'no-store' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Could not load payments.');
      setData(body);
    } catch (e) {
      setError(e.message || 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { load(1); }, [load]);

  async function act(payment, action) {
    let note = '';
    if (action === 'refund') {
      const reply = window.prompt(
        `Record a refund of ${money(payment.total)} for ${payment.orderNumber}?\n\n${payment.method === 'sslcommerz' ? 'Reminder: the money itself must be returned from the SSLCOMMERZ merchant panel. This only records it here.\n\n' : ''}Optional note:`,
        ''
      );
      if (reply === null) return;
      note = reply;
    } else if (!window.confirm(`Mark ${payment.orderNumber} (${money(payment.total)}) as paid?`)) {
      return;
    }

    setBusy(payment.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/admin/payments/${payment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Update failed.');
      setMessage(action === 'refund' ? 'Refund recorded.' : 'Payment marked as paid.');
      await load(data.pagination.page);
    } catch (e) {
      setError(e.message || 'Update failed.');
    } finally {
      setBusy('');
    }
  }

  const { summary, pagination } = data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Finance" title="Payments" description="Payment status of every order. Online payments are confirmed by the gateway only." />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {['paid', 'pending', 'failed', 'refunded'].map((key) => (
            <div key={key} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">{key}</p>
              <p className="mt-1 text-2xl font-black text-stone-900">{money(summary[key]?.amount)}</p>
              <p className="text-xs text-stone-500">{summary[key]?.count || 0} order{summary[key]?.count === 1 ? '' : 's'}</p>
            </div>
          ))}
        </section>

        {data.paidByMethod.length > 0 && (
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-stone-900">Paid, by method</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.paidByMethod.map((row) => (
                <span key={row.method} className="rounded-lg bg-stone-50 px-3 py-2 text-sm"><span className="font-semibold capitalize">{label(row.method)}</span> · {money(row.amount)} <span className="text-stone-400">({row.count})</span></span>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="relative block min-w-56 flex-1">
              <span className="sr-only">Search payments</span>
              <Search className="absolute left-3 top-3 text-stone-400" size={17} />
              <input value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} placeholder="Order, transaction, customer or phone" className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-orange-400" />
            </label>
            <select aria-label="Payment status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm">
              <option value="">All statuses</option>
              {['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select aria-label="Payment method" value={filters.method} onChange={(e) => setFilters((f) => ({ ...f, method: e.target.value }))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm">
              <option value="">All methods</option>
              {['cod', 'cash', 'sslcommerz', 'card', 'mobile_banking', 'other'].map((m) => <option key={m} value={m}>{label(m)}</option>)}
            </select>
            <button type="button" onClick={() => load(pagination.page)} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold hover:bg-stone-50"><RefreshCw size={15} /> Refresh</button>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
          ) : data.payments.length === 0 ? (
            <p className="p-12 text-center text-sm text-stone-500">No payments match these filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-left text-sm">
                <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                  <tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Method</th><th className="p-3">Transaction</th><th className="p-3 text-right">Amount</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Actions</span></th></tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="p-3"><Link href={`/admin/orders/${payment.id}`} className="font-bold text-orange-700 hover:underline">{payment.orderNumber}</Link><p className="text-xs capitalize text-stone-500">{payment.source} · {label(payment.orderStatus)}</p></td>
                      <td className="p-3">{payment.customerName}<p className="text-xs text-stone-500">{payment.customerPhone}</p></td>
                      <td className="p-3 capitalize">{label(payment.method)}</td>
                      <td className="max-w-40 truncate p-3 font-mono text-xs" title={payment.transactionId}>{payment.transactionId || '—'}</td>
                      <td className="p-3 text-right font-bold">{money(payment.total)}</td>
                      <td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${badge[payment.status] || ''}`}>{payment.status}</span></td>
                      <td className="p-3 text-right">
                        {payment.status === 'paid' && <button type="button" disabled={busy === payment.id} onClick={() => act(payment, 'refund')} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold hover:bg-stone-50 disabled:opacity-50">Record refund</button>}
                        {['pending', 'failed'].includes(payment.status) && payment.method !== 'sslcommerz' && !['cancelled', 'rejected'].includes(payment.orderStatus) && <button type="button" disabled={busy === payment.id} onClick={() => act(payment, 'mark_paid')} className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Mark paid</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3">
            <p className="text-xs text-stone-500">Page {pagination.page} of {pagination.totalPages} · {pagination.total} payment{pagination.total === 1 ? '' : 's'}</p>
            <div className="flex gap-2">
              <button type="button" disabled={loading || pagination.page <= 1} onClick={() => load(pagination.page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold disabled:opacity-40"><ChevronLeft size={16} /> Previous</button>
              <button type="button" disabled={loading || pagination.page >= pagination.totalPages} onClick={() => load(pagination.page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next <ChevronRight size={16} /></button>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
