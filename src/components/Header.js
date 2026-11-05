'use client';

/**
 * File: components/Header.js
 *
 * - Admin check via /api/admin/me -> "Dashboard" link for admins only
 * - New: "Find us" link (scrolls to the store map)
 * - Escape key closes the mobile menu
 * - Bangla / English language switcher (all text uses t())
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { useStore } from '@/components/StoreProvider';
import { useLanguage } from '@/components/provider/languageproviders';
import LanguageSwitcher from '@/components/LanguageSwitcher';

export default function Header() {
  const pathname = usePathname();
  const { itemCount } = useStore();
  const { t, formatNumber } = useLanguage();

  const [menuOpen, setMenuOpen] = useState(false);
  // Who is signed in on this browser: 'admin', 'delivery' or null (guest / customer).
  const [role, setRole] = useState(null);
  const [riderName, setRiderName] = useState('');
  const isAdmin = role === 'admin';
  const isRider = role === 'delivery';
  const menuRef = useRef(null);

  const name =
    process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

  // Hide storefront navigation on every admin route.
  const isAdminRoute = pathname?.startsWith('/admin');

  // Close the menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Check who is signed in (admin or delivery man). Re-checks on route change,
  // when the tab regains focus and when the delivery page signs in / out.
  useEffect(() => {
    if (isAdminRoute) return undefined;

    let active = true;
    const controller = new AbortController();

    async function check() {
      try {
        const adminRes = await fetch('/api/admin/me', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
        if (adminRes.ok) {
          const data = await adminRes.json().catch(() => ({}));
          if (data.authenticated !== false) {
            if (active) { setRole('admin'); setRiderName(''); }
            return;
          }
        }

        const riderRes = await fetch('/api/delivery/me', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
        if (riderRes.ok) {
          const data = await riderRes.json().catch(() => ({}));
          if (active && data.rider) { setRole('delivery'); setRiderName(data.rider.name || ''); return; }
        }

        if (active) { setRole(null); setRiderName(''); }
      } catch (err) {
        if (err.name !== 'AbortError' && active) { setRole(null); setRiderName(''); }
      }
    }

    check();
    window.addEventListener('orderly-auth-changed', check);
    window.addEventListener('focus', check);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener('orderly-auth-changed', check);
      window.removeEventListener('focus', check);
    };
  }, [pathname, isAdminRoute]);

  // Close the menu with the Escape key.
  useEffect(() => {
    if (!menuOpen) return;

    function onKeyDown(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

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
        { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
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
    'rounded-full px-4 py-2.5 text-sm font-semibold text-stone-800 transition duration-200 hover:bg-orange-500/10 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50';

  const dashboardLinkClass =
    'inline-flex items-center gap-2 rounded-full bg-orange-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition duration-200 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50';

  const iconButtonClass =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-stone-200 bg-white/70 text-stone-900 transition duration-200 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20';

  const mobileLinkClass =
    'flex min-h-12 items-center justify-between rounded-2xl border border-stone-200 bg-white/70 px-4 text-sm font-bold text-stone-900 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700';

  const dashboardIcon = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  );


  const profileIcon = (
    <span
      aria-hidden="true"
      className="grid h-6 w-6 place-items-center rounded-full bg-orange-600 text-[11px] font-black uppercase text-white"
    >
      {(riderName || 'R').trim().charAt(0)}
    </span>
  );

  return (
    <header className="pre-anim fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 md:pt-5">
      <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 rounded-full px-4 shadow-[0_10px_30px_-12px_rgba(30,20,10,0.35)] backdrop-blur-xl sm:px-6 md:min-h-[76px] md:px-7">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMenu}
          aria-label={`${name} ${t('home')}`}
          className="group flex min-w-0 items-center gap-2.5 sm:gap-3"
        >
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 text-lg font-black text-white shadow-[0_7px_22px_rgba(234,88,12,0.22)] transition duration-300 group-hover:-rotate-3 group-hover:scale-105 sm:h-11 sm:w-11">
            O<span className="text-orange-200">.</span>
            <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/20" />
          </span>

          <span className="min-w-0">
            <span className="block truncate text-base font-black tracking-tight text-orange-400 sm:text-lg">
              {name}
            </span>

            <span className="mt-0.5 block truncate text-[9px] font-bold uppercase tracking-[0.16em] text-stone-500 sm:text-[10px] sm:tracking-[0.22em]">
              {t('brandTagline')}
            </span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label={t('mainNavigation')}
          className="hidden items-center gap-1 rounded-full border border-stone-200/70 bg-stone-100/70 p-1.5 sm:flex md:gap-2"
        >
          <Link href="/#menu" className={navLinkClass}>
            {t('menu')}
          </Link>

          <Link href="/#story" className={navLinkClass}>
            {t('story')}
          </Link>

          <Link href="/#visit" className={navLinkClass}>
            {t('findUs')}
          </Link>

          {/* Account slot: guest -> Account, delivery man -> own profile, admin -> Dashboard only */}
          {!isAdmin && !isRider && (
            <Link href="/account" className={navLinkClass}>
              {t('account')}
            </Link>
          )}

          {isRider && (
            <Link href="/delivery" className={`${navLinkClass} inline-flex items-center gap-2`}>
              {profileIcon}
              <span className="max-w-[110px] truncate">{riderName ? riderName.split(' ')[0] : t('myProfile')}</span>
            </Link>
          )}

          {isAdmin && (
            <Link href="/admin" className={dashboardLinkClass}>
              {dashboardIcon}
              {t('dashboard')}
            </Link>
          )}
        </nav>

        {/* Cart and mobile menu button */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Desktop e language switcher dekhabe, mobile e hide thakbe */}
          <div className="hidden sm:block">
            <LanguageSwitcher className="min-h-10 px-2.5 text-xs sm:px-3 sm:text-sm" />
          </div>

          <Link
            href="/cart"
            aria-label={`${t('shoppingCart')}, ${itemCount} ${
              itemCount === 1 ? t('item') : t('items')
            }`}
            title={t('shoppingCart')}
            className={`group relative ${iconButtonClass}`}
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
              <span className="absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full border-2 border-[#faf8f5] bg-orange-600 px-1 text-[10px] font-black leading-none text-white shadow-sm">
                {itemCount > 99 ? '99+' : formatNumber(itemCount)}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleMenu}
            aria-label={menuOpen ? t('closeNavMenu') : t('openNavMenu')}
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

      {/* Mobile navigation: floating card under the pill */}
      {menuOpen && (
        <div
          ref={menuRef}
          id="mobile-navigation"
          className="mx-auto mt-2 max-w-7xl rounded-3xl border border-stone-200/70 bg-[#faf8f5]/95 p-3 shadow-[0_18px_40px_-16px_rgba(30,20,10,0.4)] backdrop-blur-xl sm:hidden"
        >
          <nav
            aria-label={t('mobileNavigation')}
            className="flex flex-col gap-2"
          >
            <Link
              data-menu-item
              href="/#menu"
              onClick={closeMenu}
              className={mobileLinkClass}
            >
              {t('exploreMenu')}
              <span aria-hidden="true" className="text-lg text-orange-600">
                ↗
              </span>
            </Link>

            <Link
              data-menu-item
              href="/#story"
              onClick={closeMenu}
              className={mobileLinkClass}
            >
              {t('story')}
              <span aria-hidden="true" className="text-lg text-stone-500">
                →
              </span>
            </Link>

            {!isAdmin && !isRider && (
              <Link
                data-menu-item
                href="/account"
                onClick={closeMenu}
                className={mobileLinkClass}
              >
                {t('account')}
                <span aria-hidden="true" className="text-lg text-stone-500">→</span>
              </Link>
            )}

            {isRider && (
              <Link
                data-menu-item
                href="/delivery"
                onClick={closeMenu}
                className={mobileLinkClass}
              >
                <span className="flex items-center gap-3">
                  {profileIcon}
                  {riderName || t('myProfile')}
                </span>
                <span aria-hidden="true" className="text-lg text-stone-500">→</span>
              </Link>
            )}

            <Link
              data-menu-item
              href="/#visit"
              onClick={closeMenu}
              className={mobileLinkClass}
            >
              {t('findUs')}
              <span aria-hidden="true" className="text-lg text-stone-500">
                →
              </span>
            </Link>

            {isAdmin && (
              <Link
                data-menu-item
                href="/admin"
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between rounded-2xl bg-orange-600 px-4 text-sm font-bold text-white shadow-md transition hover:bg-orange-700"
              >
                <span className="flex items-center gap-3">
                  {dashboardIcon}
                  {t('dashboard')}
                </span>
                <span aria-hidden="true" className="text-lg">
                  ↗
                </span>
              </Link>
            )}

            <Link
              data-menu-item
              href="/cart"
              onClick={closeMenu}
              className="mt-1 flex min-h-12 items-center justify-between rounded-2xl bg-stone-950 px-4 text-sm font-bold text-white shadow-lg transition hover:bg-orange-700"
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
                {t('yourCart')}
              </span>

              <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs">
                {formatNumber(itemCount)} {itemCount === 1 ? t('item') : t('items')}
              </span>
            </Link>

            {/* Language switcher mobile menu er vitor ashlo */}
            <div data-menu-item className="flex justify-center pt-1 pb-1">
              <LanguageSwitcher className="min-h-11 w-full justify-center px-4 text-sm border border-stone-200 bg-white/70" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}