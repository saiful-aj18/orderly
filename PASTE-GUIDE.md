# Orderly Phase 7: paste guide

Prottek file-er **location** heading-e ache. `NEW` = notun file banao, `REPLACE` = purano file-er pura content muche ei code boshao, `EDIT` = boro file, shudhu dekhano change gulo koro (diff: `-` line muche, `+` line boshao).

Shortcut: `orderly-phase7-changed-files.zip` project folder-e extract kore "overwrite" korle ei sob ekbare hoye jay.

Ar `UPGRADE_STATUS.md` (underscore wala) file ta **delete** koro.

## NEW: `PHASE7-NOTES.md`

```md
# Phase 7: reliability fixes, stock, reviews, password reset

## New environment variables
| Name | Purpose |
|---|---|
| RESEND_API_KEY | API key from resend.com (password reset emails) |
| EMAIL_FROM | Sender on a domain verified in Resend |
| PAYMENT_FALLBACK_EMAIL | Optional email sent to SSLCOMMERZ for guest payments |

Upstash Redis (UPSTASH_REDIS_REST_URL / TOKEN) is REQUIRED: every rate-limited endpoint (register, login, orders, reset password, reviews, payments) returns an error without it.
NEXT_PUBLIC_SITE_URL must be your real public URL (used in reset links and payment callbacks).

## Database changes (automatic, no migration needed)
- Product: `trackStock` (default false), `stock` (default 0). Existing products behave exactly as before.
- Order: `paymentAttempts`, `paidAt`, `codCollectedAmount`, `codCollectedAt`, `deliveryFailureReason`, `deliveryTimestamps.failedAt`, `stockReservations`, `statusHistory[].note`.
- Order: new UNIQUE partial index on `transactionId` (ignores empty values). If index creation fails, look for two orders sharing one non-empty transactionId.
- Customer: `passwordResetTokenHash`, `passwordResetExpires`, `passwordChangedAt` (all hidden from queries by default).
- New collection: `reviews` (unique per order + product).

## New / changed API routes
| Route | Who | Purpose |
|---|---|---|
| POST /api/customer/forgot-password | public | email a reset link (same reply for every email) |
| POST /api/customer/reset-password | public + token | set a new password (token works once, 30 min) |
| POST /api/customer/change-password | customer | change password, signs out other devices |
| PATCH /api/customer/profile | customer | name, phone, up to 5 saved addresses |
| GET /api/customer/reviews | customer | my reviews |
| GET /api/reviews?productId= | public | visible reviews + average |
| POST /api/reviews | customer | review an item from my delivered order |
| GET /api/admin/reviews | admin | list/filter reviews |
| PATCH /api/admin/reviews/[id] | admin | hide / show a review |
| POST /api/orders | public | now accepts `Idempotency-Key` header and checks stock |
| PATCH /api/delivery/orders | rider | now checks the order workflow; failed delivery needs `failureReason` |

## Behaviour to know
- Stock is deducted when the order is placed (also for online-payment orders). If an online payment fails and the customer never retries, stock stays reserved until an admin cancels that order (cancel/reject gives stock back).
- A rider can pick up only when the admin has set the order to Ready. Pickup moves the order to Out for delivery; Delivered moves it to Delivered.
- Failed delivery keeps the order open: the admin can assign another rider.

## Manual test checklist (not run yet - needs a real database)
1. Register, sign out, "Forgot your password?", open the logged link (dev mode prints it in the server console), set a new password, sign in.
2. Change password in /account/settings: other browser session must be signed out.
3. Set a product to track stock = 2, order 3 -> error; order 2 -> product shows unavailable; cancel the order in admin -> stock back to 2.
4. Double click "place order": only one order appears.
5. Admin sets order Ready -> rider assigned -> Picked up -> On the way -> Delivered (COD: tick cash collected). Try the same on a cancelled order: must be refused.
6. Delivered order: customer sees "Rate your food" on /account, submits a review; second submit refused; admin hides it at /admin/reviews and the menu rating updates.
7. SSLCOMMERZ sandbox: pay, cancel, fail, then retry; send the IPN twice -> order is paid once.
```

## NEW: `src/app/account/forgot-password/page.js`

```js
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, MailCheck } from 'lucide-react';

const inputClass = 'mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/customer/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not send the reset link.');
      setDone(true);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:px-6 sm:pt-36 lg:pt-40">
      <div className="mx-auto max-w-md rounded-3xl border border-black/15 bg-white p-7 shadow-2xl sm:p-9 dark:border-white/15 dark:bg-neutral-950">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Forgot your password?</h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">Enter your account email and we will send you a link to choose a new one.</p>

        {done ? (
          <div role="status" className="mt-6 flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <MailCheck size={20} className="shrink-0" />
            <p>If an account exists for that email, a reset link is on its way. The link works for 30 minutes.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Email address
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} className={inputClass} />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60">
              {busy && <LoaderCircle size={16} className="animate-spin" />} Send reset link
            </button>
          </form>
        )}

        <Link href="/account" className="mt-6 inline-block text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">← Back to sign in</Link>
      </div>
    </main>
  );
}
```

## NEW: `src/app/account/reset-password/page.js`

```js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LoaderCircle } from 'lucide-react';

const inputClass = 'mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') || '');
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');

    setBusy(true);
    try {
      const response = await fetch('/api/customer/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not reset the password.');
      setDone(true);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:px-6 sm:pt-36 lg:pt-40">
      <div className="mx-auto max-w-md rounded-3xl border border-black/15 bg-white p-7 shadow-2xl sm:p-9 dark:border-white/15 dark:bg-neutral-950">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Choose a new password</h1>

        {done ? (
          <div role="status" className="mt-6 space-y-4">
            <p className="flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 size={20} className="shrink-0" />Your password has been changed.</p>
            <Link href="/account" className="inline-block rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700">Sign in</Link>
          </div>
        ) : !token ? (
          <div className="mt-6 space-y-3 text-sm text-neutral-700 dark:text-neutral-300">
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">This reset link is incomplete. Please request a new one.</p>
            <Link href="/account/forgot-password" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">Request a new link</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">New password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
              <span className="mt-1 block text-xs font-normal text-neutral-500">Use at least 8 characters.</span>
            </label>
            <label className="block text-sm font-semibold text-neutral-800 dark:text-neutral-200">Confirm new password
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60">
              {busy && <LoaderCircle size={16} className="animate-spin" />} Change password
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
```

## NEW: `src/app/account/settings/page.js`

```js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, Plus, Trash2 } from 'lucide-react';

const inputClass = 'mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white';
const cardClass = 'rounded-3xl border border-black/15 bg-white p-6 shadow-sm sm:p-8 dark:border-white/15 dark:bg-neutral-950';

function Notice({ notice }) {
  if (!notice?.text) return null;
  const tone = notice.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800';
  return <p role={notice.type === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${tone}`}>{notice.text}</p>;
}

async function send(url, method, body) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

