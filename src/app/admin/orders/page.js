'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { Loader2, RefreshCw, Search, ChevronLeft, ChevronRight, ReceiptText, MapPin, ExternalLink } from 'lucide-react';

const money = (v) => `৳${Number(v || 0).toLocaleString('en-BD')}`;
const statuses = ['pending','confirmed','preparing','ready','out_for_delivery','delivered','completed','cancelled','rejected'];
const label = (value='') => value.replaceAll('_',' ');

// Checkout stores the typed address and optional Google Maps URL together.
function getAddressDetails(rawAddress = '') {
  const raw = String(rawAddress || '');
  const match = raw.match(/https?:[^\s]*/i);
  const candidate = match ? match[0].replace(/[),.;]+$/, '') : '';
  const mapUrl = /^https?:\/\/(?:www\.)?(?:google\.com\/maps|maps\.app\.goo\.gl)/i.test(candidate)
    ? candidate
    : '';
  const address = raw
    .replace(mapUrl, '')
    .replace(/map location\s*:?/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { address, mapUrl };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [riders, setRiders] = useState([]);
  const [filters, setFilters] = useState({ search: '', status: '', source: '', paymentStatus: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async (page = 1) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
      const [orderRes, riderRes] = await Promise.all([
        fetch(`/api/admin/orders?${params}`, { cache: 'no-store' }),
        fetch('/api/admin/delivery-men', { cache: 'no-store' }),
      ]);
      const data = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) throw new Error(data.message || 'Could not load orders.');
      const riderData = await riderRes.json().catch(() => ({}));
      setOrders(data.orders || []); setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      setRiders(riderRes.ok ? riderData.deliveryMen || [] : []);
    } catch (e) { setError(e.message || 'Could not load orders.'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(1); }, [load]);

  async function updateOrder(id, payload, successText) {
    setBusy(id); setError(''); setMessage('');
    try {
      const endpoint = payload.kind === 'assign' ? `/api/admin/orders/${id}/assign` : `/api/admin/orders/${id}`;
      const body = payload.kind === 'assign' ? { deliveryManId: payload.value || null } : { status: payload.value };
      const response = await fetch(endpoint, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Update failed.');
      setMessage(successText); await load(pagination.page);
    } catch (e) { setError(e.message || 'Update failed.'); }
    finally { setBusy(''); }
  }

  return <AdminShell><div className="space-y-6">
    <AdminPageHeader eyebrow="Operations" title="Order Management" description="Search and filter every order, update its workflow, and assign delivery riders." />
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="relative block xl:col-span-2"><span className="sr-only">Search orders</span><Search className="absolute left-3 top-3 text-stone-400" size={17}/><input value={filters.search} onChange={(e)=>setFilters((f)=>({...f,search:e.target.value}))} placeholder="Order number, customer or phone" className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-orange-400" /></label>
        <select aria-label="Filter by order status" value={filters.status} onChange={(e)=>setFilters((f)=>({...f,status:e.target.value}))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm"><option value="">All order statuses</option>{statuses.map((s)=><option key={s} value={s}>{label(s)}</option>)}</select>
        <select aria-label="Filter by source" value={filters.source} onChange={(e)=>setFilters((f)=>({...f,source:e.target.value}))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm"><option value="">All sources</option>{['website','facebook','pos','phone','whatsapp'].map((s)=><option key={s} value={s}>{label(s)}</option>)}</select>
        <select aria-label="Filter by payment status" value={filters.paymentStatus} onChange={(e)=>setFilters((f)=>({...f,paymentStatus:e.target.value}))} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm"><option value="">All payment statuses</option>{['pending','paid','failed','refunded'].map((s)=><option key={s} value={s}>{s}</option>)}</select>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-stone-500">{pagination.total} matching order{pagination.total===1?'':'s'}</p><button onClick={()=>load(pagination.page)} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold hover:bg-stone-50"><RefreshCw size={15}/>Refresh</button></div>
    </section>
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      {loading ? <div className="flex items-center justify-center gap-2 p-12 text-stone-500"><Loader2 className="animate-spin"/>Loading orders…</div> : orders.length===0 ? <div className="p-12 text-center"><ReceiptText className="mx-auto mb-3 text-stone-300" size={34}/><p className="font-semibold text-stone-700">No orders found</p><p className="mt-1 text-sm text-stone-500">Try changing your search or filters.</p></div> : <div className="divide-y divide-stone-100">{orders.map((order)=><article key={order._id} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><Link href={`/admin/orders/${order._id}`} className="font-extrabold text-stone-900 hover:text-orange-700 hover:underline">{order.orderNumber || `Order ${order._id.slice(-6)}`}</Link><p className="mt-1 text-sm text-stone-600">{order.customer?.name || 'Customer'} · {order.customer?.phone || 'No phone'}</p><p className="mt-1 text-xs text-stone-400">{order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Date unavailable'} · {label(order.source || 'website')}</p></div><div className="text-right"><p className="text-lg font-black">{money(order.total)}</p><p className="text-xs capitalize text-stone-500">{label(order.paymentMethod || 'cod')} · {order.paymentStatus || 'pending'}</p></div></div>
        <div className="mt-3 flex flex-wrap gap-2">{(order.items || []).map((item,index)=><span key={`${item.name}-${index}`} className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-xs text-stone-600">{item.name} × {item.quantity}</span>)}</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold uppercase tracking-wide text-stone-500">Order status<select disabled={busy===order._id} value={order.status} onChange={(e)=>updateOrder(order._id,{kind:'status',value:e.target.value},'Order status updated.')} className="mt-1.5 block w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm font-medium capitalize text-stone-800"><option value={order.status}>{label(order.status)}</option>{statuses.filter((s)=>s!==order.status).map((s)=><option key={s} value={s}>{label(s)}</option>)}</select></label>
          {order.orderType==='delivery' && <label className="text-xs font-bold uppercase tracking-wide text-stone-500">Delivery rider<select disabled={busy===order._id} value={order.deliveryManId?._id || ''} onChange={(e)=>updateOrder(order._id,{kind:'assign',value:e.target.value},'Delivery assignment updated.')} className="mt-1.5 block w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm font-medium text-stone-800"><option value="">Unassigned</option>{riders.filter((r)=>r.isActive).map((r)=><option key={r.id} value={r.id}>{r.name} · {r.phone}</option>)}</select></label>}
        </div>
        {order.customer?.address && (() => {
          const { address, mapUrl } = getAddressDetails(order.customer.address);
          return (
            <div className="mt-3 space-y-2 text-sm">
              {address && <p className="text-stone-500"><span className="font-semibold text-stone-700">Address:</span> {address}</p>}
              {mapUrl && (
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 transition hover:border-orange-300 hover:bg-orange-100"
                >
                  <MapPin size={14} /> Open customer location in Google Maps <ExternalLink size={13} />
                </a>
              )}
            </div>
          );
        })()}
      </article>)}</div>}
      <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3 sm:px-5"><p className="text-xs text-stone-500">Page {pagination.page} of {pagination.totalPages}</p><div className="flex gap-2"><button disabled={loading||pagination.page<=1} onClick={()=>load(pagination.page-1)} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold disabled:opacity-40"><ChevronLeft size={16}/>Previous</button><button disabled={loading||pagination.page>=pagination.totalPages} onClick={()=>load(pagination.page+1)} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next<ChevronRight size={16}/></button></div></div>
    </section>
  </div></AdminShell>;
}
