'use client';
import Image from 'next/image';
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
          y: -6,
          duration: 0.3,
          ease: 'power3.out',
          overwrite: 'auto',
        });

        gsap.to(image, {
          scale: 1.06,
          duration: 0.5,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      };

      const leave = () => {
        gsap.to(card, {
          y: 0,
          duration: 0.3,
          ease: 'power3.out',
          overwrite: 'auto',
        });

        gsap.to(image, {
          scale: 1,
          duration: 0.4,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      };

      const buttonEnter = () => {
        if (!button || unavailable) return;

        gsap.to(button, {
          scale: 1.02,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      };

      const buttonLeave = () => {
        if (!button) return;

        gsap.to(button, {
          scale: 1,
          duration: 0.2,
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
        { scale: 0.95 },
        {
          scale: 1,
          duration: 0.25,
          ease: 'back.out(2.5)',
          overwrite: 'auto',
        }
      );
    }

    addToCart(product);
  }

  return (
    <article
      ref={cardRef}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm transition-all duration-300 hover:border-orange-500/30 hover:shadow-xl hover:shadow-orange-950/[0.04] sm:rounded-[1.6rem]"
    >
      {/* Product Image Header */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        <Image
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
          className="h-full w-full object-cover transition-transform duration-300"
        />

        {/* Discount Badge */}
        {discounted && !unavailable && (
          <span className="absolute right-2.5 top-2.5 z-10 rounded-full bg-orange-600 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white shadow-md sm:right-3.5 sm:top-3.5 sm:px-3 sm:text-xs">
            -{formatNumber(discount)}%
          </span>
        )}

        {/* Category Badge */}
        {product.category && (
          <span className="absolute left-2.5 top-2.5 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-full border border-white/80 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-stone-700 shadow-sm backdrop-blur-md sm:left-3.5 sm:top-3.5 sm:px-3 sm:text-xs">
            {product.category}
          </span>
        )}

        {/* Unavailable Overlay */}
        {unavailable && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-950/50 backdrop-blur-[2px] p-3">
            <span className="rounded-full bg-white/95 px-3.5 py-2 text-center text-xs font-bold text-stone-900 shadow-lg sm:text-sm">
              {t('currentlyUnavailable')}
            </span>
          </div>
        )}
      </div>

      {/* Card Content Body */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        {/* Top Section: Title & Price */}
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <h3 className="line-clamp-2 min-w-0 text-sm font-bold leading-snug tracking-tight text-stone-900 sm:text-base md:text-lg group-hover:text-orange-600 transition-colors">
            {product.name}
          </h3>

          <div className="shrink-0 sm:text-right">
            <span className="text-base font-black text-orange-600 sm:text-lg">
              ৳{finalPrice}
            </span>

            {discounted && (
              <span className="ml-1.5 text-xs font-medium text-stone-400 line-through sm:ml-0 sm:block">
                ৳{originalPrice}
              </span>
            )}
          </div>
        </div>

        {/* Description with flex-grow to push ratings and buttons down */}
        <div className="mt-2 flex-grow">
          <p className="line-clamp-2 text-xs leading-relaxed text-stone-500 sm:text-sm sm:leading-relaxed">
            {product.description || t('defaultDescription')}
          </p>

          {/* Ratings */}
          {product.ratingCount > 0 && (
            <div
              className="mt-2.5 flex items-center gap-1 text-xs font-semibold text-stone-600"
              aria-label={`Rated ${product.ratingAvg} out of 5 from ${product.ratingCount} reviews`}
            >
              <span aria-hidden="http://www.w3.org/1999/xlink" className="text-amber-400">★</span> 
              <span>{Number(product.ratingAvg).toFixed(1)}</span>
              <span className="font-normal text-stone-400">({product.ratingCount})</span>
            </div>
          )}
        </div>

        {/* Action Button: Always pinned neatly at the bottom */}
        <button
          ref={buttonRef}
          type="button"
          onClick={handleAddToCart}
          disabled={unavailable}
          className="mt-4 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-3 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:bg-orange-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none sm:mt-5 sm:min-h-12 sm:gap-2 sm:px-4 sm:text-sm"
        >
          {unavailable ? (
            t('unavailable')
          ) : (
            <>
              <span aria-hidden="true" className="text-base font-normal leading-none">
                +
              </span>
              <span>{t('addToOrder')}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}