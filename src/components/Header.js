
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { useStore } from '@/components/StoreProvider';

export default function Header() {
  const { itemCount } = useStore();
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const iconRef = useRef(null);

  const name =
    process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuRef.current) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const menu = menuRef.current;

    if (menuOpen) {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.25,
          ease: 'power2.out',
          clearProps: 'transform',
        }
      );
    }
  }, [menuOpen]);

  function toggleMenu() {
    setMenuOpen((open) => !open);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const navLinkClass =
    'rounded-full px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-white/70 hover:text-orange-700';

  return (
    <header className="sticky top-0 z-50 border-b border-white/60 bg-[#faf8f5]/75 shadow-[0_4px_24px_-18px_rgba(28,25,23,0.3)] backdrop-blur-2xl supports-[backdrop-filter]:bg-[#faf8f5]/65">
      <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:min-h-[84px] md:px-8">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMenu}
          className="group flex min-w-0 items-center gap-2.5 sm:gap-3"
          aria-label={`${name} home`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-orange-500 to-orange-700 text-lg font-black text-white shadow-lg shadow-orange-600/20 transition duration-300 group-hover:-rotate-3 group-hover:scale-105 sm:h-11 sm:w-11">
            O<span className="text-orange-200">.</span>
          </span>

          <span className="min-w-0">
            <span className="block truncate text-base font-black tracking-tight text-stone-950 sm:text-lg">
              {name}
            </span>
            <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-stone-500 sm:text-[10px] sm:tracking-[0.22em]">
              Good food, good mood
            </span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 rounded-full border border-white/80 bg-white/45 p-1.5 shadow-sm shadow-stone-900/[0.03] backdrop-blur-xl sm:flex md:gap-2"
        >
          <Link className={navLinkClass} href="/#menu">
            Menu
          </Link>

          <Link className={navLinkClass} href="/#story">
            Our story
          </Link>
        </nav>

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Icon-only cart */}
          <Link
            href="/cart"
            aria-label={`Shopping cart, ${itemCount} items`}
            title="Shopping cart"
            className="group relative grid h-11 w-11 place-items-center rounded-full border border-white/80 bg-white/65 text-stone-800 shadow-sm backdrop-blur-xl transition duration-200 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[21px] w-[21px] transition-transform duration-200 group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              <path d="M5 8h14l1 12H4L5 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>

            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full border-2 border-[#faf8f5] bg-orange-600 px-1 text-[10px] font-black leading-none text-white">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </Link>

          {/* Mobile hamburger / close */}
          <button
            type="button"
            onClick={toggleMenu}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            className="grid h-11 w-11 place-items-center rounded-full border border-white/80 bg-white/65 text-stone-900 shadow-sm backdrop-blur-xl transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20 sm:hidden"
          >
            <svg
              ref={iconRef}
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

      {/* Mobile menu */}
      {menuOpen && (
        <div
          ref={menuRef}
          id="mobile-navigation"
          className="border-t border-white/70 bg-[#faf8f5]/90 px-4 pb-5 pt-3 backdrop-blur-2xl sm:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="mx-auto flex max-w-7xl flex-col gap-2"
          >
            <Link
              href="/#menu"
              onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/80 bg-white/60 px-4 text-sm font-bold text-stone-800 transition hover:bg-white hover:text-orange-700"
            >
              Explore menu
              <span aria-hidden="true" className="text-lg text-orange-600">
                ↗
              </span>
            </Link>

            <Link
              href="/#story"
              onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/80 bg-white/60 px-4 text-sm font-bold text-stone-800 transition hover:bg-white hover:text-orange-700"
            >
              Our story
              <span aria-hidden="true" className="text-lg text-stone-400">
                →
              </span>
            </Link>

            <Link
              href="/cart"
              onClick={closeMenu}
              className="mt-1 flex min-h-12 items-center justify-between rounded-2xl bg-stone-950 px-4 text-sm font-bold text-white transition hover:bg-orange-700"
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
