'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bike, LogIn, LogOut, MapPin, Phone, RefreshCw, PackageCheck } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const nextAction = { assigned: ['picked_up', 'Picked up'], picked_up: ['on_the_way', 'On the way'], on_the_way: ['delivered', 'Mark delivered'] };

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

export default function DeliveryPage() {
  const [rider, setRider] = useState(null);
  const [orders, setOrders] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [codCollected, setCodCollected] = useState({});
  const [failReason, setFailReason] = useState({});

  const load = useCallback(async () => {
    const me = await fetch('/api/delivery/me', { cache: 'no-store' });
    if (!me.ok) { setRider(null); return; }
    const data = await me.json();
    setRider(data.rider);
    const response = await fetch('/api/delivery/orders', { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Could not load assigned orders.');
    setOrders(result.orders || []);
  }, []);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function login(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/delivery/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Login failed.');
      setPassword(''); await load();
      window.dispatchEvent(new Event('orderly-auth-changed'));
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function updateOrder(order, deliveryStatus) {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/delivery/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: String(order._id), deliveryStatus, codCollected: Boolean(codCollected[String(order._id)]), failureReason: (failReason[String(order._id)] || '').trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Update failed.');
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function logout() {
    await fetch('/api/delivery/logout', { method: 'POST' });
    setRider(null); setOrders([]);
    window.dispatchEvent(new Event('orderly-auth-changed'));
  }

  if (!rider) return <main className="relative mx-auto flex min-h-[75vh] max-w-md items-center px-4 pt-32 pb-12 sm:px-6 sm:pt-36 sm:pb-16 lg:pt-40 lg:pb-20">
    <form onSubmit={login} className="w-full rounded-3xl border border-black/10 bg-white p-7 shadow-xl dark:border-white/10 dark:bg-neutral-950">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><Bike /></div>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-orange-700">Orderly Delivery</p>
      <h1 className="mt-2 text-3xl font-bold text-neutral-900 dark:text-white">Rider sign in</h1>
      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Sign in with the account created by the restaurant administrator.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <label className="mt-5 block text-sm font-medium text-neutral-800 dark:text-neutral-200">Email<input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-300 bg-transparent px-3 py-3 text-neutral-900 outline-none focus:border-orange-500 dark:border-neutral-700 dark:text-white" /></label>
      <label className="mt-4 block text-sm font-medium text-neutral-800 dark:text-neutral-200">Password<input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-300 bg-transparent px-3 py-3 text-neutral-900 outline-none focus:border-orange-500 dark:border-neutral-700 dark:text-white" /></label>
      <button disabled={busy} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-black"><LogIn size={18} />{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>;

  return <main className="relative mx-auto min-h-[75vh] max-w-5xl px-4 pt-32 pb-8 sm:px-6 sm:pt-36 sm:pb-12 lg:pt-40 lg:pb-16">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-neutral-950 p-6 text-white">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">Orderly Delivery</p>
        <h1 className="mt-2 text-2xl font-bold text-white">Hello, {rider.name}</h1>
        <p className="mt-1 text-sm text-white/75">Your assigned deliveries and recent history</p>
        <p className="mt-2 text-xs text-white/60">{[rider.email, rider.phone].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex gap-2">
        <button onClick={() => load().catch((e) => setError(e.message))} className="rounded-xl border border-white/20 p-3 text-white hover:bg-white/10" aria-label="Refresh orders"><RefreshCw size={18} /></button>
        <button onClick={logout} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20"><LogOut size={16} />Logout</button>
      </div>
    </header>

    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      <Stat label="Assigned / in progress" value={orders.filter((o) => ['assigned','picked_up','on_the_way'].includes(o.deliveryStatus)).length} />
      <Stat label="Delivered" value={orders.filter((o) => o.deliveryStatus === 'delivered').length} />
      <Stat label="History shown" value={orders.length} />
    </div>

  <h2 className="mt-8 text-xl font-bold text-neutral-900!">My orders</h2>
    
    <div className="mt-4 space-y-4">
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
          No assigned deliveries yet.
        </div>
      ) : (
        orders.map((order) => {
          const action = nextAction[order.deliveryStatus];
          return (
            <article key={order._id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-neutral-950">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{order.orderNumber || String(order._id).slice(-8)}</p>
                  <h3 className="mt-1 text-lg font-bold text-neutral-900 dark:text-white">{order.customer?.name}</h3>
                  <p className="mt-1 flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300"><Phone size={14} className="text-neutral-500" />{order.customer?.phone}</p>
                  {order.customer?.address && (() => {
                    const { address, mapUrl } = getAddressDetails(order.customer.address);
                    return (
                      <div className="mt-1 space-y-2">
                        {address && (
                          <p className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                            <MapPin size={14} className="mt-0.5 shrink-0 text-neutral-500" />
                            <span>{address}</span>
                          </p>
                        )}
                        {mapUrl && (
                          <a
                            href={mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 transition hover:bg-orange-100"
                          >
                            <MapPin size={14} /> Open location in Google Maps
                          </a>
                        )}
                      </div>
                    );
                  })()}
                  {order.customer?.notes && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><span className="font-semibold">Delivery instructions:</span> {order.customer.notes}</p>}
                  {order.deliveryStatus === 'failed' && order.deliveryFailureReason && <p className="mt-2 text-sm text-red-600">Failed: {order.deliveryFailureReason}</p>}
                </div>
                <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold capitalize text-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
                  {String(order.deliveryStatus).replaceAll('_',' ')}
                </span>
              </div>

              <div className="mt-4 border-t border-neutral-100 pt-4 dark:border-white/10">
                <ul className="space-y-1 text-sm text-neutral-800 dark:text-neutral-200">
                  {(order.items || []).map((item, i) => (
                    <li key={`${item.name}-${i}`} className="flex justify-between gap-4">
                      <span>{item.quantity} × {item.name}</span>
                      <span className="font-medium text-neutral-900 dark:text-white">{money(item.price * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex justify-between font-bold text-neutral-900 dark:text-white">
                  <span>Total · {String(order.paymentMethod || 'cod').toUpperCase()}</span>
                  <span>{money(order.total)}</span>
                </div>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Payment: <span className="capitalize font-medium text-neutral-700 dark:text-neutral-300">{order.paymentStatus}</span></p>
              </div>

              {action && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {action[0] === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid' && (
                    <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                      <input type="checkbox" checked={Boolean(codCollected[String(order._id)])} onChange={(e) => setCodCollected((old) => ({ ...old, [String(order._id)]: e.target.checked }))} className="h-4 w-4 rounded border-neutral-300 text-orange-600 focus:ring-orange-500" />
                      COD cash collected
                    </label>
                  )}
                  <button 
                    disabled={busy || (action[0] === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid' && !codCollected[String(order._id)])} 
                    onClick={() => updateOrder(order, action[0])} 
                    className="ml-auto flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                  >
                    <PackageCheck size={16} />{action[1]}
                  </button>
                  <label className="w-full text-xs font-medium text-neutral-600 dark:text-neutral-400">Reason (needed for a failed delivery)
                    <input
                      value={failReason[String(order._id)] || ''}
                      onChange={(e) => setFailReason((old) => ({ ...old, [String(order._id)]: e.target.value }))}
                      maxLength={300}
                      className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-500 dark:border-neutral-700 dark:text-white"
                    />
                  </label>
                  <button 
                    disabled={busy || (failReason[String(order._id)] || '').trim().length < 3} 
                    onClick={() => updateOrder(order, 'failed')} 
                    className="rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-900"
                  >
                    Failed delivery
                  </button>
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  </main>;
}

function Stat({ label, value }) { 
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-neutral-950">
      <p className="text-sm text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-neutral-900 dark:text-white">{value}</p>
    </div>
  ); 
}