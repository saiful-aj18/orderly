'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserRound, LogOut, LoaderCircle, ShieldCheck } from 'lucide-react';
import OrderReviewForm from '@/components/OrderReviewForm';

export default function AccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [customer, setCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });

  useEffect(() => {
    let active = true;
    fetch('/api/customer/me', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data?.customer) { setCustomer(data.customer); loadOrders(active); loadReviews(); } })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function loadOrders(active = true) {
    setOrdersLoading(true);
    try {
      const response = await fetch('/api/customer/orders', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (active && response.ok) setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {} finally { if (active) setOrdersLoading(false); }
  }

  async function loadReviews() {
    try {
      const response = await fetch('/api/customer/reviews', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (response.ok) setReviews(Array.isArray(data.reviews) ? data.reviews : []);
    } catch {}
  }

  function update(event) {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch(`/api/customer/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not complete the request.');
      setCustomer(data.customer);
      setMessage(mode === 'login' ? 'You are signed in.' : 'Your account has been created.');
      router.refresh();
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  async function logout() {
    setSubmitting(true);
    try {
      await fetch('/api/customer/logout', { method: 'POST' });
      setCustomer(null);
      setOrders([]);
      setReviews([]);
      setForm({ name: '', email: '', phone: '', password: '' });
      setMessage('You have been signed out.');
    } finally { setSubmitting(false); }
  }

  return (
    <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:px-6 sm:pt-36 sm:pb-16 md:pt-36 lg:pt-40 lg:pb-20">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-black/15 bg-white shadow-2xl md:grid-cols-[0.9fr_1.1fr] dark:border-white/15 dark:bg-neutral-950">
        <section className="flex flex-col justify-between bg-neutral-950 p-8 text-white sm:p-10 border-b md:border-b-0 md:border-r border-white/10">
          <div>
            <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><UserRound size={23} /></div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-400">Orderly Kitchen</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl text-white">Your account,<br />your orders.</h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-neutral-300">Sign in to keep your details handy and make your next order easier.</p>
          </div>
          <div className="mt-12 flex items-center gap-2 text-xs text-neutral-300"><ShieldCheck size={15} className="text-emerald-400" /> Secure account session</div>
        </section>

        <section className="p-6 sm:p-10 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
          {loading ? (
            <div className="flex min-h-64 items-center justify-center"><LoaderCircle className="animate-spin text-emerald-600 dark:text-emerald-400" size={32} /></div>
          ) : customer ? (
            <div className="flex min-h-64 flex-col justify-center">
              <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Signed in</p>
              <h2 className="mt-2 text-2xl font-bold text-orange-500 dark:text-orange-400">Welcome, {customer.name}</h2>
              <p className="mt-2 text-sm font-medium text-neutral-700 dark:text-neutral-200">{customer.email}</p>
              {customer.phone && <p className="mt-1 text-sm font-medium text-neutral-700 dark:text-neutral-200">{customer.phone}</p>}
              
              <div className="mt-6">
                <h3 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-white">Your order history</h3>
                {ordersLoading ? (
                  <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">Loading orders…</p>
                ) : orders.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-neutral-100 p-4 text-sm leading-6 text-neutral-700 dark:bg-white/5 dark:text-neutral-300">No orders are linked to this account yet. Orders placed while signed in will appear here.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {orders.map((order) => (
                      <article key={order._id} className="rounded-2xl border border-black/15 p-4 dark:border-white/15 bg-neutral-50/50 dark:bg-neutral-900/50">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-neutral-900 dark:text-white">{order.orderNumber || `Order ${order._id.slice(-6)}`}</p>
                            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{new Date(order.createdAt).toLocaleString()}</p>
                          </div>
                          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold capitalize text-emerald-700 dark:text-emerald-300">{String(order.status || 'pending').replaceAll('_', ' ')}</span>
                        </div>
                        <div className="mt-3 space-y-1 text-sm text-neutral-700 dark:text-neutral-200">
                          {order.items.map((item, index) => <p key={`${order._id}-${index}`}>{item.name} × {item.quantity}</p>)}
                        </div>
                        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-black/10 pt-3 text-sm dark:border-white/10">
                          <span className="capitalize text-neutral-600 dark:text-neutral-400">{order.paymentMethod || 'cod'} · {order.paymentStatus || 'pending'}</span>
                          <strong className="text-neutral-900 dark:text-white">৳{Number(order.total || 0).toLocaleString('en-BD')}</strong>
                        </div>
                        {['delivered', 'completed'].includes(order.status) && (
                          <OrderReviewForm order={order} reviews={reviews} onSaved={loadReviews} />
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/" className="rounded-full bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200">Browse menu</Link>
                <Link href="/account/settings" className="rounded-full border border-black/20 px-5 py-3 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100 dark:border-white/20 dark:text-neutral-200 dark:hover:bg-white/10">Account settings</Link>
                <button onClick={logout} disabled={submitting} className="inline-flex items-center gap-2 rounded-full border border-black/20 px-5 py-3 text-sm font-medium transition hover:bg-neutral-100 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/10 text-neutral-800 dark:text-neutral-200"><LogOut size={16} /> Sign out</button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-7 flex gap-2 rounded-full bg-neutral-100 p-1 dark:bg-neutral-900 border border-black/5 dark:border-white/5">
                <button onClick={() => { setMode('login'); setMessage(''); }} className={`flex-1 rounded-full px-4 py-2.5 text-sm font-semibold transition ${mode === 'login' ? 'bg-white shadow-md text-neutral-900 dark:bg-neutral-800 dark:text-white' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'}`}>Sign in</button>
                <button onClick={() => { setMode('register'); setMessage(''); }} className={`flex-1 rounded-full px-4 py-2.5 text-sm font-semibold transition ${mode === 'register' ? 'bg-white shadow-md text-neutral-900 dark:bg-neutral-800 dark:text-white' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'}`}>Create account</button>
              </div>
              <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{mode === 'login' ? 'Enter your details to continue.' : 'It only takes a minute to get started.'}</p>
              
              <form onSubmit={submit} className="mt-6 space-y-4">
                {mode === 'register' && (
                  <>
                    <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Full name
                      <input name="name" value={form.name} onChange={update} autoComplete="name" required minLength={2} maxLength={100} className="mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
                    </label>
                    <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Phone number <span className="font-normal text-neutral-400">(optional)</span>
                      <input name="phone" value={form.phone} onChange={update} autoComplete="tel" className="mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
                    </label>
                  </>
                )}
                <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Email address
                  <input type="email" name="email" value={form.email} onChange={update} autoComplete="email" required maxLength={254} className="mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
                </label>
                <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Password
                  <input type="password" name="password" value={form.password} onChange={update} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} maxLength={128} className="mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
                  {mode === 'register' && <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">Use at least 8 characters.</span>}
                </label>
                {mode === 'login' && <Link href="/account/forgot-password" className="-mt-1 block text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">Forgot your password?</Link>}
                {message && <p role="status" className="rounded-xl bg-neutral-100 px-4 py-3 text-sm text-neutral-800 dark:bg-white/10 dark:text-neutral-200">{message}</p>}
                
                <button type="submit" disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 shadow-md">
                  {submitting && <LoaderCircle size={16} className="animate-spin" />}
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </button>
              </form>
              {mode === 'register' && <p className="mt-5 text-xs leading-5 text-neutral-500 dark:text-neutral-400">By creating an account, you agree to use accurate contact details for your orders.</p>}
            </>
          )}
        </section>
      </div>
    </main>
  );
}