export default function AccountSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [addresses, setAddresses] = useState([]);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [profileNotice, setProfileNotice] = useState(null);
  const [addressNotice, setAddressNotice] = useState(null);
  const [passwordNotice, setPasswordNotice] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/customer/me', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !data?.customer) return;
        setSignedIn(true);
        setProfile({ name: data.customer.name || '', phone: data.customer.phone || '' });
        setAddresses((data.customer.addresses || []).map((a) => ({ label: a.label || 'Home', address: a.address || '', isDefault: Boolean(a.isDefault) })));
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy('profile'); setProfileNotice(null);
    try {
      await send('/api/customer/profile', 'PATCH', { name: profile.name, phone: profile.phone });
      setProfileNotice({ type: 'ok', text: 'Profile saved.' });
    } catch (e) { setProfileNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  function changeAddress(index, patch) {
    setAddresses((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function makeDefault(index) {
    setAddresses((list) => list.map((item, i) => ({ ...item, isDefault: i === index })));
  }

  async function saveAddresses(event) {
    event.preventDefault();
    setBusy('addresses'); setAddressNotice(null);
    try {
      const data = await send('/api/customer/profile', 'PATCH', { addresses });
      setAddresses((data.customer.addresses || []).map((a) => ({ label: a.label, address: a.address, isDefault: a.isDefault })));
      setAddressNotice({ type: 'ok', text: 'Addresses saved.' });
    } catch (e) { setAddressNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordNotice(null);
    if (passwords.newPassword !== passwords.confirm) return setPasswordNotice({ type: 'error', text: 'The two new passwords do not match.' });
    setBusy('password');
    try {
      await send('/api/customer/change-password', 'POST', { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordNotice({ type: 'ok', text: 'Password changed. Other devices have been signed out.' });
    } catch (e) { setPasswordNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  if (loading) {
    return <main className="flex min-h-[75vh] items-center justify-center pt-32"><LoaderCircle className="animate-spin text-emerald-600" size={32} /></main>;
  }

  if (!signedIn) {
    return (
      <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:pt-36 lg:pt-40">
        <div className={`mx-auto max-w-md text-center ${cardClass}`}>
          <p className="text-neutral-700 dark:text-neutral-300">Please sign in to manage your account.</p>
          <Link href="/account" className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700">Sign in</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:px-6 sm:pt-36 lg:pt-40">
      <div className="mx-auto max-w-2xl space-y-6 text-neutral-900 dark:text-neutral-100">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Account settings</h1>
          <Link href="/account" className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">← My account</Link>
        </div>

        <form onSubmit={saveProfile} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Profile</h2>
          <label className="block text-sm font-semibold">Full name
            <input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={100} autoComplete="name" className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">Phone number
            <input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} maxLength={30} autoComplete="tel" className={inputClass} />
          </label>
          <Notice notice={profileNotice} />
          <button type="submit" disabled={busy === 'profile'} className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy === 'profile' ? 'Saving…' : 'Save profile'}</button>
        </form>

        <form onSubmit={saveAddresses} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Saved delivery addresses</h2>
          {addresses.length === 0 && <p className="text-sm text-neutral-500">No saved addresses yet.</p>}
          {addresses.map((item, index) => (
            <div key={index} className="space-y-3 rounded-2xl border border-black/10 p-4 dark:border-white/10">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <label className="block text-sm font-semibold">Label
                  <input value={item.label} onChange={(e) => changeAddress(index, { label: e.target.value })} maxLength={40} className={inputClass} />
                </label>
                <label className="block text-sm font-semibold">Address
                  <input value={item.address} onChange={(e) => changeAddress(index, { address: e.target.value })} required minLength={5} maxLength={500} className={inputClass} />
                </label>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm"><input type="radio" name="defaultAddress" checked={item.isDefault} onChange={() => makeDefault(index)} className="accent-emerald-600" /> Default address</label>
                <button type="button" onClick={() => setAddresses((list) => list.filter((_, i) => i !== index))} className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:underline"><Trash2 size={14} /> Remove</button>
              </div>
            </div>
          ))}
          {addresses.length < 5 && (
            <button type="button" onClick={() => setAddresses((list) => [...list, { label: 'Home', address: '', isDefault: list.length === 0 }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"><Plus size={16} /> Add an address</button>
          )}
          <Notice notice={addressNotice} />
          <button type="submit" disabled={busy === 'addresses'} className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy === 'addresses' ? 'Saving…' : 'Save addresses'}</button>
        </form>

        <form onSubmit={changePassword} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Change password</h2>
          <label className="block text-sm font-semibold">Current password
            <input type="password" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} autoComplete="current-password" required maxLength={128} className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">New password
            <input type="password" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">Confirm new password
            <input type="password" value={passwords.confirm} onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
          </label>
          <Notice notice={passwordNotice} />
          <button type="submit" disabled={busy === 'password'} className="rounded-full bg-neutral-950 px-5 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-black">{busy === 'password' ? 'Changing…' : 'Change password'}</button>
        </form>
      </div>
    </main>
  );
}
```

## NEW: `src/app/admin/reviews/page.js`

```js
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
```

## NEW: `src/app/api/admin/reviews/[id]/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Review from '@/models/Review';
import { invalidateProducts } from '@/lib/products';

export const runtime = 'nodejs';

// Hide or show a review (moderation). Hidden reviews are excluded from ratings.
export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);

    if (!mongoose.isValidObjectId(id) || !body || !['visible', 'hidden'].includes(body.status)) {
      return NextResponse.json({ message: 'Invalid review or status.' }, { status: 400 });
    }

    await connectDB();
    const review = await Review.findByIdAndUpdate(
      id,
      { $set: { status: body.status, moderatedBy: String(admin.email || 'admin'), moderatedAt: new Date() } },
      { new: true }
    ).select('status').lean();

    if (!review) return NextResponse.json({ message: 'Review not found.' }, { status: 404 });

    invalidateProducts();
    return NextResponse.json({ success: true, status: review.status });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Moderate review failed:', error);
    return NextResponse.json(
      { message: unauthorized ? 'Admin authentication required.' : 'Could not update the review.' },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
```

## NEW: `src/app/api/admin/reviews/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Review from '@/models/Review';
import Product from '@/models/Product';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = 20;

    const filter = {};
    if (['visible', 'hidden'].includes(status)) filter.status = status;
    const rating = Number.parseInt(searchParams.get('rating') || '', 10);
    if (rating >= 1 && rating <= 5) filter.rating = rating;

    await connectDB();
    const [reviews, total] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Review.countDocuments(filter),
    ]);

    const productIds = [...new Set(reviews.map((review) => String(review.product)))];
    const products = await Product.find({ _id: { $in: productIds } }).select('name').lean();
    const names = new Map(products.map((product) => [String(product._id), product.name]));

    return NextResponse.json({
      reviews: reviews.map((review) => ({
        id: String(review._id),
        productId: String(review.product),
        productName: names.get(String(review.product)) || 'Deleted product',
        orderId: String(review.order),
        customerName: review.customerName,
        rating: review.rating,
        comment: review.comment,
        status: review.status,
        createdAt: review.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin reviews failed:', error);
    return NextResponse.json(
      { message: unauthorized ? 'Admin authentication required.' : 'Could not load reviews.' },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
```

## NEW: `src/app/api/customer/change-password/route.js`

```js
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { createCustomerToken } from '@/lib/customer-auth';
import { CUSTOMER_COOKIE, customerCookieOptions, getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'change-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: '_id email', withPasswordHash: true });
    if (!customer) return NextResponse.json({ message: 'Please sign in first.' }, { status: 401 });

    const body = await request.json().catch(() => null);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || currentPassword.length > 128 || newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json({ message: 'New password must be 8–128 characters.' }, { status: 400 });
    }
    if (!(await bcrypt.compare(currentPassword, customer.passwordHash))) {
      return NextResponse.json({ message: 'Your current password is incorrect.' }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ message: 'Choose a password different from the current one.' }, { status: 400 });
    }

    await connectDB();
    // Every session issued before this moment (other devices too) stops working.
    await Customer.updateOne(
      { _id: customer._id },
      {
        $set: {
          passwordHash: await bcrypt.hash(newPassword, 12),
          passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
        },
        $unset: { passwordResetTokenHash: '', passwordResetExpires: '' },
      }
    );

    // Keep THIS browser signed in with a fresh session.
    const token = await createCustomerToken(customer);
    const response = NextResponse.json({ success: true, message: 'Your password has been changed.' });
    response.cookies.set(CUSTOMER_COOKIE, token, customerCookieOptions());
    return response;
  } catch (error) {
    console.error('Change password failed:', error);
    return NextResponse.json({ message: 'Could not change the password right now.' }, { status: 500 });
  }
}
```

## NEW: `src/app/api/customer/forgot-password/route.js`

```js
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { escapeHtml, sendEmail } from '@/lib/email';

export const runtime = 'nodejs';

const GENERIC = {
  success: true,
  message: 'If an account exists for that email, a password reset link has been sent.',
};

// Always answers the same way, so nobody can use this form to find out which emails have accounts.
export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'forgot-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ message: 'Please enter a valid email address.' }, { status: 400 });
    }

    await connectDB();
    const customer = await Customer.findOne({ email, isActive: true }).select('_id name email').lean();

    if (customer) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      await Customer.updateOne(
        { _id: customer._id },
        { $set: { passwordResetTokenHash: tokenHash, passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000) } }
      );

      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, '');
      if (!siteUrl) {
        console.error('NEXT_PUBLIC_SITE_URL is not set, so the reset link cannot be built.');
      } else {
        const link = `${siteUrl}/account/reset-password?token=${token}`;
        try {
          const result = await sendEmail({
            to: customer.email,
            subject: 'Reset your Orderly password',
            text: `Hi ${customer.name},\n\nUse this link to choose a new password (valid for 30 minutes):\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
            html: `<p>Hi ${escapeHtml(customer.name)},</p><p>Use this link to choose a new password (valid for 30 minutes):</p><p><a href="${link}">Reset my password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
          });
          if (!result.sent) {
            console.error('Email provider is not configured (RESEND_API_KEY / EMAIL_FROM).');
            // Local development only: print the link so the flow can be tested without email.
            if (process.env.NODE_ENV !== 'production') console.log(`[dev] Password reset link for ${customer.email}: ${link}`);
          }
        } catch (error) {
          console.error('Password reset email failed:', error.message);
        }
      }
    }

    return NextResponse.json(GENERIC);
  } catch (error) {
    console.error('Forgot password failed:', error);
    return NextResponse.json({ message: 'Password reset is temporarily unavailable.' }, { status: 500 });
  }
}
```

## NEW: `src/app/api/customer/profile/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

const PHONE_PATTERN = /^[+\d][\d\s()-]{5,29}$/;

// Update name, phone and saved delivery addresses (max 5). Email and role cannot be changed here.
export async function PATCH(request) {
  try {
    const limit = await checkRateLimit(request, 'profile');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many requests. Try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in first.' }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ message: 'Invalid request.' }, { status: 400 });
    }

    const updates = {};

    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 100) {
        return NextResponse.json({ message: 'Name must be 2–100 characters.' }, { status: 400 });
      }
      updates.name = name;
    }

    if (body.phone !== undefined) {
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      if (phone && !PHONE_PATTERN.test(phone)) {
        return NextResponse.json({ message: 'Enter a valid phone number.' }, { status: 400 });
      }
      updates.phone = phone;
    }

    if (body.addresses !== undefined) {
      if (!Array.isArray(body.addresses) || body.addresses.length > 5) {
        return NextResponse.json({ message: 'You can save up to 5 addresses.' }, { status: 400 });
      }

      const addresses = [];
      for (const entry of body.addresses) {
        const label = typeof entry?.label === 'string' ? entry.label.trim() : 'Home';
        const address = typeof entry?.address === 'string' ? entry.address.trim() : '';
        if (address.length < 5 || address.length > 500 || label.length > 40) {
          return NextResponse.json({ message: 'Each address must be 5–500 characters (label up to 40).' }, { status: 400 });
        }
        addresses.push({ label: label || 'Home', address, isDefault: entry?.isDefault === true });
      }

      // Exactly one default when there is at least one address.
      const firstDefault = addresses.findIndex((item) => item.isDefault);
      addresses.forEach((item, index) => { item.isDefault = addresses.length > 0 && index === (firstDefault === -1 ? 0 : firstDefault); });
      updates.addresses = addresses;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ message: 'Nothing to update.' }, { status: 400 });
    }

    await connectDB();
    const updated = await Customer.findByIdAndUpdate(customer._id, { $set: updates }, { new: true, runValidators: true })
      .select('name email phone addresses')
      .lean();

    return NextResponse.json({ success: true, customer: { ...updated, id: String(updated._id), _id: undefined } });
  } catch (error) {
    console.error('Profile update failed:', error);
    return NextResponse.json({ message: 'Could not update your profile.' }, { status: 500 });
  }
}
```

## NEW: `src/app/api/customer/reset-password/route.js`

```js
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'reset-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    // Only a 64-character hex string can be a real token (this also blocks object/operator injection).
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return NextResponse.json({ message: 'This reset link is invalid or has expired.' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ message: 'Password must be 8–128 characters.' }, { status: 400 });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const passwordHash = await bcrypt.hash(password, 12);
    await connectDB();

    // One conditional update: the token works once and only before it expires.
    const result = await Customer.updateOne(
      { passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() }, isActive: true },
      {
        $set: { passwordHash, passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000) },
        $unset: { passwordResetTokenHash: '', passwordResetExpires: '' },
      }
    );

    if (result.modifiedCount !== 1) {
      return NextResponse.json({ message: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Your password has been changed. You can sign in now.' });
  } catch (error) {
    console.error('Reset password failed:', error);
    return NextResponse.json({ message: 'Could not reset the password right now.' }, { status: 500 });
  }
}
```

## NEW: `src/app/api/customer/reviews/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Review from '@/models/Review';
import { getCustomerSession } from '@/lib/customer-guard';

export const dynamic = 'force-dynamic';

// The signed-in customer's own reviews (so the order history knows which items are already reviewed).
export async function GET() {
  try {
    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in.' }, { status: 401 });

    await connectDB();
    const reviews = await Review.find({ customer: customer._id })
      .sort({ createdAt: -1 })
      .limit(200)
      .select('order product rating comment status createdAt')
      .lean();

    return NextResponse.json({
      reviews: reviews.map((review) => ({
        id: String(review._id),
        orderId: String(review.order),
        productId: String(review.product),
        rating: review.rating,
        comment: review.comment,
        status: review.status,
      })),
    });
  } catch (error) {
    console.error('Load customer reviews failed:', error);
    return NextResponse.json({ message: 'Could not load your reviews.' }, { status: 500 });
  }
}
```

## NEW: `src/app/api/reviews/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import Review from '@/models/Review';
import { getCustomerSession } from '@/lib/customer-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { invalidateProducts } from '@/lib/products';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// "Rahim Uddin" -> "Rahim U." (customer privacy)
function publicName(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// Public: visible reviews + summary for one product.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    if (!productId || !mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ message: 'A valid productId is required.' }, { status: 400 });
    }

    const page = Math.max(1, Math.min(50, Number.parseInt(searchParams.get('page') || '1', 10) || 1));
    const limit = 10;
    const productObjectId = new mongoose.Types.ObjectId(productId);

    await connectDB();
    const [reviews, summaryRows] = await Promise.all([
      Review.find({ product: productObjectId, status: 'visible' })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('rating comment customerName createdAt')
        .lean(),
      Review.aggregate([
        { $match: { product: productObjectId, status: 'visible' } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
    ]);

    return NextResponse.json({
      summary: {
        average: summaryRows[0] ? Math.round(summaryRows[0].avg * 10) / 10 : 0,
        count: summaryRows[0]?.count || 0,
      },
      page,
      reviews: reviews.map((review) => ({
        id: String(review._id),
        rating: review.rating,
        comment: review.comment,
        name: publicName(review.customerName),
        createdAt: review.createdAt,
      })),
    });
  } catch (error) {
    console.error('Load reviews failed:', error);
    return NextResponse.json({ message: 'Could not load reviews.' }, { status: 500 });
  }
}

// Customer: review one product from one of their own delivered orders.
export async function POST(request) {
  try {
    let limit;
    try {
      limit = await checkRateLimit(request, 'review');
    } catch (error) {
      console.error('Review rate limiter unavailable:', error.message);
      return NextResponse.json({ message: 'Reviews are temporarily unavailable.' }, { status: 503 });
    }
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: 'name' });
    if (!customer) {
      return NextResponse.json({ message: 'Please sign in to leave a review.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (
      !body ||
      typeof body.orderId !== 'string' || !mongoose.isValidObjectId(body.orderId) ||
      typeof body.productId !== 'string' || !mongoose.isValidObjectId(body.productId) ||
      !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 ||
      (body.comment !== undefined && typeof body.comment !== 'string')
    ) {
      return NextResponse.json({ message: 'Please choose a rating from 1 to 5.' }, { status: 400 });
    }

    const comment = (body.comment || '').trim();
    if (comment.length > 1000) {
      return NextResponse.json({ message: 'Review text cannot exceed 1000 characters.' }, { status: 400 });
    }

    await connectDB();

    // Eligibility is decided here, on the server: the order must belong to this customer,
    // be delivered/completed, and actually contain this product.
    const order = await Order.findOne({
      _id: body.orderId,
      customerId: customer._id,
      status: { $in: ['delivered', 'completed'] },
      'items.product': new mongoose.Types.ObjectId(body.productId),
    }).select('_id').lean();

    if (!order) {
      return NextResponse.json(
        { message: 'You can only review items from your own delivered orders.' },
        { status: 403 }
      );
    }

    try {
      await Review.create({
        product: body.productId,
        order: order._id,
        customer: customer._id,
        customerName: customer.name,
        rating: body.rating,
        comment,
      });
    } catch (error) {
      if (error?.code === 11000) {
        return NextResponse.json({ message: 'You have already reviewed this item.' }, { status: 409 });
      }
      throw error;
    }

    invalidateProducts();
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('Create review failed:', error);
    return NextResponse.json({ message: 'Could not save your review.' }, { status: 500 });
  }
}
```

## NEW: `src/components/OrderReviewForm.js`

```js
'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';

/**
 * Rate the items of ONE delivered order. The server re-checks that the order
 * belongs to the customer, is delivered, and contains the product.
 *
 * Props:
 *  - order:    order object from /api/customer/orders
 *  - reviews:  the customer's reviews from /api/customer/reviews
 *  - onSaved:  called after a review is saved (to reload reviews)
 */
export default function OrderReviewForm({ order, reviews = [], onSaved }) {
  const items = (order.items || []).filter((item) => item.product);
  const reviewed = new Map(reviews.filter((r) => r.orderId === order._id).map((r) => [r.productId, r]));

  if (items.length === 0) return null;

  return (
    <div className="mt-3 space-y-3 border-t border-black/10 pt-3 dark:border-white/10">
      <p className="text-sm font-semibold text-neutral-900 dark:text-white">Rate your food</p>
      {items.map((item) => (
        <ReviewRow key={`${order._id}-${item.product}`} orderId={order._id} item={item} existing={reviewed.get(item.product)} onSaved={onSaved} />
      ))}
    </div>
  );
}

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'} />
      ))}
    </span>
  );
}

