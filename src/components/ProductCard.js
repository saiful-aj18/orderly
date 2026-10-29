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
        <img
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