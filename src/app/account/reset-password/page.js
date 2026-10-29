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
