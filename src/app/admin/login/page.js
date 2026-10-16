'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed.');
      router.push('/admin/products'); router.refresh();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="grid min-h-[70vh] place-items-center px-5 py-12"><form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-sm sm:p-9"><Link href="/" className="text-sm font-bold text-orange-700 hover:underline">← Back to storefront</Link><p className="mt-7 text-xs font-black uppercase tracking-[.2em] text-orange-700">Store management</p><h1 className="mt-2 text-3xl font-black tracking-tight">Admin login.</h1><p className="mt-2 text-sm leading-6 text-stone-500">Sign in with the credentials in your local environment file.</p><label className="mb-2 mt-6 block text-sm font-bold" htmlFor="email">Email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"/><label className="mb-2 mt-4 block text-sm font-bold" htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"/>{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy} className="mt-6 w-full rounded-full bg-stone-900 px-5 py-3.5 text-sm font-extrabold text-white hover:bg-orange-700 disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in →'}</button></form></main>;
}
