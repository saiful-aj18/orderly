'use client';

/**
 * File: app/cart/page.js
 *
 * Fix:
 * - Top padding increased so the "Back to menu" link is no longer hidden
 *   behind the fixed header
 * - Sticky order summary offset increased to clear the header
 */

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { gsap } from 'gsap';
import { useStore } from '@/components/StoreProvider';
import { useLanguage } from '@/components/provider/languageproviders';

export default function CartPage() {
  const { cart, changeQuantity, removeFromCart, total } = useStore();
  const { t, formatNumber } = useLanguage();
  const pageRef = useRef(null);
  const itemsRef = useRef(null);

  useEffect(() => {
    const page = pageRef.current;

    if (!page) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const animation = gsap.fromTo(
      page.querySelectorAll('[data-cart-intro]'),
      { opacity: 0, y: 16 },
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'all',
      }
    );

    return () => animation.kill();
  }, []);

  const animateRemove = useCallback(
    (id, element) => {
      if (!element) {
        removeFromCart(id);
        return;
      }

      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (reduceMotion) {
        removeFromCart(id);
        return;
      }

      gsap.to(element, {
        opacity: 0,
        x: 24,
        height: 0,
        marginBottom: 0,
        paddingTop: 0,
        paddingBottom: 0,
        duration: 0.25,
        ease: 'power2.in',
        onComplete: () => removeFromCart(id),
      });
    },
    [removeFromCart]
  );

  // Bangla digits in Bangla mode, same as before in English.
  const formatPrice = formatNumber;

  const cartCount = cart.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  return (
    <main
      ref={pageRef}
      className="mx-auto min-h-[60vh] w-full max-w-6xl px-4 pb-9 pt-28 sm:px-6 sm:pb-12 sm:pt-32 lg:px-8 lg:pb-16 lg:pt-36"
    >
      {/* Page heading */}
      <header data-cart-intro className="mb-8 sm:mb-10">
        <Link
          href="/#menu"
          className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-xs font-bold text-stone-600 transition hover:border-orange-300 hover:text-orange-700 sm:text-sm"
        >
          <span aria-hidden="true">←</span>
          {t('backToMenu')}
        </Link>

        <p className="text-[11px] font-black uppercase tracking-[0.22em] text-orange-700 sm:text-xs">
          {t('yourSelection')}
        </p>

        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-4xl font-black tracking-[-0.055em] text-stone-950 sm:text-5xl">
            {t('cartHeading')}<span className="text-orange-600">.</span>
          </h1>

          {cart.length > 0 && (
            <span className="rounded-full bg-orange-50 px-3.5 py-2 text-xs font-extrabold text-orange-800 sm:text-sm">
              {formatNumber(cartCount)}{' '}
              {cartCount === 1 ? t('item') : t('items')}
            </span>
          )}
        </div>

        <p className="mt-3 max-w-lg text-sm leading-6 text-stone-500 sm:text-base">
          {t('cartIntro')}
        </p>
      </header>

      {!cart.length ? (
        /* Empty cart */
        <section
          data-cart-intro
          className="rounded-3xl border border-stone-200 bg-white px-5 py-12 text-center shadow-sm sm:px-10 sm:py-16"
        >
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-orange-50 text-3xl">
            <span aria-hidden="true">🛍️</span>
          </div>

          <h2 className="mt-5 text-xl font-black tracking-tight text-stone-900 sm:text-2xl">
            {t('cartEmptyTitle')}
          </h2>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-500">
            {t('cartEmptyText')}
          </p>

          <Link
            href="/#menu"
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-stone-950 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-orange-700"
          >
            {t('exploreMenu')}
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          {/* Cart items */}
          <section
            ref={itemsRef}
            aria-label={t('cartItems')}
            className="min-w-0 space-y-3 sm:space-y-4"
          >
            {cart.map((item) => (
              <article
                key={item._id}
                className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-stone-200/90 bg-white p-3 transition-shadow hover:shadow-md hover:shadow-stone-900/5 sm:gap-5 sm:rounded-3xl sm:p-5"
              >
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:h-32 sm:w-32 sm:rounded-2xl">
                  <Image
                    src={item.image || '/images/placeholder-food.png'}
                    alt={item.name || t('foodItemAlt')}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 text-sm font-extrabold leading-snug text-stone-900 sm:text-lg">
                        {item.name}
                      </h2>

                      <p className="mt-1.5 text-xs text-stone-500 sm:text-sm">
                        {t('priceEach', { price: formatPrice(item.price) })}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) =>
                        animateRemove(item._id, e.currentTarget.closest('article'))
                      }
                      aria-label={t('removeFromCart', { name: item.name })}
                      className="shrink-0 rounded-full px-2 py-1.5 text-xs font-bold text-stone-400 transition hover:bg-red-50 hover:text-red-600 sm:px-3"
                    >
                      <span className="sm:hidden" aria-hidden="true">×</span>
                      <span className="hidden sm:inline">{t('remove')}</span>
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                    {/* Quantity selector */}
                    <div
                      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-stone-200 bg-stone-50/70 p-1 sm:gap-3"
                      aria-label={t('quantityFor', { name: item.name })}
                    >
                      <button
                        type="button"
                        aria-label={t('decreaseQty', { name: item.name })}
                        onClick={() =>
                          changeQuantity(item._id, item.quantity - 1)
                        }
                        className="grid h-7 w-7 place-items-center rounded-full text-base font-bold text-stone-700 transition hover:bg-white hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                      >
                        −
                      </button>

                      <span
                        aria-live="polite"
                        className="min-w-4 text-center text-sm font-extrabold tabular-nums"
                      >
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        aria-label={t('increaseQty', { name: item.name })}
                        onClick={() =>
                          changeQuantity(item._id, item.quantity + 1)
                        }
                        className="grid h-7 w-7 place-items-center rounded-full text-base font-bold text-stone-700 transition hover:bg-white hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                      >
                        +
                      </button>
                    </div>

                    <p className="text-sm font-black tabular-nums text-stone-950 sm:text-base">
                      ৳
                      {formatPrice(
                        Number(item.price || 0) * Number(item.quantity || 0)
                      )}
                    </p>
                  </div>
                </div>
              </article>
            ))}

            <Link
              href="/#menu"
              className="inline-flex min-h-11 items-center gap-2 px-1 text-sm font-bold text-stone-500 transition hover:text-orange-700"
            >
              <span aria-hidden="true">＋</span>
              {t('addMoreItems')}
            </Link>
          </section>

          {/* Order summary */}
          <aside
            data-cart-intro
            className="h-fit rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7 lg:sticky lg:top-28"
          >
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-700 sm:text-xs">
              {t('almostThere')}
            </p>

            <h2 className="mt-2 text-xl font-black tracking-tight text-stone-950 sm:text-2xl">
              {t('orderSummary')}
            </h2>

            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between gap-4 text-sm text-stone-500">
                <span>{t('subtotal')}</span>
                <span className="font-bold tabular-nums text-stone-800">
                  ৳{formatPrice(total)}
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 text-sm text-stone-500">
                <span>{t('deliveryFee')}</span>
                <span className="max-w-[55%] text-right text-xs leading-5">
                  {t('confirmedDuringCheckout')}
                </span>
              </div>
            </div>

            <div className="my-5 border-t border-dashed border-stone-200" />

            <div className="flex items-center justify-between gap-4">
              <span className="text-base font-extrabold text-stone-900">
                {t('subtotal')}
              </span>

              <span className="text-2xl font-black tracking-tight text-stone-950 tabular-nums">
                ৳{formatPrice(total)}
              </span>
            </div>

            <p className="mt-2 text-xs leading-5 text-stone-400">
              {t('deliveryNotIncluded')}
            </p>

            {/* Optional account reminder: guest checkout remains available. */}
            <div className="mt-5 rounded-2xl border border-orange-200 bg-orange-50/80 p-3.5 sm:p-4">
              <p className="text-sm font-bold leading-6 text-stone-900">
                {t('orderTrackingLoginHint')}
              </p>
              <p className="mt-1 text-xs leading-5 text-stone-600">
                {t('guestCheckoutHint')}
              </p>
              <Link
                href="/account"
                className="mt-3 inline-flex min-h-9 items-center justify-center rounded-full border border-orange-300 bg-white px-4 py-2 text-xs font-extrabold text-orange-800 transition hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                {t('loginOrRegister')}
              </Link>
            </div>

            <Link
              href="/checkout"
              className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-orange-600 px-5 py-3.5 text-center text-sm font-extrabold text-white transition duration-200 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/25 active:scale-[0.99]"
            >
              {t('continueToCheckout')}
              <span aria-hidden="true">→</span>
            </Link>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-stone-400">
              <span aria-hidden="true">✓</span>
              <span>{t('reviewDetails')}</span>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}