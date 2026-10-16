
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { gsap } from 'gsap';

export default function AdminLoginPage() {
  const router = useRouter();
  const pageRef = useRef(null);
  const cardRef = useRef(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const card = cardRef.current;

    if (!card) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const animation = gsap.fromTo(
      card,
      {
        opacity: 0,
        y: 22,
      },
      {
        opacity: 1,
        y: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'all',
      }
    );

    return () => animation.kill();
  }, []);

  async function submit(e) {
    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setError('');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || 'Unable to sign in. Please try again.');
      }

      router.replace('/admin/products');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      ref={pageRef}
      className="relative isolate flex min-h-[calc(100svh-5rem)] items-center justify-center overflow-hidden bg-[#faf9f6] px-4 py-10 sm:px-6 sm:py-16"
    >
      {/* Decorative background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 -z-10 h-64 w-64 rounded-full bg-orange-200/35 blur-3xl sm:h-96 sm:w-96"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 -z-10 h-64 w-64 rounded-full bg-amber-100/60 blur-3xl sm:h-96 sm:w-96"
      />

      <section
        ref={cardRef}
        className="w-full max-w-md rounded-[1.75rem] border border-stone-200/80 bg-white p-6 shadow-[0_20px_70px_-30px_rgba(28,25,23,0.18)] sm:rounded-[2rem] sm:p-9"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 px-3.5 text-xs font-bold text-stone-600 transition hover:border-orange-300 hover:text-orange-700 sm:text-sm"
          >
            <span aria-hidden="true">←</span>
            Storefront
          </Link>

          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Admin portal
          </span>
        </div>

        {/* Brand */}
        <div className="mt-9 sm:mt-10">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-950 text-xl font-black text-white shadow-lg shadow-stone-900/10">
            O<span className="text-orange-500">.</span>
          </div>

          <p className="mt-6 text-[11px] font-black uppercase tracking-[0.22em] text-orange-700">
            Store management
          </p>

          <h1 className="mt-2 text-3xl font-black tracking-[-0.045em] text-stone-950 sm:text-4xl">
            Welcome back<span className="text-orange-600">.</span>
          </h1>

          <p className="mt-3 max-w-sm text-sm leading-6 text-stone-500 sm:text-base">
            Sign in to manage your menu, products and incoming orders.
          </p>
        </div>

        {/* Login form */}
        <form onSubmit={submit} className="mt-8 sm:mt-9">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-bold text-stone-800"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              placeholder="admin@yourrestaurant.com"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              className="min-h-12 w-full rounded-xl border border-stone-200 bg-stone-50/60 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 disabled:opacity-60"
            />
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <label
                htmlFor="password"
                className="text-sm font-bold text-stone-800"
              >
                Password
              </label>

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="rounded-md text-xs font-bold text-stone-500 transition hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
              className="min-h-12 w-full rounded-xl border border-stone-200 bg-stone-50/60 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 disabled:opacity-60"
            />
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm leading-5 text-red-700"
            >
              <span aria-hidden="true" className="font-black">
                !
              </span>
              <p>{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !email.trim() || !password}
            className="mt-7 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-stone-950 px-5 py-3.5 text-sm font-extrabold text-white transition duration-200 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/25 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white"
                />
                Signing in...
              </>
            ) : (
              <>
                Sign in to dashboard
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-7 border-t border-stone-100 pt-5">
          <p className="text-center text-xs leading-5 text-stone-400">
            Authorized restaurant staff only.
            <br />
            Keep your administrator credentials private.
          </p>
        </div>
      </section>
    </main>
  );
}
