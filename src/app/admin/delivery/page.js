'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { Loader2, RefreshCw, Truck, UserPlus } from 'lucide-react';

const initialForm = { name: '', email: '', phone: '', password: '' };
const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;

export default function AdminDeliveryPage() {
  const [riders, setRiders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyOrder, setBusyOrder] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [riderRes, dashRes] = await Promise.all([
        fetch('/api/admin/delivery-men', { cache: 'no-store' }),
        fetch('/api/admin/dashboard', { cache: 'no-store' }),
      ]);
      const riderData = await riderRes.json().catch(() => ({}));
      const dashData = await dashRes.json().catch(() => ({}));
      if (!riderRes.ok) throw new Error(riderData.message || 'Could not load delivery staff.');
      if (!dashRes.ok) throw new Error(dashData.message || 'Could not load orders.');
      setRiders(riderData.deliveryMen || []);
      setOrders((dashData.recentOrders || []).filter((o) => o.status !== 'cancelled' && o.status !== 'rejected' && o.status !== 'delivered' && o.status !== 'completed'));
    } catch (e) { setError(e.message || 'Something went wrong.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createRider(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/delivery-men', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not create delivery account.');
      setForm(initialForm); setMessage('Delivery account created successfully.'); await load();
    } catch (e) { setError(e.message || 'Could not create account.'); }
    finally { setSaving(false); }
  }

  async function assign(orderId, deliveryManId) {
    setBusyOrder(orderId); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/assign`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deliveryManId: deliveryManId || null }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Assignment failed.');
      setMessage('Delivery assignment updated.'); await load();
    } catch (e) { setError(e.message || 'Assignment failed.'); }
    finally { setBusyOrder(''); }
  }

  return <AdminShell><div className="space-y-8 lg:pt-30 sm:pt-32 ">
    <AdminPageHeader eyebrow="Operations" title="Delivery Management" description="Create delivery accounts and assign active delivery orders to riders." />
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-orange-50 p-3 text-orange-600"><UserPlus size={21}/></span><div><h2 className="text-lg font-bold">Create delivery account</h2><p className="text-sm text-stone-500">Use a unique email and a password of at least 10 characters.</p></div></div>
      <form onSubmit={createRider} className="grid gap-4 sm:grid-cols-2">
        {[['name','Full name','text'],['email','Email address','email'],['phone','Phone number','tel'],['password','Temporary password (10+ chars)','password']].map(([key,label,type]) => <label key={key} className="block text-sm font-semibold text-stone-700">{label}<input required type={type} minLength={key==='password'?10:undefined} autoComplete={key==='password'?'new-password':undefined} value={form[key]} onChange={(e)=>setForm((v)=>({...v,[key]:e.target.value}))} className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100" /></label>)}
        <div className="sm:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 font-bold text-white transition hover:bg-orange-600 disabled:opacity-60">{saving?<Loader2 className="animate-spin" size={17}/>:<UserPlus size={17}/>}Create rider</button></div>
      </form>
    </section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="rounded-xl bg-orange-50 p-3 text-orange-600"><Truck size={21}/></span><div><h2 className="text-lg font-bold">Active delivery orders</h2><p className="text-sm text-stone-500">Only orders returned by the admin overview are shown here.</p></div></div><button onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold hover:bg-stone-50"><RefreshCw size={15}/>Refresh</button></div>
      {loading ? <div className="flex items-center gap-2 py-10 text-stone-500"><Loader2 className="animate-spin"/>Loading delivery data…</div> : orders.length === 0 ? <div className="rounded-xl bg-stone-50 p-8 text-center text-sm text-stone-500">No active recent orders available for assignment.</div> : <div className="space-y-3">{orders.map((order)=><div key={order._id} className="grid gap-3 rounded-xl border border-stone-200 p-4 md:grid-cols-[1fr_220px] md:items-center"><div><div className="flex flex-wrap items-center gap-2"><span className="font-bold">{order.orderNumber || `Order ${String(order._id).slice(-6)}`}</span><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold capitalize text-amber-700">{order.status || 'pending'}</span></div><p className="mt-1 text-sm text-stone-600">{order.customerName || 'Customer'} · {money(order.total)}</p><p className="mt-1 text-xs text-stone-400">{order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Date unavailable'}</p></div><div><label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-500">Assign rider</label><select disabled={busyOrder===order._id} value={order.deliveryManId || ''} onChange={(e)=>assign(order._id,e.target.value)} className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"><option value="">Unassigned</option>{riders.filter((r)=>r.isActive).map((r)=><option key={r.id} value={r.id}>{r.name} · {r.phone}</option>)}</select>{busyOrder===order._id && <p className="mt-1 text-xs text-stone-500">Saving assignment…</p>}</div></div>)}</div>}
    </section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-bold">Delivery team</h2><div className="mt-4 divide-y divide-stone-100">{riders.length===0 ? <p className="py-4 text-sm text-stone-500">No delivery accounts created yet.</p> : riders.map((r)=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold">{r.name}</p><p className="text-sm text-stone-500">{r.email} · {r.phone}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${r.isActive?'bg-emerald-50 text-emerald-700':'bg-stone-100 text-stone-500'}`}>{r.isActive?'Active':'Inactive'}</span></div>)}</div>
    </section>
  </div></AdminShell>;
}