function ReviewRow({ orderId, item, existing, onSaved }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (existing) {
    return (
      <div className="rounded-xl bg-neutral-100 p-3 text-sm dark:bg-white/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-neutral-900 dark:text-white">{item.name}</span>
          <Stars value={existing.rating} />
        </div>
        {existing.comment && <p className="mt-1 text-neutral-600 dark:text-neutral-300">{existing.comment}</p>}
        <p className="mt-1 text-xs text-neutral-500">{existing.status === 'hidden' ? 'Your review is hidden by the restaurant.' : 'Thanks for your review!'}</p>
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (rating < 1) return setError('Please choose a star rating.');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, productId: item.product, rating, comment }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not save your review.');
      onSaved?.();
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-black/10 p-3 text-sm dark:border-white/10">
      <p className="font-medium text-neutral-900 dark:text-white">{item.name}</p>
      <div role="radiogroup" aria-label={`Rating for ${item.name}`} className="mt-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} className="rounded p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
            <Star size={22} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300 hover:text-amber-300'} />
          </button>
        ))}
      </div>
      <label className="mt-2 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Comment <span className="font-normal text-neutral-400">(optional)</span>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-black/20 bg-transparent px-3 py-2 text-sm outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
      </label>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="mt-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy ? 'Saving…' : 'Submit review'}</button>
    </form>
  );
}
```

## NEW: `src/lib/customer-guard.js`

```js
import mongoose from 'mongoose';
import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { verifyCustomerToken } from '@/lib/customer-auth';

/**
 * Returns the signed-in, active customer (plain object) or null.
 * Server-side only. Also rejects sessions issued before the last password change/reset.
 *
 * @param {{ select?: string, withPasswordHash?: boolean }} options
 */
export async function getCustomerSession({ select = 'name email phone addresses', withPasswordHash = false } = {}) {
  const cookieStore = await cookies();
  const payload = await verifyCustomerToken(cookieStore.get('orderly_customer')?.value);
  if (!payload || !mongoose.isValidObjectId(payload.sub)) return null;

  await connectDB();

  const fields = `${select} +passwordChangedAt${withPasswordHash ? ' +passwordHash' : ''}`;
  const customer = await Customer.findOne({ _id: payload.sub, isActive: true }).select(fields).lean();
  if (!customer) return null;

  if (customer.passwordChangedAt && Number(payload.iat || 0) * 1000 < customer.passwordChangedAt.getTime()) {
    return null;
  }

  delete customer.passwordChangedAt;
  return customer;
}

export const CUSTOMER_COOKIE = 'orderly_customer';

export function customerCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}
```

## NEW: `src/lib/email.js`

```js
/**
 * Minimal transactional email sender using the Resend REST API (no extra dependency).
 * Set RESEND_API_KEY and EMAIL_FROM (an address on a domain verified in Resend).
 * If they are not set, sendEmail() returns { sent: false } instead of throwing.
 */
