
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
  const [scrolled, setScrolled] = useState(false);

  const menuRef = useRef(null);

  const name =
    process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

  // Hide the storefront header throughout the admin area.
  const isAdminRoute = pathname?.startsWith('/admin');

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Track scroll without turning the navbar into an opaque block.
  useEffect(() => {
    let ticking = false;

    const updateScroll = () => {
      if (ticking) return;

      ticking = true;

      window.requestAnimationFrame(() => {
        setScrolled(window.scrollY > 20);
        ticking = false;
      });
    };

    updateScroll();

    window.addEventListener('scroll', updateScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener('scroll', updateScroll);
    };
  }, []);

  // Animate the mobile menu.
  useEffect(() => {
    const menu = menuRef.current;

    if (!menu || !menuOpen) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const links = menu.querySelectorAll('[data-menu-item]');

    const animation = gsap.fromTo(
      menu,
      {
        opacity: 0,
        y: -10,
      },
      {
        opacity: 1,
        y: 0,
        duration: 0.28,
        ease: 'power2.out',
      }
    );

    gsap.fromTo(
      links,
      {
        opacity: 0,
        y: -5,
      },
      {
        opacity: 1,
        y: 0,
        duration: 0.24,
        stagger: 0.055,
        delay: 0.04,
        ease: 'power2.out',
      }
    );

    return () => {
      animation.kill();
    };
  }, [menuOpen]);

  // Don't render the public navbar on any admin page.
  if (isAdminRoute) return null;

  function toggleMenu() {
    setMenuOpen((open) => !open);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const navLinkClass =
    'rounded-full px-4 py-2.5 text-sm font-semibold text-stone-700 transition duration-200 hover:bg-orange-500/10 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50';

  const iconButtonClass =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/50 bg-white/[0.12] text-stone-900 shadow-[0_4px_20px_rgba(80,45,20,0.04)] backdrop-blur-md transition duration-200 hover:border-orange-300/70 hover:bg-orange-500/10 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20';

  return (
    <header
      className={[
        'sticky top-0 z-50 isolate',
        'border-b transition-[border-color,box-shadow] duration-300',
        scrolled
          ? 'border-stone-300/20 shadow-[0_8px_30px_-20px_rgba(60,35,15,0.18)]'
          : 'border-white/20 shadow-[0_4px_24px_-18px_rgba(60,35,15,0.12)]',
      ].join(' ')}
    >
      {/* Glass layer: transparent, not a solid white background. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#faf8f5]/[0.24] backdrop-blur-xl"
      />

      <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:min-h-[82px] md:px-8">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMenu}
          aria-label={`${name} home`}
          className="group flex min-w-0 items-center gap-2.5 sm:gap-3"
        >
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/25 bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 text-lg font-black text-white shadow-[0_7px_20px_rgba(234,88,12,0.20)] transition duration-300 group-hover:-rotate-3 group-hover:scale-105 sm:h-11 sm:w-11">
            O<span className="text-orange-200">.</span>

            <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/20" />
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
          className="hidden items-center gap-1 rounded-full border border-white/45 bg-white/[0.13] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md sm:flex md:gap-2"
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
          <Link
            href="/cart"
            aria-label={`Shopping cart, ${itemCount} items`}
            title="Shopping cart"
            className={`group relative ${iconButtonClass}`}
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
              <span className="absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full border-2 border-[#faf8f5]/70 bg-orange-600 px-1 text-[10px] font-black leading-none text-white shadow-sm">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </Link>

          {/* Mobile menu toggle */}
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
            className={`sm:hidden ${iconButtonClass}`}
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
          className="relative border-t border-white/25 bg-[#faf8f5]/[0.28] px-4 pb-5 pt-3 backdrop-blur-xl sm:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="mx-auto flex max-w-7xl flex-col gap-2"
          >
            <Link
              data-menu-item
              href="/#menu"
              onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/40 bg-white/[0.15] px-4 text-sm font-bold text-stone-800 transition hover:border-orange-300/60 hover:bg-orange-500/[0.08] hover:text-orange-700"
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
              className="flex min-h-12 items-center justify-between rounded-2xl border border-white/40 bg-white/[0.15] px-4 text-sm font-bold text-stone-800 transition hover:border-orange-300/60 hover:bg-orange-500/[0.08] hover:text-orange-700"
            >
              Our story
              <span aria-hidden="true" className="text-lg text-stone-400">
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
