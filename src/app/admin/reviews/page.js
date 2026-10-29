'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Loader2, RefreshCw, Star } from 'lucide-react';

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300'} />
      ))}
    </span>
  );
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ status: '', rating: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (filters.status) params.set('status', filters.status);
      if (filters.rating) params.set('rating', filters.rating);
      const response = await fetch(`/api/admin/reviews?${params}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not load reviews.');
      setReviews(data.reviews || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (e) {
      setError(e.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(1); }, [load]);

  async function moderate(review, status) {
    setBusy(review.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/reviews/${review.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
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
        <AdminPageHeader eyebrow="Customers" title="Reviews" description="Hide inappropriate reviews. Hidden reviews are removed from the public ratings." />

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-semibold text-stone-700">Status
              <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="mt-1 block rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400">
                <option value="">All</option>
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
              </select>
            </label>
            <label className="text-sm font-semibold text-stone-700">Rating
              <select value={filters.rating} onChange={(e) => setFilters((f) => ({ ...f, rating: e.target.value }))} className="mt-1 block rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400">
                <option value="">All</option>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => load(pagination.page)} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold hover:bg-stone-50"><RefreshCw size={15} /> Refresh</button>
            <p className="ml-auto text-sm text-stone-500">{pagination.total} review{pagination.total === 1 ? '' : 's'}</p>
          </div>
        </section>

        <section className="space-y-3">
          {loading ? (
            <div className="flex justify-center p-10"><Loader2 className="animate-spin text-orange-600" /></div>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">No reviews yet.</div>
          ) : (
            reviews.map((review) => (
              <article key={review.id} className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${review.status === 'hidden' ? 'border-stone-200 opacity-70' : 'border-stone-200'}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-stone-900">{review.productName}</p>
                    <div className="mt-1 flex items-center gap-2 text-sm text-stone-600">
                      <Stars value={review.rating} />
                      <span>by {review.customerName || 'Customer'}</span>
                      <span className="text-stone-400">· {new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${review.status === 'visible' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}>{review.status}</span>
                    <button type="button" disabled={busy === review.id} onClick={() => moderate(review, review.status === 'visible' ? 'hidden' : 'visible')} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold hover:bg-stone-50 disabled:opacity-50">
                      {review.status === 'visible' ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}
                    </button>
                  </div>
                </div>
                {review.comment && <p className="mt-3 whitespace-pre-line text-sm text-stone-700">{review.comment}</p>}
              </article>
            ))
          )}
        </section>

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button type="button" disabled={pagination.page <= 1} onClick={() => load(pagination.page - 1)} className="rounded-xl border border-stone-200 p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={18} /></button>
            <span className="text-sm text-stone-600">Page {pagination.page} of {pagination.totalPages}</span>
            <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => load(pagination.page + 1)} className="rounded-xl border border-stone-200 p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