export function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendEmail({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) return { sent: false, reason: 'not_configured' };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Email provider responded with status ${response.status}.`);
  }
  return { sent: true };
}
```

## NEW: `src/lib/stock.js`

```js
/**
 * Atomic stock handling.
 *
 * reserveStock():  deducts stock for tracked products with ONE conditional update per item
 *                  (stock >= quantity), so two simultaneous orders can never oversell.
 *                  If any item fails, everything already deducted is put back.
 * releaseStock():  gives stock back for an order (cancel / reject). It "claims" the
 *                  reservation list first, so calling it twice never adds stock twice.
 */
import mongoose from 'mongoose';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { invalidateProducts } from '@/lib/products';

function safeInvalidate() {
  try { invalidateProducts(); } catch { /* not in a request context (e.g. a script) */ }
}

export async function restoreStock(reservations) {
  for (const item of reservations || []) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
  }
  if (reservations?.length) safeInvalidate();
}

/**
 * @param {{ product: any, quantity: number }[]} items
 * @returns {Promise<{ok: true, reservations: {product: any, quantity: number}[]} | {ok: false, productName: string, available: number}>}
 */
export async function reserveStock(items) {
  const reservations = [];

  for (const item of items) {
    if (!item.product) continue;

    const result = await Product.updateOne(
      { _id: item.product, trackStock: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }
    );

    if (result.modifiedCount === 1) {
      reservations.push({ product: item.product, quantity: item.quantity });
      continue;
    }

    // Nothing was deducted: either the product does not track stock (fine)
    // or there is not enough of it left.
    const product = await Product.findById(item.product).select('name trackStock stock').lean();
    if (product?.trackStock) {
      await restoreStock(reservations);
      return { ok: false, productName: product.name, available: Math.max(0, Number(product.stock) || 0) };
    }
  }

  if (reservations.length) safeInvalidate();
  return { ok: true, reservations };
}

export async function releaseStock(orderId) {
  if (!mongoose.isValidObjectId(orderId)) return;

  // Claim the reservation list so a repeated call finds nothing left to give back.
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, 'stockReservations.0': { $exists: true } },
    { $set: { stockReservations: [] } },
    { new: false }
  ).select('stockReservations').lean();

  if (claimed?.stockReservations?.length) {
    await restoreStock(claimed.stockReservations);
  }
}
```

## NEW: `src/models/Review.js`

```js
import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  // Snapshot so reviews still show a name if the account is edited later.
  customerName: { type: String, trim: true, maxlength: 100, default: '' },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: { validator: Number.isInteger, message: 'Rating must be a whole number from 1 to 5.' },
  },
  comment: { type: String, trim: true, maxlength: 1000, default: '' },
  status: { type: String, enum: ['visible', 'hidden'], default: 'visible', index: true },
  moderatedBy: { type: String, default: '' },
  moderatedAt: { type: Date },
}, { timestamps: true });

// One review per product per order.
ReviewSchema.index({ order: 1, product: 1 }, { unique: true });
ReviewSchema.index({ product: 1, status: 1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model('Review', ReviewSchema);
```

## REPLACE: `.env.example`

```bash
# MongoDB Atlas connection string
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/orderly?retryWrites=true&w=majority

# Demo admin credentials: change both before deploying
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=ChangeThisPassword123!

# Use a long random secret (at least 32 characters)
JWT_SECRET=replace-this-with-a-long-random-secret-at-least-32-characters

# WhatsApp number with country code, digits only. Bangladesh example format: 8801XXXXXXXXX
NEXT_PUBLIC_RESTAURANT_NAME=Orderly Kitchen
NEXT_PUBLIC_WHATSAPP_NUMBER=8801XXXXXXXXX
NEXT_PUBLIC_CURRENCY=৳

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

AI_BASE_URL=https://api.groq.com/openai/v1
AI_API_KEY= API_KEY
AI_MODEL= MODEL_ID

# Server-side delivery fee in the configured currency
DELIVERY_FEE=0

# Customer accounts use JWT_SECRET above; keep it private and at least 32 characters.

# Meta Messenger Platform (requires a configured Meta app and Facebook Page)
META_PAGE_ACCESS_TOKEN=
META_APP_SECRET=
META_VERIFY_TOKEN=replace-with-a-long-random-webhook-verification-token

# SSLCOMMERZ payment integration (server-only secrets; never use NEXT_PUBLIC_ prefix)
SSLCOMMERZ_STORE_ID=your_store_id
SSLCOMMERZ_STORE_PASSWORD=your_store_password
# true = sandbox/test gateway; set false only after receiving live merchant credentials
SSLCOMMERZ_IS_SANDBOX=true
# Public base URL used by gateway callbacks; local testing needs a public HTTPS tunnel
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Delivery Man accounts are created by an authenticated Admin through POST /api/admin/delivery-men.
# Do not put rider passwords in environment variables or source control.

# Transactional email (password reset). Uses Resend (https://resend.com): create an API key and verify your sending domain.
RESEND_API_KEY=
# Must be an address on a domain verified in Resend, e.g. Orderly Kitchen <orders@yourdomain.com>
EMAIL_FROM=
# Optional: email sent to SSLCOMMERZ for guest (not signed-in) online payments
PAYMENT_FALLBACK_EMAIL=
```

## REPLACE: `UPGRADE-STATUS.md`

```md
# Orderly upgrade status

Incremental upgrade of the supplied Orderly project (Next.js App Router, JavaScript/JSX, Tailwind, MongoDB/Mongoose). Nothing was rewritten from scratch.

## Done and reviewed in code (see PHASE7-NOTES.md for test status)

- Customer accounts: register, login, logout, order history, profile, saved addresses, change password, forgot/reset password (email via Resend).
- Sessions are invalidated after a password change/reset.
- Orders: server-side prices, unique order numbers, idempotent checkout (double click / retry returns the same order).
- Stock control: per-product tracking, atomic deduction (no overselling), stock restored on cancel/reject.
- Reviews & ratings: verified-purchase only, one per product per order, admin hide/show, rating shown on menu cards.
- Delivery Man panel with order-workflow checks, failed-delivery reason, COD amount/time recorded.
- SSLCOMMERZ: server-side validation, amount/currency/order checks, atomic idempotent "paid", failed/cancelled handling, retry with a fresh transaction reference.
- Admin: orders (filters, status workflow, rider assignment), products (incl. stock), delivery men, reviews.

## Not implemented yet

- Facebook Messenger integration (webhook, signature check, ordering bot). Needs a Meta app and Page credentials.
- Browser POS screen and receipt printing (only the admin manual-order API exists).
- Admin: customers, payments overview, reports, settings, category management.
- Refund workflow, order tracking page, customer cancellation rules, admin accounts stored in the database.
- Automated tests. Live database and SSLCOMMERZ sandbox runs have not been performed.

Do not describe the unfinished items as complete. Keep secrets in hosting environment variables, never in Git.
```

## REPLACE: `src/app/account/page.js`

```js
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
```

## EDIT: `src/app/admin/AdminShell.js`

```diff
@@ -12,8 +12,9 @@
   Menu,
   PlusCircle,
   ReceiptText,
   ShoppingBag,
+  Star,
   Utensils,
   X,
 } from 'lucide-react';
 
@@ -42,8 +43,14 @@
     href: '/admin/delivery',
     icon: Truck,
     match: (path) => path.startsWith('/admin/delivery'),
   },
+  {
+    label: 'Reviews',
+    href: '/admin/reviews',
+    icon: Star,
+    match: (path) => path.startsWith('/admin/reviews'),
+  },
 ];
 
 const quickLinks = [
   {
```

## EDIT: `src/app/admin/products/page.js`

```diff
@@ -32,8 +32,10 @@
   image: '',
   imagePublicId: '',
   isAvailable: true,
   featured: false,
+  trackStock: false,
+  stock: '',
 };
 
 const allowedTypes = [
   'image/jpeg',
@@ -292,8 +294,10 @@
         product.isAvailable !== undefined
           ? product.isAvailable
           : product.available !== false,
       featured: Boolean(product.featured),
+      trackStock: Boolean(product.trackStock),
+      stock: product.trackStock ? String(product.stock ?? 0) : '',
     });
 
     setSelectedFile(null);
     setPreview(product.image || '');
@@ -366,8 +370,13 @@
           image: form.image,
           imagePublicId: form.imagePublicId,
           isAvailable: form.isAvailable,
           featured: form.featured,
+          trackStock: form.trackStock,
+          // Stock is only sent while tracking is on (keeps the saved count otherwise).
+          ...(form.trackStock
+            ? { stock: Math.max(0, Math.floor(Number(form.stock) || 0)) }
+            : {}),
         }),
       });
 
       const data = await readResponse(res);
@@ -745,8 +754,39 @@
                 Featured
               </label>
             </div>
 
+            <div className="rounded-xl border border-stone-200 p-3">
+              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold">
+                <input
+                  type="checkbox"
+                  name="trackStock"
+                  checked={form.trackStock}
+                  onChange={update}
+                  className="h-4 w-4 accent-orange-600"
+                />
+                Track stock (sells out at 0)
+              </label>
+
+              {form.trackStock && (
+                <label className="mt-2 block text-sm font-semibold text-stone-700" htmlFor="stock">
+                  Quantity in stock
+                  <input
+                    id="stock"
+                    name="stock"
+                    type="number"
+                    inputMode="numeric"
+                    min="0"
+                    max="100000"
+                    step="1"
+                    value={form.stock}
+                    onChange={update}
+                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400"
+                  />
+                </label>
+              )}
+            </div>
+
             <button
               type="submit"
               disabled={busy || uploading || !form.image || demoMode}
               className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-600/15 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
@@ -866,8 +906,20 @@
                       <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-stone-500">
                         {product.description || 'No description added.'}
                       </p>
 
+                      {product.trackStock && (
+                        <p
+                          className={`mt-1 text-xs font-bold ${
+                            Number(product.stock) > 0 ? 'text-emerald-700' : 'text-red-600'
+                          }`}
+                        >
+                          {Number(product.stock) > 0
+                            ? `In stock: ${product.stock}`
+                            : 'Out of stock'}
+                        </p>
+                      )}
+
                       <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                         <div className="mt-4">
                           <p className="text-xl font-black text-orange-700">
                             ৳{getFinalPrice(product).toLocaleString('en-BD')}
```

## REPLACE: `src/app/api/admin/orders/[id]/assign/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import DeliveryMan from '@/models/DeliveryMan';
import Order from '@/models/Order';

export const runtime = 'nodejs';
export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!mongoose.isValidObjectId(id) || !body || (body.deliveryManId !== null && (typeof body.deliveryManId !== 'string' || !mongoose.isValidObjectId(body.deliveryManId)))) {
      return NextResponse.json({ message: 'Invalid order or delivery person.' }, { status: 400 });
    }
    await connectDB();
    const order = await Order.findById(id);
    if (!order) return NextResponse.json({ message: 'Order not found.' }, { status: 404 });
    if (body.deliveryManId === null) {
      order.deliveryManId = null;
      order.deliveryStatus = 'unassigned';
      order.deliveryTimestamps.assignedAt = undefined;
    } else {
      const rider = await DeliveryMan.findOne({ _id: body.deliveryManId, isActive: true }).select('_id').lean();
      if (!rider) return NextResponse.json({ message: 'Active delivery person not found.' }, { status: 404 });
      if (order.orderType !== 'delivery') return NextResponse.json({ message: 'Only delivery orders can be assigned to a rider.' }, { status: 409 });
      if (['cancelled', 'rejected', 'delivered', 'completed'].includes(order.status)) return NextResponse.json({ message: 'This order can no longer be assigned.' }, { status: 409 });
      order.deliveryManId = rider._id;
      order.deliveryStatus = 'assigned';
      order.deliveryFailureReason = '';
      order.deliveryTimestamps.assignedAt = new Date();
    }
    order.statusHistory.push({ status: `delivery_${order.deliveryStatus}`, changedAt: new Date(), changedBy: String(admin.email || 'admin') });
    await order.save();
    return NextResponse.json({ success: true, order: { id: String(order._id), deliveryManId: order.deliveryManId ? String(order.deliveryManId) : null, deliveryStatus: order.deliveryStatus } });
  } catch (error) {
    return NextResponse.json({ message: error.message === 'UNAUTHORIZED' ? 'Admin authentication required.' : 'Could not assign delivery person.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}
```

## REPLACE: `src/app/api/admin/orders/[id]/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';
import { releaseStock } from '@/lib/stock';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const allowedStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'];
const allowedTransitions = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: ['completed'],
  completed: [], cancelled: [], rejected: [],
};

export async function PATCH(request, { params }) {
  try {
    await requireAdmin();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: 'Invalid order ID.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const status = body.status;

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { message: 'Invalid order status.' },
        { status: 400 }
      );
    }

    await connectDB();

    const order = await Order.findById(id);
    if (!order) {
      return NextResponse.json({ message: 'Order not found.' }, { status: 404 });
    }
    if (order.status !== status && !allowedTransitions[order.status]?.includes(status)) {
      return NextResponse.json({ message: `Cannot change order from ${order.status} to ${status}.` }, { status: 409 });
    }
    if (order.status !== status) {
      order.status = status;
      order.statusHistory.push({ status, changedAt: new Date(), changedBy: 'admin' });
      if (status === 'delivered' || status === 'completed') order.deliveryTimestamps.deliveredAt = new Date();
      await order.save();

      // A cancelled or rejected order gives its stock back (safe to call twice).
      if (status === 'cancelled' || status === 'rejected') {
        await releaseStock(order._id);
      }
    }


    return NextResponse.json({
      success: true,
      message: 'Order status updated successfully.',
      order: {
        _id: String(order._id),
        status: order.status,
        orderNumber: order.orderNumber,
      },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';

    console.error('Update order status error:', error);

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Could not update order status.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
```

## REPLACE: `src/app/api/admin/orders/manual/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { getFinalPrice } from '@/lib/pricing';
import { reserveStock, restoreStock } from '@/lib/stock';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    if (!body || !body.customer || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ message: 'Customer details and order items are required.' }, { status: 400 });
    }
    const source = ['facebook', 'pos', 'phone', 'whatsapp'].includes(body.source) ? body.source : null;
    const orderType = ['delivery', 'takeaway', 'dine-in'].includes(body.orderType) ? body.orderType : 'delivery';
    const paymentMethod = ['cod', 'cash', 'sslcommerz', 'mobile_banking', 'other'].includes(body.paymentMethod) ? body.paymentMethod : 'cod';
    const name = String(body.customer.name || '').trim();
    const phone = String(body.customer.phone || '').trim();
    const address = String(body.customer.address || (orderType !== 'delivery' ? 'N/A' : '')).trim();
    if (!source || name.length < 2 || name.length > 100 || phone.length < 7 || phone.length > 30 || (orderType === 'delivery' && address.length < 5)) {
      return NextResponse.json({ message: 'Invalid source or customer details.' }, { status: 400 });
    }
    const quantities = new Map();
    for (const item of body.items) {
      const id = item?.productId || item?._id || item?.product;
      const quantity = item?.quantity;
      if (typeof id !== 'string' || !mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return NextResponse.json({ message: 'Invalid product or quantity.' }, { status: 400 });
      }
      quantities.set(id, (quantities.get(id) || 0) + quantity);
      if (quantities.get(id) > 99) return NextResponse.json({ message: 'Maximum quantity per product is 99.' }, { status: 400 });
    }
    await connectDB();
    const products = await Product.find({ _id: { $in: [...quantities.keys()] }, isAvailable: true }).lean();
    if (products.length !== quantities.size) return NextResponse.json({ message: 'One or more products are unavailable.' }, { status: 400 });
    const items = products.map((product) => ({ product: product._id, name: product.name, price: getFinalPrice(product), quantity: quantities.get(String(product._id)) }));
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const feeInput = Number(process.env.DELIVERY_FEE || 0);
    const deliveryFee = orderType === 'delivery' && Number.isFinite(feeInput) && feeInput >= 0 ? feeInput : 0;
    // Deduct stock atomically; an item that is sold out stops the order.
    const stock = await reserveStock(items);
    if (!stock.ok) {
      return NextResponse.json(
        { message: stock.available > 0 ? `Only ${stock.available} of "${stock.productName}" left.` : `"${stock.productName}" is out of stock.` },
        { status: 409 }
      );
    }
    let order;
    try {
      order = await Order.create({
        customer: { name, phone, address, notes: String(body.customer.notes || '').slice(0, 1000) },
        items, subtotal, deliveryFee, total: subtotal + deliveryFee, source, orderType,
        paymentMethod, paymentStatus: 'pending', status: 'pending',
        stockReservations: stock.reservations,
        statusHistory: [{ status: 'pending', changedAt: new Date(), changedBy: String(admin.email || 'admin') }],
      });
    } catch (createError) {
      await restoreStock(stock.reservations);
      throw createError;
    }
    return NextResponse.json({ success: true, orderId: order._id, orderNumber: order.orderNumber, total: order.total }, { status: 201 });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    console.error('Manual order creation failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not create manual order.' }, { status: unauthorized ? 401 : 500 });
  }
}
```

## REPLACE: `src/app/api/customer/me/route.js`

```js
import { NextResponse } from 'next/server';
import { getCustomerSession } from '@/lib/customer-guard';

export async function GET() {
  try {
    const customer = await getCustomerSession({ select: 'name email phone addresses createdAt' });
    if (!customer) return NextResponse.json({ customer: null }, { status: 401 });
    return NextResponse.json({ customer: { ...customer, id: String(customer._id), _id: undefined } });
  } catch (error) {
    console.error('Customer session lookup failed:', error);
    return NextResponse.json({ message: 'Unable to verify customer session.' }, { status: 500 });
  }
}
```

## REPLACE: `src/app/api/customer/orders/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import { getCustomerSession } from '@/lib/customer-guard';

export async function GET() {
  try {
    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in to view your orders.' }, { status: 401 });
    await connectDB();
    const orders = await Order.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(50).select('orderNumber customer items subtotal deliveryFee total source orderType status paymentMethod paymentStatus deliveryStatus createdAt updatedAt').lean();
    return NextResponse.json({ orders: orders.map((order) => ({ ...order, _id: String(order._id), items: order.items.map((item) => ({ ...item, _id: item._id ? String(item._id) : undefined, product: item.product ? String(item.product) : undefined })) })) });
  } catch (error) {
    console.error('Customer order history failed:', error);
    return NextResponse.json({ message: 'Could not load your order history.' }, { status: 500 });
  }
}
```

## EDIT: `src/app/api/delivery/orders/route.js`

```diff
@@ -54,9 +54,9 @@
         ],
       },
     })
       .select(
-        'orderNumber customer items total paymentMethod paymentStatus status deliveryStatus deliveryTimestamps createdAt updatedAt'
+        'orderNumber customer items total orderType paymentMethod paymentStatus status deliveryStatus deliveryTimestamps deliveryFailureReason codCollectedAmount codCollectedAt createdAt updatedAt'
       )
       .sort({ updatedAt: -1 })
       .limit(100)
       .lean();
