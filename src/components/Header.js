'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { useStore } from '@/components/StoreProvider';

export default function Header() {
  const pathname = usePathname();
  const { itemCount } = useStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const name =
    process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

  // Hide storefront navigation on every admin route.
  const isAdminRoute = pathname?.startsWith('/admin');

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Animate the mobile navigation.
  useEffect(() => {
    const menu = menuRef.current;

    if (!menu || !menuOpen) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.28,
          ease: 'power2.out',
        }
      );

      gsap.fromTo(
        menu.querySelectorAll('[data-menu-item]'),
        { opacity: 0, y: -5 },
        {
          opacity: 1,
          y: 0,
          duration: 0.22,
          stagger: 0.05,
          delay: 0.04,
          ease: 'power2.out',
        }
      );
    }, menu);

    return () => ctx.revert();
  }, [menuOpen]);

  // Do not render the public header in the admin area.
  if (isAdminRoute) return null;

  function closeMenu() {
    setMenuOpen(false);
  }

  function toggleMenu() {
    setMenuOpen((open) => !open);
  }

  const navLinkClass =
    'rounded-full px-4 py-2.5 text-sm font-semibold text-stone-800/85 transition duration-200 hover:bg-orange-500/10 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50';

  const glassButtonClass =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/35 bg-white/[0.10] text-stone-900 shadow-[0_4px_18px_rgba(40,25,10,0.04)] backdrop-blur-md transition duration-200 hover:border-orange-300/60 hover:bg-orange-500/10 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20';

  return (
    <header className="sticky top-0 z-50 isolate">
      {/* Transparent glass layer — no solid white navbar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 border-b border-white/[0.16] bg-white/[0.035] shadow-[0_8px_32px_-24px_rgba(30,20,10,0.25)] backdrop-blur-xl"
      />

      <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:min-h-[82px] md:px-8">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMenu}
          aria-label={`${name} home`}
          className="group flex min-w-0 items-center gap-2.5 sm:gap-3"
        >
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 text-lg font-black text-white shadow-[0_7px_22px_rgba(234,88,12,0.22)] transition duration-300 group-hover:-rotate-3 group-hover:scale-105 sm:h-11 sm:w-11">
            O<span className="text-orange-200">.</span>
            <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/20" />
          </span>

          <span className="min-w-0">
            <span className="block truncate text-base font-black tracking-tight text-stone-950 sm:text-lg">
              {name}
            </span>

            <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-stone-600 sm:text-[10px] sm:tracking-[0.22em]">
              Good food, good mood
            </span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 rounded-full border border-white/[0.38] bg-white/[0.075] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md sm:flex md:gap-2"
        >
          <Link href="/#menu" className={navLinkClass}>
            Menu
          </Link>

          <Link href="/#story" className={navLinkClass}>
            Our story
          </Link>
        </nav>

        {/* Cart and mobile menu */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/cart"
            aria-label={`Shopping cart, ${itemCount} items`}
            title="Shopping cart"
            className={`group relative ${glassButtonClass}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[21px] w-[21px] transition-transform duration-200 group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              <path d="M5 8h14l1 12H4L5 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>

            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full border-2 border-white/50 bg-orange-600 px-1 text-[10px] font-black leading-none text-white shadow-sm">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleMenu}
            aria-label={
              menuOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            className={`sm:hidden ${glassButtonClass}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className="h-[22px] w-[22px]"
              aria-hidden="true"
            >
              {menuOpen ? (
                <path d="M6 6l12 12M18 6 6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile navigation */}
      {menuOpen && (
        <div
          ref={menuRef}
          id="mobile-navigation"
          className="relative border-t border-white/[0.20] bg-[#faf8f5]/[0.18] px-4 pb-5 pt-3 backdrop-blur-xl sm:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="mx-auto flex max-w-7xl flex-col gap-2"
          >
            <Link
              data-menu-item
              href="/#menu"
              onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/35 bg-white/[0.12] px-4 text-sm font-bold text-stone-900 transition hover:border-orange-300/50 hover:bg-orange-500/[0.08] hover:text-orange-700"
            >
              Explore menu
              <span aria-hidden="true" className="text-lg text-orange-600">
                ↗
              </span>
            </Link>

            <Link
              data-menu-item
              href="/#story"
              onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/35 bg-white/[0.12] px-4 text-sm font-bold text-stone-900 transition hover:border-orange-300/50 hover:bg-orange-500/[0.08] hover:text-orange-700"
            >
              Our story
              <span aria-hidden="true" className="text-lg text-stone-500">
                →
              </span>
            </Link>

            <Link
              data-menu-item
              href="/cart"
              onClick={closeMenu}
              className="mt-1 flex min-h-12 items-center justify-between rounded-2xl border border-white/10 bg-stone-950/90 px-4 text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-orange-700"
            >
              <span className="flex items-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path d="M5 8h14l1 12H4L5 8Z" />
                  <path d="M9 9V6a3 3 0 0 1 6 0v3" />
                </svg>
                Your cart
              </span>

              <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
