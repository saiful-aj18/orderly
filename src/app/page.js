'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ProductCard from '@/components/ProductCard';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function HomePage() {
  const pageRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Load products from the existing API
  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        const response = await fetch('/api/products', {
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load menu.');
        }

        setProducts(data.products || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load menu.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => controller.abort();
  }, []);

  // Dynamic categories
  const categories = useMemo(
    () => [
      'All',
      ...new Set(
        products.map((product) => product.category).filter(Boolean)
      ),
    ],
    [products]
  );

  // Search and category filtering
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        category === 'All' || product.category === category;

      const searchableText = [
        product.name || '',
        product.description || '',
        product.category || '',
      ]
        .join(' ')
        .toLowerCase();

      const matchesSearch = searchableText.includes(query);

      return (
        matchesCategory &&
        matchesSearch &&
        product.isAvailable !== false
      );
    });
  }, [products, category, search]);

  // GSAP animations
  useGSAP(
    () => {
      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (reduceMotion) return;

      const hero = gsap.timeline({
        defaults: { ease: 'power3.out' },
      });

      hero
        .from('[data-hero-badge]', {
          y: 15,
          opacity: 0,
          duration: 0.5,
        })
        .from(
          '[data-hero-title]',
          {
            y: 32,
            opacity: 0,
            duration: 0.75,
          },
          '-=0.2'
        )
        .from(
          '[data-hero-copy]',
          {
            y: 16,
            opacity: 0,
            duration: 0.55,
          },
          '-=0.35'
        )
        .from(
          '[data-hero-action]',
          {
            y: 12,
            opacity: 0,
            stagger: 0.1,
            duration: 0.45,
          },
          '-=0.25'
        )
        .from(
          '[data-hero-stat]',
          {
            y: 10,
            opacity: 0,
            stagger: 0.1,
            duration: 0.4,
          },
          '-=0.2'
        )
        .from(
          '[data-hero-image]',
          {
            x: 20,
            scale: 0.97,
            opacity: 0,
            duration: 0.8,
          },
          0.15
        );

      // Reveal sections as they enter the viewport
      gsap.utils.toArray('[data-reveal]').forEach((element) => {
        gsap.from(element, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: element,
            start: 'top 88%',
            once: true,
          },
        });
      });

      // Subtle floating image effect on desktop only
      const desktop = window.matchMedia('(min-width: 768px)').matches;
      const heroImage = pageRef.current?.querySelector(
        '[data-hero-image]'
      );

      if (desktop && heroImage) {
        gsap.to(heroImage, {
          y: -6,
          duration: 2.5,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }
    },
    { scope: pageRef }
  );

  return (
    <main
      ref={pageRef}
      className="overflow-x-clip bg-[#faf8f5] text-stone-900"
    >
      {/* HERO SECTION */}
      <section className="relative isolate overflow-hidden bg-[#211a17] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-orange-600/20 blur-3xl sm:-right-28 sm:-top-32 sm:h-[28rem] sm:w-[28rem]"
        />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:py-16 md:grid-cols-[1.05fr_.95fr] md:gap-10 md:px-8 md:py-24">
          <div className="relative z-10 min-w-0">
            <span
              data-hero-badge
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-[10px] font-bold uppercase tracking-[.14em] text-orange-200 sm:px-4 sm:text-xs sm:tracking-[.18em]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-green-400" />
              Fresh from our kitchen
            </span>

            <h1
              data-hero-title
              className="mt-6 max-w-2xl text-[clamp(2.7rem,10.5vw,4.5rem)] font-black leading-[.98] tracking-[-.065em] sm:mt-7 sm:text-6xl lg:text-7xl"
            >
              Big cravings.
              <br />
              <span className="text-orange-400">Bigger flavour.</span>
            </h1>

            <p
              data-hero-copy
              className="mt-5 max-w-lg text-sm leading-7 text-stone-300 sm:mt-6 sm:text-base md:text-lg"
            >
              Burgers stacked high, pizza pulled fresh and sides worth
              sharing. Pick your favourites and order in a few taps.
            </p>

            <div className="mt-7 flex flex-col gap-3 min-[380px]:flex-row sm:mt-8">
              <Link
                data-hero-action
                href="#menu"
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-orange-500 px-5 py-3 text-center text-sm font-extrabold text-white transition duration-200 hover:bg-orange-400 active:scale-[.98] sm:px-6"
              >
                Explore the menu <span className="ml-2">↘</span>
              </Link>

              <Link
                data-hero-action
                href="/cart"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-5 py-3 text-center text-sm font-bold text-white transition duration-200 hover:bg-white/10 active:scale-[.98] sm:px-6"
              >
                Build your order
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 sm:mt-10 sm:gap-6 sm:pt-6">
              {[
                ['Fresh', 'Made to order'],
                ['Easy', 'WhatsApp checkout'],
                ['Local', 'Made for your area'],
              ].map(([title, description]) => (
                <div key={title} data-hero-stat className="min-w-0">
                  <p className="text-base font-black sm:text-xl">
                    {title}
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-stone-400 sm:text-xs">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* HERO IMAGE */}
          <div className="relative mx-auto mt-1 w-[calc(100%-1rem)] max-w-lg md:mt-0 md:w-full">
            <div
              aria-hidden="true"
              className="absolute -inset-2 rotate-2 rounded-[1.7rem] border border-white/10 sm:-inset-4 sm:rounded-[2.5rem] sm:rotate-3"
            />

            <img
              data-hero-image
              src="https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=1200&q=85"
              alt="Freshly prepared burger and fries"
              fetchPriority="high"
              className="relative aspect-[5/4] w-full rounded-[1.5rem] object-cover shadow-2xl sm:aspect-[4/3.6] sm:rounded-[2rem] md:aspect-[4/4.2]"
            />

            <div className="absolute -bottom-4 left-2 max-w-[calc(100%-1rem)] rounded-xl bg-white p-3 text-stone-900 shadow-xl sm:-bottom-5 sm:-left-5 sm:rounded-2xl sm:p-4 md:-left-7">
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-stone-400 sm:text-xs sm:tracking-widest">
                Today’s mood
              </p>
              <p className="mt-1 text-sm font-black sm:text-lg">
                Hot. Fresh. Delicious. ✦
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* MENU SECTION */}
      <section
        id="menu"
        className="mx-auto max-w-7xl scroll-mt-6 px-4 py-14 sm:px-5 sm:py-16 md:px-8 md:py-20"
      >
        <div
          data-reveal
          className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-700 sm:text-xs sm:tracking-[.24em]">
              Made for your cravings
            </p>

            <h2 className="mt-3 text-3xl font-black tracking-[-.055em] sm:text-4xl md:text-5xl">
              The crowd favourites.
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-6 text-stone-500 sm:text-base">
              Find your next favourite, from crispy burgers to cheesy pizza.
            </p>
          </div>

          <label className="block w-full md:max-w-xs">
            <span className="sr-only">Search menu</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search burgers, pizza..."
              className="min-h-12 w-full rounded-full border border-stone-200 bg-white px-5 py-3 text-base outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-100 sm:text-sm"
            />
          </label>
        </div>

        {/* Scrollable category filters on mobile */}
        <div
          aria-label="Filter products by category"
          className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:mt-8 sm:px-0"
        >
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={`min-h-10 shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition duration-200 active:scale-[.97] sm:px-5 ${
                category === item
                  ? 'bg-stone-900 text-white'
                  : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-400'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Loading, error and product grid */}
        {error ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            {error}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ml-3 font-bold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div
            role="status"
            className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse overflow-hidden rounded-2xl border border-stone-100 bg-white"
              >
                <div className="aspect-[4/3] bg-stone-200" />
                <div className="space-y-3 p-3 sm:p-5">
                  <div className="h-4 w-3/4 rounded bg-stone-200" />
                  <div className="h-3 w-full rounded bg-stone-100" />
                  <div className="h-9 rounded-full bg-stone-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-5 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white px-5 py-12 text-center text-sm text-stone-500 sm:p-10">
            No items match your search.
          </div>
        )}
      </section>

      {/* STORY / CTA SECTION */}
      <section
        id="story"
        className="mx-auto max-w-7xl px-4 pb-8 sm:px-5 md:px-8"
      >
        <div
          data-reveal
          className="grid gap-6 rounded-[1.5rem] bg-[#efe7dc] p-6 sm:rounded-[2rem] sm:p-10 md:grid-cols-[1fr_auto] md:items-center md:p-14"
        >
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-800 sm:text-xs sm:tracking-[.24em]">
              Good food, no fuss
            </p>

            <h2 className="mt-3 max-w-2xl text-2xl font-black tracking-[-.045em] sm:text-3xl md:text-4xl">
              Your favourites are only a few taps away.
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-7 text-stone-600 sm:text-base">
              Add what you love to your cart, share your delivery details and
              send your order directly to our WhatsApp.
            </p>
          </div>

          <Link
            href="/cart"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-orange-600 px-6 py-4 text-sm font-extrabold text-white transition duration-200 hover:bg-orange-700 active:scale-[.98] md:w-auto"
          >
            Start your order ↗
          </Link>
        </div>
      </section>
    </main>
  );
}
