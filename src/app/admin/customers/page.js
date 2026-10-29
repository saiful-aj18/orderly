'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, UserCheck, UserX } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [query, setQuery] = useState({ search: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  // Search runs after a short pause instead of on every key press.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(filters), 350);
    return () => clearTimeout(timer);
  }, [filters]);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (query.search) params.set('search', query.search);
      if (query.status) params.set('status', query.status);
      const response = await fetch(`/api/admin/customers?${params}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not load customers.');
      setCustomers(data.customers || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (e) {
      setError(e.message || 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { load(1); }, [load]);

  async function toggle(customer) {
    const next = !customer.isActive;
    if (!next && !window.confirm(`Disable ${customer.name}? They will be signed out and cannot sign in.`)) return;
    setBusy(customer.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Update failed.');
      await load(pagination.page);
    } catch (e) {
      setError(e.message || 'Update failed.');
    } finally {
      setBusy('');
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Customers" title="Customer Management" description="Registered customers with their order count and spend. Disable an account to block sign-in." />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="relative block min-w-56 flex-1">
              <span className="sr-only">Search customers</span>
              <Search className="absolute left-3 top-3 text-stone-400" size={17} />
              <input value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} placeholder="Name, email or phone" className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-orange-400" />
            </label>
            <select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm">
              <option value="">All accounts</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
            <button type="button" onClick={() => load(pagination.page)} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold hover:bg-stone-50"><RefreshCw size={15} /> Refresh</button>
            <p className="ml-auto text-sm text-stone-500">{pagination.total} customer{pagination.total === 1 ? '' : 's'}</p>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
          ) : customers.length === 0 ? (
            <p className="p-12 text-center text-sm text-stone-500">No customers found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                  <tr><th className="p-3">Customer</th><th className="p-3">Contact</th><th className="p-3 text-right">Orders</th><th className="p-3 text-right">Spent</th><th className="p-3">Joined</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Action</span></th></tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {customers.map((customer) => (
                    <tr key={customer.id} className={customer.isActive ? '' : 'bg-stone-50 text-stone-500'}>
                      <td className="p-3 font-bold text-stone-900">{customer.name}</td>
                      <td className="p-3"><p>{customer.email}</p><p className="text-xs text-stone-500">{customer.phone || 'No phone'}</p></td>
                      <td className="p-3 text-right">{customer.orders}</td>
                      <td className="p-3 text-right font-semibold">{money(customer.spent)}</td>
                      <td className="p-3 text-xs">{new Date(customer.createdAt).toLocaleDateString()}</td>
                      <td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${customer.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}>{customer.isActive ? 'Active' : 'Disabled'}</span></td>
                      <td className="p-3 text-right">
                        <button type="button" disabled={busy === customer.id} onClick={() => toggle(customer)} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold hover:bg-stone-50 disabled:opacity-50">
                          {customer.isActive ? <><UserX size={14} /> Disable</> : <><UserCheck size={14} /> Enable</>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3">
            <p className="text-xs text-stone-500">Page {pagination.page} of {pagination.totalPages}</p>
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
