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