@@ -148,13 +148,59 @@
         { status: 409 }
       );
     }
 
+    // The order's own workflow always wins: a rider cannot touch a finished or cancelled order.
+    if (['cancelled', 'rejected', 'delivered', 'completed'].includes(order.status)) {
+      return NextResponse.json(
+        { message: `This order is ${order.status} and can no longer be updated.` },
+        { status: 409 }
+      );
+    }
+
+    // The kitchen must mark the food Ready before a rider can pick it up.
+    if (
+      body.deliveryStatus === 'picked_up' &&
+      !['ready', 'out_for_delivery'].includes(order.status)
+    ) {
+      return NextResponse.json(
+        { message: 'The kitchen has not marked this order Ready yet.' },
+        { status: 409 }
+      );
+    }
+
+    if (
+      body.deliveryStatus === 'delivered' &&
+      !['ready', 'out_for_delivery'].includes(order.status)
+    ) {
+      return NextResponse.json(
+        { message: 'This order is not out for delivery.' },
+        { status: 409 }
+      );
+    }
+
+    // A failed delivery needs a short reason so the restaurant knows what happened.
+    let failureReason = '';
+
+    if (body.deliveryStatus === 'failed') {
+      failureReason =
+        typeof body.failureReason === 'string' ? body.failureReason.trim() : '';
+
+      if (failureReason.length < 3 || failureReason.length > 300) {
+        return NextResponse.json(
+          { message: 'Please enter a reason (3-300 characters) for the failed delivery.' },
+          { status: 400 }
+        );
+      }
+    }
+
+    const isUnpaidCod =
+      order.paymentMethod === 'cod' && order.paymentStatus !== 'paid';
+
     // COD orders cannot be marked delivered unless collection is confirmed.
     if (
       body.deliveryStatus === 'delivered' &&
-      order.paymentMethod === 'cod' &&
-      order.paymentStatus !== 'paid' &&
+      isUnpaidCod &&
       body.codCollected !== true
     ) {
       return NextResponse.json(
         {
@@ -165,51 +211,84 @@
       );
     }
 
     const now = new Date();
-
-    order.deliveryStatus = body.deliveryStatus;
+    const actor = `delivery:${rider.sub}`;
+    const set = { deliveryStatus: body.deliveryStatus };
+    const history = [];
 
     if (body.deliveryStatus === 'picked_up') {
-      order.deliveryTimestamps.pickedUpAt = now;
+      set['deliveryTimestamps.pickedUpAt'] = now;
+
+      if (order.status === 'ready') {
+        set.status = 'out_for_delivery';
+        history.push({ status: 'out_for_delivery', changedAt: now, changedBy: actor });
+      }
     }
 
     if (body.deliveryStatus === 'on_the_way') {
-      order.deliveryTimestamps.onTheWayAt = now;
+      set['deliveryTimestamps.onTheWayAt'] = now;
     }
 
     if (body.deliveryStatus === 'delivered') {
-      order.deliveryTimestamps.deliveredAt = now;
-      order.status = 'delivered';
-
-      order.statusHistory.push({
-        status: 'delivered',
-        changedAt: now,
-        changedBy: `delivery:${rider.sub}`,
-      });
-
-      if (order.paymentMethod === 'cod') {
-        order.paymentStatus = 'paid';
+      set['deliveryTimestamps.deliveredAt'] = now;
+      set.status = 'delivered';
+      history.push({ status: 'delivered', changedAt: now, changedBy: actor });
+
+      if (isUnpaidCod) {
+        set.paymentStatus = 'paid';
+        set.paidAt = now;
+        set.codCollectedAmount = order.total;
+        set.codCollectedAt = now;
+        history.push({
+          status: 'payment_paid',
+          changedAt: now,
+          changedBy: actor,
+          note: 'Cash on delivery collected',
+        });
       }
     }
 
     if (body.deliveryStatus === 'failed') {
-      order.statusHistory.push({
+      set['deliveryTimestamps.failedAt'] = now;
+      set.deliveryFailureReason = failureReason;
+      history.push({
         status: 'delivery_failed',
         changedAt: now,
-        changedBy: `delivery:${rider.sub}`,
+        changedBy: actor,
+        note: failureReason,
       });
     }
 
-    await order.save();
+    // Conditional write: only applies if nobody changed the order since we read it.
+    const updated = await Order.findOneAndUpdate(
+      {
+        _id: order._id,
+        deliveryManId: activeRider._id,
+        deliveryStatus: order.deliveryStatus,
+        status: order.status,
+      },
+      {
+        $set: set,
+        ...(history.length ? { $push: { statusHistory: { $each: history } } } : {}),
+      },
+      { new: true }
+    );
+
+    if (!updated) {
+      return NextResponse.json(
+        { message: 'This order was just changed by someone else. Refresh and try again.' },
+        { status: 409 }
+      );
+    }
 
     return NextResponse.json({
       success: true,
       order: {
-        id: String(order._id),
-        deliveryStatus: order.deliveryStatus,
-        status: order.status,
-        paymentStatus: order.paymentStatus,
+        id: String(updated._id),
+        deliveryStatus: updated.deliveryStatus,
+        status: updated.status,
+        paymentStatus: updated.paymentStatus,
       },
     });
   } catch (error) {
     if (error?.message === 'UNAUTHORIZED') {
```

## EDIT: `src/app/api/orders/route.js`

```diff
@@ -4,11 +4,25 @@
 import Product from '@/models/Product';
 import Order from '@/models/Order';
 import { checkRateLimit } from '@/lib/rate-limit';
 import { getFinalPrice } from '@/lib/pricing';
-import { cookies } from 'next/headers';
-import Customer from '@/models/Customer';
-import { verifyCustomerToken } from '@/lib/customer-auth';
+import { getCustomerSession } from '@/lib/customer-guard';
+import { reserveStock, restoreStock } from '@/lib/stock';
+
+function orderResponse(order, status) {
+  return NextResponse.json(
+    {
+      success: true,
+      orderId: order._id,
+      orderNumber: order.orderNumber,
+      message: 'Order saved successfully.',
+      subtotal: order.subtotal,
+      deliveryFee: order.deliveryFee,
+      total: order.total,
+    },
+    { status }
+  );
+}
 
 export async function POST(request) {
   try {
     // Shared Redis rate limit: 5 requests per IP / 10 minutes.
@@ -67,8 +81,22 @@
       );
     }
 
     const { customer, items } = body;
+
+    // Idempotency: the checkout sends a unique key per order attempt. If the same key
+    // arrives again (double click, retry after a lost response) we return the first order.
+    const rawKey = request.headers.get('idempotency-key') || body.idempotencyKey;
+    let idempotencyKey;
+    if (rawKey !== undefined && rawKey !== null && rawKey !== '') {
+      if (typeof rawKey !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(rawKey)) {
+        return NextResponse.json(
+          { message: 'Invalid idempotency key.' },
+          { status: 400 }
+        );
+      }
+      idempotencyKey = rawKey;
+    }
     // Public checkout accepts only website-originated delivery orders.
     // Order source, payment status, and prices are set by the server.
     const orderType = ['delivery', 'takeaway', 'dine-in'].includes(body.orderType) ? body.orderType : 'delivery';
     const paymentMethod = body.paymentMethod === 'sslcommerz' ? 'sslcommerz' : 'cod';
@@ -183,8 +211,15 @@
     }
 
     await connectDB();
 
+    if (idempotencyKey) {
+      const existing = await Order.findOne({ idempotencyKey })
+        .select('orderNumber subtotal deliveryFee total')
+        .lean();
+      if (existing) return orderResponse(existing, 200);
+    }
+
     const productIds = [...quantities.keys()].map(
       (id) => new mongoose.Types.ObjectId(id)
     );
 
@@ -257,48 +292,69 @@
         { status: 400 }
       );
     }
 
+    // Take stock first (atomic, never oversells). If anything fails below it is put back.
+    const stock = await reserveStock(orderItems);
+
+    if (!stock.ok) {
+      const left = stock.available;
+      return NextResponse.json(
+        {
+          message:
+            left > 0
+              ? `Sorry, only ${left} of "${stock.productName}" left. Please reduce the quantity.`
+              : `Sorry, "${stock.productName}" is out of stock.`,
+        },
+        { status: 409 }
+      );
+    }
+
     // Associate the order with the signed-in customer when a valid session exists.
     // Guest checkout remains available.
-    const cookieStore = await cookies();
-    const customerSession = await verifyCustomerToken(cookieStore.get('orderly_customer')?.value);
-    const account = customerSession ? await Customer.findOne({ _id: customerSession.sub, isActive: true }).select('_id').lean() : null;
-
-    const order = await Order.create({
-      customerId: account?._id || null,
-      customer: {
-        name,
-        phone,
-        address,
-        notes:
-          typeof customer.notes === 'string'
-            ? customer.notes.trim()
-            : '',
-      },
-      items: orderItems,
-      subtotal,
-      deliveryFee,
-      total,
-      orderType,
-      paymentMethod,
-      paymentStatus: 'pending',
-      source: 'website',
-      status: 'pending',
-    });
+    const account = await getCustomerSession({ select: '_id' });
 
-    return NextResponse.json(
-      {
-        success: true,
-        orderId: order._id,
-        orderNumber: order.orderNumber,
-        message: 'Order saved successfully.',
-        subtotal: order.subtotal,
-        deliveryFee: order.deliveryFee,
-        total: order.total,
-      },
-      { status: 201 }
-    );
+    let order;
+
+    try {
+      order = await Order.create({
+        customerId: account?._id || null,
+        customer: {
+          name,
+          phone,
+          address,
+          notes:
+            typeof customer.notes === 'string'
+              ? customer.notes.trim()
+              : '',
+        },
+        items: orderItems,
+        subtotal,
+        deliveryFee,
+        total,
+        orderType,
+        paymentMethod,
+        paymentStatus: 'pending',
+        source: 'website',
+        status: 'pending',
+        stockReservations: stock.reservations,
+        ...(idempotencyKey ? { idempotencyKey } : {}),
+      });
+    } catch (createError) {
+      await restoreStock(stock.reservations);
+
+      // A parallel request with the same key won the race: return its order.
+      if (createError?.code === 11000 && idempotencyKey) {
+        const existing = await Order.findOne({ idempotencyKey })
+          .select('orderNumber subtotal deliveryFee total')
+          .lean();
+        if (existing) return orderResponse(existing, 200);
+      }
+
+      throw createError;
+    }
+
+    return orderResponse(order, 201);
   } catch (error) {
     console.error('Create order error:', error);
 
     return NextResponse.json(
```

## REPLACE: `src/app/api/payments/sslcommerz/callback/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { applyValidatedPayment, markPaymentFailed, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

function siteBase(request) {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || new URL(request.url).origin;
}

// 303 turns the gateway's POST into a GET on our result page (a plain 307 would re-POST to a page).
function redirectTo(request, path) {
  return NextResponse.redirect(new URL(path, siteBase(request)), 303);
}

/**
 * One handler for both the gateway's POST and a browser GET.
 * A redirect alone is never proof of payment: success is always re-verified
 * with SSLCOMMERZ's validation API before any order is marked paid.
 */
async function handle(request, { result, status, tranId, valId }) {
  const outcome = String(result || '').toLowerCase();
  const gatewayStatus = String(status || '').toUpperCase();

  const looksSuccessful = outcome === 'success' || ['VALID', 'VALIDATED'].includes(gatewayStatus);

  if (looksSuccessful && valId) {
    try {
      const validation = await validateSslCommerzPayment(String(valId));
      if (!tranId || String(validation.tran_id || '') !== String(tranId)) {
        throw new Error('Transaction ID mismatch.');
      }
      await connectDB();
      await applyValidatedPayment(validation);
      return redirectTo(request, '/payment/sslcommerz/success');
    } catch (error) {
      console.error('SSLCOMMERZ callback validation failed:', error.message);
      return redirectTo(request, '/payment/sslcommerz/failed');
    }
  }

  const cancelled = outcome === 'cancelled' || ['CANCELLED', 'CANCEL'].includes(gatewayStatus);

  try {
    if (tranId) {
      await connectDB();
      await markPaymentFailed(tranId, cancelled ? 'cancelled' : 'failed');
    }
  } catch (error) {
    console.error('Could not record failed payment:', error.message);
  }

  return redirectTo(request, cancelled ? '/payment/sslcommerz/cancelled' : '/payment/sslcommerz/failed');
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  return handle(request, {
    result: searchParams.get('result'),
    status: searchParams.get('status'),
    tranId: searchParams.get('tran_id'),
    valId: searchParams.get('val_id'),
  });
}

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  let form = null;
  try {
    form = await request.formData();
  } catch {
    form = null;
  }

  const field = (name) => {
    const value = form?.get(name);
    return typeof value === 'string' ? value : null;
  };

  return handle(request, {
    result: searchParams.get('result'),
    status: field('status'),
    tranId: field('tran_id'),
    valId: field('val_id'),
  });
}
```

## REPLACE: `src/app/api/payments/sslcommerz/initiate/route.js`

```js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import Customer from '@/models/Customer';
import { getSslCommerzConfig } from '@/lib/sslcommerz';
import { checkRateLimit } from '@/lib/rate-limit';
import { getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

const PAYMENT_WINDOW_MS = 2 * 60 * 60 * 1000; // an unpaid order can start a payment for 2 hours

export async function POST(request) {
  try {
    let limit;
    try {
      limit = await checkRateLimit(request, 'payment-init');
    } catch (error) {
      console.error('Payment rate limiter unavailable:', error.message);
      return NextResponse.json({ message: 'Online payment is temporarily unavailable.' }, { status: 503 });
    }
    if (!limit.success) {
      return NextResponse.json(
        { message: 'Too many payment attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const body = await request.json().catch(() => null);
    const orderId = body?.orderId;
    if (typeof orderId !== 'string' || !mongoose.isValidObjectId(orderId)) {
      return NextResponse.json({ message: 'A valid orderId is required.' }, { status: 400 });
    }

    const config = getSslCommerzConfig();
    await connectDB();
    const order = await Order.findById(orderId);
    if (!order) return NextResponse.json({ message: 'Order not found.' }, { status: 404 });

    if (order.paymentMethod !== 'sslcommerz') {
      return NextResponse.json({ message: 'This order was not created for online payment.' }, { status: 400 });
    }
    if (order.paymentStatus === 'paid' || ['cancelled', 'rejected'].includes(order.status)) {
      return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
    }
    if (!['pending', 'failed'].includes(order.paymentStatus)) {
      return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
    }
    if (Date.now() - new Date(order.createdAt).getTime() > PAYMENT_WINDOW_MS) {
      return NextResponse.json(
        { message: 'This order is too old to pay online. Please place a new order.' },
        { status: 409 }
      );
    }

    // An order that belongs to an account can only be paid from that account's session.
    let accountEmail = '';
    if (order.customerId) {
      const session = await getCustomerSession({ select: '_id' });
      if (!session || String(session._id) !== String(order.customerId)) {
        return NextResponse.json({ message: 'Please sign in to pay for this order.' }, { status: 403 });
      }
      const account = await Customer.findById(order.customerId).select('email').lean();
      accountEmail = account?.email || '';
    }

    // First attempt keeps the transaction reference; a retry after a failure gets a fresh one.
    const needsNewReference = !order.transactionId || order.paymentStatus === 'failed';
    let transactionId = order.transactionId;

    if (needsNewReference) {
      transactionId = `ORD${String(order._id)}${Date.now().toString(36)}`.slice(0, 45);
      const now = new Date();
      const updated = await Order.updateOne(
        { _id: order._id, paymentStatus: { $in: ['pending', 'failed'] } },
        {
          $set: { transactionId, paymentStatus: 'pending' },
          ...(order.transactionId ? { $addToSet: { paymentAttempts: order.transactionId } } : {}),
          $push: { statusHistory: { status: 'payment_initiated', changedAt: now, changedBy: 'customer' } },
        }
      );
      if (updated.modifiedCount !== 1) {
        return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
      }
    }

    const payload = new URLSearchParams({
      store_id: config.storeId,
      store_passwd: config.storePassword,
      total_amount: Number(order.total).toFixed(2),
      currency: 'BDT',
      tran_id: transactionId,
      success_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=success`,
      fail_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=failed`,
      cancel_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=cancelled`,
      ipn_url: `${config.siteUrl}/api/payments/sslcommerz/ipn`,
      shipping_method: order.orderType === 'delivery' ? 'Courier' : 'NO',
      product_name: order.items.map((item) => item.name).join(', ').slice(0, 250) || 'Restaurant order',
      product_category: 'Food',
      product_profile: 'general',
      cus_name: order.customer.name,
      cus_email: accountEmail || process.env.PAYMENT_FALLBACK_EMAIL?.trim() || 'noreply@orderly.local',
      cus_add1: order.customer.address,
      cus_city: 'Chattogram',
      cus_postcode: '4000',
      cus_country: 'Bangladesh',
      cus_phone: order.customer.phone,
      value_a: String(order._id),
    });

    const response = await fetch(config.gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload,
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 'SUCCESS' || typeof result?.GatewayPageURL !== 'string' || !result.GatewayPageURL.startsWith('https://')) {
      console.error('SSLCOMMERZ session initiation failed:', result?.failedreason || response.status);
      return NextResponse.json({ message: 'Could not start online payment. Please try again or choose Cash on Delivery.' }, { status: 502 });
    }

    return NextResponse.json({ success: true, gatewayPageURL: result.GatewayPageURL });
  } catch (error) {
    console.error('SSLCOMMERZ initiation error:', error.message);
    return NextResponse.json({ message: 'Online payment is not configured or is temporarily unavailable.' }, { status: 503 });
  }
}
```

## REPLACE: `src/app/api/payments/sslcommerz/ipn/route.js`

```js
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { applyValidatedPayment, markPaymentFailed, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

// Server-to-server notification. Safe to receive many times: applyValidatedPayment() is idempotent.
export async function POST(request) {
  try {
    const form = await request.formData();
    const status = String(form.get('status') || '').toUpperCase();
    const valId = form.get('val_id');
    const tranId = String(form.get('tran_id') || '');

    if (['FAILED', 'CANCELLED', 'CANCEL'].includes(status)) {
      await connectDB();
      await markPaymentFailed(tranId, status === 'FAILED' ? 'failed' : 'cancelled');
      return NextResponse.json({ received: true, processed: false });
    }

    if (status !== 'VALID' && status !== 'VALIDATED') {
      return NextResponse.json({ received: true, ignored: true });
    }
    if (typeof valId !== 'string' || !valId) {
      return NextResponse.json({ message: 'Missing validation ID.' }, { status: 400 });
    }

    const validation = await validateSslCommerzPayment(valId);
    if (String(validation.tran_id || '') !== tranId) {
      return NextResponse.json({ message: 'Transaction ID mismatch.' }, { status: 400 });
    }
    await connectDB();
    await applyValidatedPayment(validation);
    return NextResponse.json({ received: true, processed: true });
  } catch (error) {
    console.error('SSLCOMMERZ IPN processing failed:', error.message);
    return NextResponse.json({ message: 'Could not validate payment notification.' }, { status: 400 });
  }
}
```

## EDIT: `src/app/api/products/[id]/route.js`

```diff
@@ -70,8 +70,10 @@
       'imagePublicId',
       'isAvailable',
       'available',
       'featured',
+      'trackStock',
+      'stock',
     ];
 
     const updates = {};
 
@@ -185,8 +187,28 @@
         );
       }
     }
 
+    if (updates.trackStock !== undefined && typeof updates.trackStock !== 'boolean') {
+      return NextResponse.json(
+        { message: 'trackStock must be true or false.' },
+        { status: 400 }
+      );
+    }
+
+    if (updates.stock !== undefined) {
+      const stock = Number(updates.stock);
+
+      if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
+        return NextResponse.json(
+          { message: 'Stock must be a whole number from 0 to 100000.' },
+          { status: 400 }
+        );
+      }
+
+      updates.stock = stock;
+    }
+
     const product = await Product.findByIdAndUpdate(
       id,
       { $set: updates },
       {
```

## REPLACE: `src/app/api/products/route.js`

```js
/**
 * - GET reads from the cached loader (no DB hit on every request)
 * - POST saves discountPercent + imagePublicId and refreshes the cache
 */
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { requireAdmin } from '@/lib/admin-guard';
import { getProducts, invalidateProducts } from '@/lib/products';
import { normalizeDiscount } from '@/lib/pricing';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const data = await getProducts();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Load products error:', error);
    return NextResponse.json(
      { message: 'Could not load products from database.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    await connectDB();

    const body = await request.json();
    const name = String(body.name || '').trim();
    const category = String(body.category || '').trim();
    const image = String(body.image || '').trim();
    const imagePublicId = String(body.imagePublicId || '').trim();
    const price = Number(body.price);
    const description = String(body.description || '').trim();
    const discountPercent = normalizeDiscount(body.discountPercent);
    const trackStock = body.trackStock === true;
    const stock = Number(body.stock ?? 0);

    if (trackStock && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) {
      return NextResponse.json(
        { message: 'Stock must be a whole number from 0 to 100000.' },
        { status: 400 }
      );
    }

    if (!name || !category || !image || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { message: 'Name, category, image URL and a valid price are required.' },
        { status: 400 }
      );
    }

    const slug = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`;

    const product = await Product.create({
      name,
      slug,
      category,
      image,
      imagePublicId,
      price,
      discountPercent,
      description,
      isAvailable: body.isAvailable !== false,
      featured: Boolean(body.featured),
      trackStock,
      stock: trackStock ? stock : 0,
    });

    invalidateProducts();

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json(
      {
        message: unauthorized
          ? 'Please log in as admin.'
          : error.message || 'Could not create product.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
```

## EDIT: `src/app/checkout/page.js`

```diff
@@ -18,8 +18,10 @@
 export default function CheckoutPage() {
   const { cart, total, clearCart } = useStore();
   const { t, formatNumber } = useLanguage();
   const pageRef = useRef(null);
+  // One key per order attempt: a double click or retry returns the SAME order instead of a duplicate.
+  const idempotencyRef = useRef(null);
 
   const [form, setForm] = useState({
     name: '',
     phone: '',
@@ -133,13 +135,32 @@
     setOrderSent(false);
     setSavedOrderId('');
 
     try {
+      // The key changes whenever the cart or details change, so an edited cart is never mistaken for the old order.
+      const attemptSignature = JSON.stringify([
+        cart.map((item) => [item._id, Number(item.quantity)]),
+        paymentMethod,
+        name,
+        customerPhone,
+        address,
+        notes,
+      ]);
+
+      if (!idempotencyRef.current || idempotencyRef.current.signature !== attemptSignature) {
+        const random =
+          typeof crypto !== 'undefined' && crypto.randomUUID
+            ? crypto.randomUUID()
+            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
+        idempotencyRef.current = { signature: attemptSignature, key: random };
+      }
+
       // Save order in MongoDB before opening WhatsApp.
       const response = await fetch('/api/orders', {
         method: 'POST',
         headers: {
           'Content-Type': 'application/json',
+          'Idempotency-Key': idempotencyRef.current.key,
         },
         body: JSON.stringify({
           customer: {
             name,
@@ -213,8 +234,9 @@
       const whatsappUrl =
         `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
 
       setSavedOrderId(String(result.orderId));
+      idempotencyRef.current = null; // the next order gets a new key
 
       // Navigate the tab opened by the submit gesture.
       whatsappWindow.opener = null;
       whatsappWindow.location.href = whatsappUrl;
```

## REPLACE: `src/app/delivery/page.js`

```js
'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bike, LogIn, LogOut, MapPin, Phone, RefreshCw, PackageCheck } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const nextAction = { assigned: ['picked_up', 'Picked up'], picked_up: ['on_the_way', 'On the way'], on_the_way: ['delivered', 'Mark delivered'] };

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
                  <p className="mt-1 flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300"><MapPin size={14} className="mt-0.5 shrink-0 text-neutral-500" />{order.customer?.address}</p>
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
```

## REPLACE: `src/components/ProductCard.js`

```js
'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { useStore } from '@/components/StoreProvider';
import { useLanguage } from '@/components/provider/languageproviders';
import { getFinalPrice, hasDiscount, normalizeDiscount } from '@/lib/pricing';
import { optimizeImage, imageSrcSet } from '@/lib/image';

gsap.registerPlugin(useGSAP);

export default function ProductCard({ product, priority = false }) {
  const { addToCart } = useStore();
  const { t, formatNumber } = useLanguage();

  const cardRef = useRef(null);
  const imageRef = useRef(null);
  const buttonRef = useRef(null);

  // Unavailable = switched off by the admin OR sold out (stock tracking).
  const unavailable = product.isAvailable === false || product.inStock === false;
  const finalPrice = formatNumber(getFinalPrice(product));
  const originalPrice = formatNumber(product.price);
  const discounted = hasDiscount(product);
  const discount = normalizeDiscount(product.discountPercent);

  useGSAP(
    () => {
      const card = cardRef.current;
      const image = imageRef.current;
      const button = buttonRef.current;

      if (!card || !image) return;

      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (reduceMotion) return;

      const desktop = window.matchMedia(
        '(hover: hover) and (pointer: fine)'
      ).matches;

      if (!desktop) return;

      const enter = () => {
        gsap.to(card, {
          y: -5,
          duration: 0.25,
          ease: 'power2.out',
          overwrite: 'auto',
        });

        gsap.to(image, {
          scale: 1.055,
          duration: 0.45,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      };

      const leave = () => {
        gsap.to(card, {
          y: 0,
          duration: 0.3,
          ease: 'power2.out',
          overwrite: 'auto',
        });

        gsap.to(image, {
          scale: 1,
          duration: 0.4,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      };

      const buttonEnter = () => {
        if (!button || unavailable) return;

        gsap.to(button, {
          scale: 1.015,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      };

      const buttonLeave = () => {
        if (!button) return;

        gsap.to(button, {
          scale: 1,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      };

      card.addEventListener('mouseenter', enter);
      card.addEventListener('mouseleave', leave);

      if (button) {
        button.addEventListener('mouseenter', buttonEnter);
        button.addEventListener('mouseleave', buttonLeave);
      }

      return () => {
        card.removeEventListener('mouseenter', enter);
        card.removeEventListener('mouseleave', leave);

        if (button) {
          button.removeEventListener('mouseenter', buttonEnter);
          button.removeEventListener('mouseleave', buttonLeave);
        }
      };
    },
    {
      scope: cardRef,
      dependencies: [unavailable],
    }
  );

  function handleAddToCart() {
    if (unavailable) return;

    if (buttonRef.current) {
      gsap.fromTo(
        buttonRef.current,
        { scale: 0.97 },
        {
          scale: 1,
          duration: 0.2,
          ease: 'back.out(2)',
          overwrite: 'auto',
        }
      );
    }

    addToCart(product);
  }

  return (
    <article
      ref={cardRef}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white transition-shadow duration-300 hover:shadow-xl hover:shadow-stone-900/5 sm:rounded-[1.6rem]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
        <Image
          ref={imageRef}
          src={optimizeImage(product.image, 480) || '/images/placeholder-food.png'}
          srcSet={imageSrcSet(product.image)}
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 50vw"
          alt={product.name || t('foodProductAlt')}
          width={480}
          height={360}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className="h-full w-full object-cover"
        />

        {discounted && !unavailable && (
          <span className="absolute right-2 top-2 rounded-full bg-orange-600 px-2.5 py-1 text-[10px] font-black text-white shadow-sm sm:right-4 sm:top-4 sm:px-3 sm:text-xs">
            -{formatNumber(discount)}%
          </span>
        )}

        {product.category && (
          <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full border border-white/60 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-stone-700 shadow-sm backdrop-blur sm:left-4 sm:top-4 sm:px-3 sm:text-xs">
            {product.category}
          </span>
        )}

        {unavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-950/45 p-3">
            <span className="rounded-full bg-white px-3 py-2 text-center text-xs font-bold text-stone-900 sm:text-sm">
              {t('currentlyUnavailable')}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <h3 className="line-clamp-2 min-w-0 text-sm font-extrabold leading-snug tracking-tight text-stone-900 sm:text-lg">
            {product.name}
          </h3>

          <div className="shrink-0 sm:text-right">
            <span className="text-base font-black text-orange-700 sm:text-lg">
              ৳{finalPrice}
            </span>

            {discounted && (
              <span className="ml-1.5 text-xs font-semibold text-stone-400 line-through sm:ml-0 sm:block">
                ৳{originalPrice}
              </span>
            )}
          </div>
        </div>

        <p className="mt-2 line-clamp-2 min-h-9 text-xs leading-5 text-stone-600 sm:min-h-12 sm:text-sm sm:leading-6">
          {product.description || t('defaultDescription')}
        </p>

        {product.ratingCount > 0 && (
          <p
            className="mb-2 text-xs font-semibold text-stone-600"
            aria-label={`Rated ${product.ratingAvg} out of 5 from ${product.ratingCount} reviews`}
          >
            <span aria-hidden="true" className="text-amber-500">★</span> {Number(product.ratingAvg).toFixed(1)}{' '}
            <span className="font-normal text-stone-400">({product.ratingCount})</span>
          </p>
        )}

        <button
          ref={buttonRef}
          type="button"
          onClick={handleAddToCart}
          disabled={unavailable}
          className="mt-auto flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-2.5 py-3 text-xs font-bold text-white transition-colors duration-200 hover:bg-orange-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-300 sm:mt-5 sm:min-h-12 sm:gap-2 sm:px-4 sm:text-sm"
        >
          {unavailable ? (
            t('unavailable')
          ) : (
            <>
              <span aria-hidden="true" className="text-base leading-none">
                +
              </span>
              {t('addToOrder')}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
```

## REPLACE: `src/components/StoreProvider.js`

```js
'use client';

/**
 * - Discount aware: a cart item's `price` is ALWAYS the final (discounted)
 *   price, `originalPrice` keeps the old one. Cart / checkout pages therefore
 *   work without any change.
 * - Cart items store a small image (faster cart page).
 * - On first load the cart is re-synced with the live menu, so old localStorage
 *   items never show an outdated price or a deleted product.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getFinalPrice, normalizeDiscount } from '@/lib/pricing';
import { optimizeImage } from '@/lib/image';

const StoreContext = createContext(null);

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

// Turns a menu product into a cart line (price = final price).
function toCartItem(product, quantity = 1) {
  return {
    _id: product._id,
    name: product.name,
    category: product.category,
    image: optimizeImage(product.image, 320),
    price: getFinalPrice(product),
    originalPrice: Number(product.price) || 0,
    discountPercent: normalizeDiscount(product.discountPercent),
    isAvailable: product.isAvailable !== false && product.inStock !== false,
    quantity,
  };
}

export default function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [ready, setReady] = useState(false);

  // Load the saved cart, then re-sync it once with the live menu so old
  // localStorage items never show an outdated price or a removed product.
  useEffect(() => {
    let cancelled = false;
    let saved = [];

    try {
      const parsed = JSON.parse(localStorage.getItem('orderly_cart') || '[]');
      saved = Array.isArray(parsed) ? parsed : [];
    } catch {
      saved = [];
    }

    setCart(saved);
    setReady(true);

    if (saved.length) {
      fetch('/api/products')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          // Demo menu ids are not real products: leave the cart alone.
          if (cancelled || !data || data.mode !== 'database') return;
          if (!Array.isArray(data.products)) return;

          const live = new Map(data.products.map((p) => [p._id, p]));

          setCart((latest) =>
            latest
              // drop deleted / unavailable products (the order API would reject them)
              .filter((item) => {
                const fresh = live.get(item._id);
                return fresh && fresh.isAvailable !== false && fresh.inStock !== false;
              })
              .map((item) => toCartItem(live.get(item._id), item.quantity))
          );
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Save the cart.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem('orderly_cart', JSON.stringify(cart));
    } catch {
      // storage full / blocked: ignore
    }
  }, [cart, ready]);

  const addToCart = useCallback((product) => {
    setCart((old) => {
      const found = old.find((item) => item._id === product._id);

      if (found) {
        return old.map((item) =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...old, toCartItem(product, 1)];
    });
  }, []);

  const changeQuantity = useCallback((id, quantity) => {
    setCart((old) =>
      quantity <= 0
        ? old.filter((item) => item._id !== id)
        : old.map((item) => (item._id === id ? { ...item, quantity } : item))
    );
  }, []);

  const removeFromCart = useCallback((id) => {
    setCart((old) => old.filter((item) => item._id !== id));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const value = useMemo(
    () => ({
      cart,
      addToCart,
      changeQuantity,
      removeFromCart,
      clearCart,
      itemCount,
      total,
    }),
    [cart, addToCart, changeQuantity, removeFromCart, clearCart, itemCount, total]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
```

## REPLACE: `src/lib/products.js`

```js
/**
 * Cached menu loader. The database is only hit once per cache window
 * (60s) or right after the admin changes a product (revalidateTag).
 * This is the main speed fix: before, EVERY visitor waited for MongoDB.
 *
 * v2: adds stock (trackStock / stock / inStock) and review summary (ratingAvg / ratingCount).
 */
import { unstable_cache, revalidateTag } from 'next/cache';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import Review from '@/models/Review';
import { demoProducts } from '@/lib/demo-products';

export const PRODUCTS_TAG = 'products';

async function loadRatings() {
  try {
    const rows = await Review.aggregate([
      { $match: { status: 'visible' } },
      { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { avg: Math.round(row.avg * 10) / 10, count: row.count }]));
  } catch (error) {
    console.error('Could not load review summary:', error.message);
    return new Map();
  }
}

async function loadProducts() {
  if (!process.env.MONGODB_URI) {
    return { products: demoProducts, mode: 'demo' };
  }

  await connectDB();

  const [docs, ratings] = await Promise.all([
    Product.find({})
      .select(
        'name slug description price discountPercent category image imagePublicId isAvailable featured trackStock stock createdAt'
      )
      .sort({ createdAt: -1 })
      .lean(),
    loadRatings(),
  ]);

  // Plain JSON only (ObjectId / Date cannot cross the server -> client border).
  const products = docs.map((p) => {
    const trackStock = Boolean(p.trackStock);
    const stock = Math.max(0, Number(p.stock) || 0);
    const rating = ratings.get(String(p._id));

    return {
      _id: String(p._id),
      name: p.name,
      slug: p.slug,
      description: p.description || '',
      price: Number(p.price) || 0,
      discountPercent: Number(p.discountPercent) || 0,
      category: p.category,
      image: p.image,
      imagePublicId: p.imagePublicId || '',
      isAvailable: p.isAvailable !== false,
      featured: Boolean(p.featured),
      trackStock,
      stock,
      // false only when the admin tracks stock and it has run out
      inStock: !trackStock || stock > 0,
      ratingAvg: rating?.avg || 0,
      ratingCount: rating?.count || 0,
    };
  });

  return { products, mode: 'database' };
}

export const getProducts = unstable_cache(loadProducts, ['menu-products-v2'], {
  revalidate: 60,
  tags: [PRODUCTS_TAG],
});

// Call after create / update / delete (and stock or review changes) so the menu updates instantly.
export function invalidateProducts() {
  revalidateTag(PRODUCTS_TAG);
}
```

## REPLACE: `src/lib/rate-limit.js`

```js

import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

let redis;

const limiters = {};

const RATE_LIMIT_CONFIG = {
  // Admin login
  login: {
    requests: 5,
    window: '15 m',
  },

  // Customer login
  'customer-login': {
    requests: 5,
    window: '15 m',
  },

  // Delivery Man login
  'delivery-login': {
    requests: 5,
    window: '15 m',
  },

  // Customer registration
  'customer-register': {
    requests: 5,
    window: '15 m',
  },

  // Orders
  orders: {
    requests: 5,
    window: '10 m',
  },

  // Password reset / account security
  'forgot-password': {
    requests: 5,
    window: '15 m',
  },

  'reset-password': {
    requests: 10,
    window: '15 m',
  },

  'change-password': {
    requests: 5,
    window: '15 m',
  },

  // Customer profile edits
  profile: {
    requests: 20,
    window: '10 m',
  },

  // Reviews
  review: {
    requests: 10,
    window: '10 m',
  },

  // Starting an online payment session
  'payment-init': {
    requests: 10,
    window: '10 m',
  },

  // AI features
  'ai-chat': {
    requests: 20,
    window: '1 m',
  },

  'ai-order-status': {
    requests: 10,
    window: '10 m',
  },
};

function getLimiters() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error(
      'Upstash rate limiting is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.'
    );
  }

  if (!redis) {
    redis = new Redis({ url, token });
  }

  for (const [type, config] of Object.entries(RATE_LIMIT_CONFIG)) {
    if (!limiters[type]) {
      limiters[type] = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(
          config.requests,
          config.window
        ),
        prefix: `orderly:ratelimit:${type}`,
        analytics: false,
      });
    }
  }

  return limiters;
}

export async function checkRateLimit(request, type) {
  const availableLimiters = getLimiters();
  const limiter = availableLimiters[type];

  if (!limiter) {
    throw new Error(`Unknown rate-limit type: ${type}`);
  }

  const forwardedFor = request.headers.get('x-forwarded-for');

  const ip =
    request.headers.get('x-real-ip') ||
    forwardedFor?.split(',')[0]?.trim() ||
    '';

  if (!ip || ip === 'unknown') {
    throw new Error(
      'Could not determine request IP for rate limiting.'
    );
  }

  const result = await limiter.limit(ip);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
    retryAfter: Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000)
    ),
  };
}
```

## REPLACE: `src/lib/sslcommerz.js`

```js
import Order from '@/models/Order';

export function getSslCommerzConfig() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, '');

  if (!storeId || !storePassword) {
    throw new Error('SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be configured.');
  }
  if (!siteUrl || !/^https?:\/\//i.test(siteUrl)) {
    throw new Error('NEXT_PUBLIC_SITE_URL must be configured to your public website URL.');
  }

  return {
    storeId,
    storePassword,
    isSandbox,
    siteUrl,
    gatewayUrl: isSandbox
      ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php',
    validationUrl: isSandbox
      ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php',
  };
}

export async function validateSslCommerzPayment(valId) {
  const config = getSslCommerzConfig();
  if (typeof valId !== 'string' || !valId.trim() || valId.length > 100) {
    throw new Error('Missing or invalid SSLCOMMERZ validation ID.');
  }

  const url = new URL(config.validationUrl);
  url.searchParams.set('val_id', valId);
  url.searchParams.set('store_id', config.storeId);
  url.searchParams.set('store_passwd', config.storePassword);
  url.searchParams.set('format', 'json');

  const response = await fetch(url, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('SSLCOMMERZ validation service returned an error.');
  const result = await response.json();
  if (!['VALID', 'VALIDATED'].includes(String(result.status || '').toUpperCase())) {
    throw new Error('SSLCOMMERZ did not validate this payment.');
  }
  if (String(result.currency_type || '').toUpperCase() !== 'BDT') {
    throw new Error('Unexpected payment currency.');
  }
  return result;
}

// An order can have several gateway sessions (a retry after a failed attempt gets a new transaction ID).
function byTransaction(transactionId) {
  return { $or: [{ transactionId }, { paymentAttempts: transactionId }] };
}

/**
 * Marks a gateway-verified payment as paid.
 *
 * Idempotent and race-safe: the "paid" write is ONE conditional update
 * (only from pending/failed), so repeated or simultaneous callback + IPN
 * deliveries change the order exactly once.
 */
export async function applyValidatedPayment(result) {
  const transactionId = String(result.tran_id || '');
  if (!transactionId || transactionId.length > 200) throw new Error('Invalid transaction reference.');

  const order = await Order.findOne(byTransaction(transactionId))
    .select('total paymentMethod paymentStatus status transactionId')
    .lean();
  if (!order) throw new Error('No Orderly order matches this transaction.');
  if (order.paymentMethod !== 'sslcommerz') throw new Error('This order was not created for online payment.');

  // The gateway echoes value_a (we sent the order id) - it must point at the same order.
  if (result.value_a && String(result.value_a) !== String(order._id)) {
    throw new Error('Order reference does not match this transaction.');
  }

  const paidAmount = Number(result.amount);
  if (!Number.isFinite(paidAmount) || Math.abs(paidAmount - Number(order.total)) > 0.01) {
    throw new Error('Payment amount does not match the order total.');
  }
  if (String(result.currency_type || '').toUpperCase() !== 'BDT') {
    throw new Error('Payment currency does not match the order currency.');
  }
  // SSLCOMMERZ marks suspicious payments with risk_level 1: keep these for manual review.
  if (String(result.risk_level ?? '0') === '1') {
    throw new Error('Payment was flagged as risky and needs manual review.');
  }

  if (order.paymentStatus === 'paid') return order; // already processed

  const now = new Date();
  const claimed = await Order.updateOne(
    { _id: order._id, paymentStatus: { $in: ['pending', 'failed'] } },
    {
      $set: { paymentStatus: 'paid', paidAt: now },
      $push: {
        statusHistory: {
          status: 'payment_paid',
          changedAt: now,
          changedBy: 'sslcommerz',
          note: `Validated payment ${String(result.bank_tran_id || result.val_id || '').slice(0, 80)}`,
        },
      },
    }
  );

  // Only the delivery that actually flipped the payment moves the order forward.
  if (claimed.modifiedCount === 1) {
    await Order.updateOne(
      { _id: order._id, status: 'pending' },
      {
        $set: { status: 'confirmed' },
        $push: { statusHistory: { status: 'confirmed', changedAt: now, changedBy: 'sslcommerz' } },
      }
    );
  }

  return order;
}

/** Failed / cancelled payment: only an unpaid (pending) order can become "failed". */
export async function markPaymentFailed(transactionId, reason = 'failed') {
  const id = String(transactionId || '');
  if (!id || id.length > 200) return false;

  const now = new Date();
  const result = await Order.updateOne(
    // Only the CURRENT gateway session may fail the order (an old attempt must not cancel a retry).
    { transactionId: id, paymentStatus: 'pending', paymentMethod: 'sslcommerz' },
    {
      $set: { paymentStatus: 'failed' },
      $push: { statusHistory: { status: `payment_${reason}`, changedAt: now, changedBy: 'sslcommerz' } },
    }
  );
  return result.modifiedCount === 1;
}
```

## REPLACE: `src/models/Customer.js`

```js
import mongoose from 'mongoose';

const AddressSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 40, default: 'Home' },
  address: { type: String, trim: true, required: true, maxlength: 500 },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

const CustomerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, index: true },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  passwordHash: { type: String, required: true, select: false },
  addresses: { type: [AddressSchema], default: [] },
  role: { type: String, enum: ['customer'], default: 'customer', immutable: true },
  isActive: { type: Boolean, default: true },

  // Password reset (the token itself is never stored, only its SHA-256 hash).
  passwordResetTokenHash: { type: String, select: false, index: true, sparse: true },
  passwordResetExpires: { type: Date, select: false },
  // Sessions issued before this moment are rejected (set on password change/reset).
  passwordChangedAt: { type: Date, select: false },
}, { timestamps: true });

export default mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
```

## REPLACE: `src/models/Order.js`

```js
import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: false },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, max: 99 },
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, sparse: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
  customer: {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    notes: { type: String, default: '', maxlength: 1000 },
  },
  items: { type: [OrderItemSchema], required: true, validate: { validator: (items) => items.length > 0, message: 'An order must contain at least one item.' } },
  subtotal: { type: Number, min: 0, default: 0 },
  discount: { type: Number, min: 0, default: 0 },
  deliveryFee: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  source: { type: String, enum: ['website', 'facebook', 'pos', 'phone', 'whatsapp'], default: 'website', index: true },
  orderType: { type: String, enum: ['delivery', 'takeaway', 'dine-in'], default: 'delivery' },
  status: { type: String, enum: ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'], default: 'pending', index: true },

  // ---- Payment ----
  paymentMethod: { type: String, enum: ['cod', 'cash', 'sslcommerz', 'card', 'mobile_banking', 'other'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
  transactionId: { type: String, default: '', trim: true, maxlength: 200 },
  // Older gateway sessions for this order (a retry after a failed attempt gets a new transactionId).
  paymentAttempts: { type: [String], default: [] },
  paidAt: { type: Date },
  codCollectedAmount: { type: Number, min: 0 },
  codCollectedAt: { type: Date },

  // ---- Delivery ----
  deliveryManId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryMan', default: null, index: true },
  deliveryStatus: { type: String, enum: ['unassigned', 'assigned', 'picked_up', 'on_the_way', 'delivered', 'failed'], default: 'unassigned' },
  deliveryTimestamps: { assignedAt: Date, pickedUpAt: Date, onTheWayAt: Date, deliveredAt: Date, failedAt: Date },
  deliveryFailureReason: { type: String, default: '', maxlength: 300 },

  // ---- Stock ----
  // Items whose stock was deducted for this order. Cleared when the stock is given back (cancel / reject).
  stockReservations: {
    type: [new mongoose.Schema({
      product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
      quantity: { type: Number, required: true, min: 1 },
    }, { _id: false })],
    default: [],
  },

  sourceReference: { type: String, default: '', maxlength: 200 },
  idempotencyKey: { type: String, default: undefined, sparse: true, unique: true },
  statusHistory: [{
    status: String,
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: String, default: 'system' },
    note: { type: String, maxlength: 300 },
  }],
}, { timestamps: true });

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ source: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
// A gateway transaction reference can belong to only one order (empty values are ignored).
OrderSchema.index(
  { transactionId: 1 },
  { unique: true, partialFilterExpression: { transactionId: { $type: 'string', $gt: '' } } }
);
OrderSchema.index({ paymentAttempts: 1 });

OrderSchema.pre('validate', function addOrderNumber() {
  if (!this.orderNumber && this.isNew) {
    this.orderNumber =
      `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
  }

  if (
    this.isNew &&
    (!this.statusHistory || this.statusHistory.length === 0)
  ) {
    this.statusHistory = [
      {
        status: this.status || 'pending',
        changedAt: new Date(),
        changedBy: 'system',
      },
    ];
  }
});

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
```

## REPLACE: `src/models/Product.js`

```js
/**
 * New: discountPercent (0-90). `price` stays the ORIGINAL price.
 * New: trackStock + stock. When trackStock is true the item sells out at stock 0.
 * New: index for the public menu query.
 */
import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '', maxlength: 500 },
    price: { type: Number, required: true, min: 0 },

    // Percentage off the original price. 0 = no discount.
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },

    category: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    imagePublicId: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },

    // Stock control. Off by default, so existing products keep working unchanged.
    trackStock: { type: Boolean, default: false },
    stock: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'Stock must be a whole number.' },
    },
  },
  { timestamps: true }
);

ProductSchema.index({ createdAt: -1 });

export default mongoose.models.Product ||
  mongoose.model('Product', ProductSchema);
```
