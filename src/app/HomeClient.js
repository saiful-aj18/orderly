"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from 'next/image';
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Bike,
  ShieldCheck,
  Sparkles,
  LayoutGrid,
  Beef,
  Pizza,
  Coffee,
  Sandwich,
  Salad,
  Utensils,
  Drumstick,
  CakeSlice,
  CupSoda,
  Fish,
  Soup,
} from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useLanguage } from "@/components/provider/languageproviders";
import StoreMap from "@/components/StoreMap";
import TeamSection from "@/components/TeamSection";
import FaqSection from "@/components/FaqSection";
import { optimizeImage } from "@/lib/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CATEGORY_ICONS = [
  { keywords: ["all"], icon: LayoutGrid },
  { keywords: ["burger", "beef"], icon: Beef },
  { keywords: ["pizza"], icon: Pizza },
  { keywords: ["drink", "beverage", "juice", "coffee", "tea"], icon: Coffee },
  { keywords: ["sandwich", "wrap", "sub"], icon: Sandwich },
  { keywords: ["salad", "vegetable", "veggie"], icon: Salad },
  { keywords: ["chicken", "fried", "wings"], icon: Drumstick },
  { keywords: ["dessert", "cake", "sweet", "bakery"], icon: CakeSlice },
  { keywords: ["fish", "seafood"], icon: Fish },
  { keywords: ["soup"], icon: Soup },
  { keywords: ["soda", "shake", "smoothie"], icon: CupSoda },
];

function getCategoryIcon(category) {
  const normalized = String(category || "").toLowerCase();

  const match = CATEGORY_ICONS.find(({ keywords }) =>
    keywords.some((keyword) => normalized.includes(keyword)),
  );

  return match?.icon || Utensils;
}

export default function HomeClient({ initialProducts = null }) {
  const { t } = useLanguage();
  const pageRef = useRef(null);

  const [products, setProducts] = useState(initialProducts || []);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!initialProducts);

  const totalItems = products.length || 32;
  const [currentCount, setCurrentCount] = useState(1);
  const [hasAnimated, setHasAnimated] = useState(false);

  const categoryScrollRef = useRef(null);

  const scrollCategories = (direction) => {
    categoryScrollRef.current?.scrollBy({
      left: direction * 220,
      behavior: "smooth",
    });
  };

  // ScrollTrigger counter animation
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: "#story",
      start: "top 85%",
      onEnter: () => {
        if (hasAnimated) return;
        setHasAnimated(true);

        let start = 1;
        const duration = 1500;
        const stepTime = Math.max(Math.floor(duration / totalItems), 30);

        const timer = setInterval(() => {
          start += 1;

          if (start <= totalItems) {
            setCurrentCount(start);
          } else {
            clearInterval(timer);
          }
        }, stepTime);
      },
    });

    return () => trigger.kill();
  }, [totalItems, hasAnimated]);

  // Load products
  useEffect(() => {
    if (initialProducts) return undefined;

    const controller = new AbortController();

    async function loadProducts() {
      try {
        const response = await fetch("/api/products", {
          signal: controller.signal,
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load menu.");
        }

        setProducts(data.products || []);
        setError("");
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load menu.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => controller.abort();
  }, [initialProducts]);

  const categories = useMemo(
    () => [
      "All",
      ...new Set(products.map((product) => product.category).filter(Boolean)),
    ],
    [products],
  );

  // Existing product filtering logic
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        category === "All" || product.category === category;

      const searchableText = [
        product.name || "",
        product.description || "",
        product.category || "",
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchableText.includes(query);

      const isAvailable =
        product.isAvailable !== undefined
          ? product.isAvailable
          : product.available !== false;

      return matchesCategory && matchesSearch && isAvailable;
    });
  }, [products, category, search]);

  // Existing GSAP animations
  useGSAP(
    () => {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (reduceMotion) return;

      const desktop = window.matchMedia("(min-width: 768px)").matches;

      const startFloat = () => {
        if (!desktop) return;

        gsap.to("[data-hero-image]", {
          y: -6,
          duration: 2.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      };

      const hero = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: startFloat,
      });

      hero
        .from("[data-hero-badge]", { y: 15, opacity: 0, duration: 0.5 })
        .from(
          "[data-hero-title]",
          { y: 32, opacity: 0, duration: 0.75 },
          "-=0.2",
        )
        .from(
          "[data-hero-copy]",
          { y: 16, opacity: 0, duration: 0.55 },
          "-=0.35",
        )
        .from(
          "[data-hero-action]",
          { y: 12, opacity: 0, stagger: 0.1, duration: 0.45 },
          "-=0.25",
        )
        .from(
          "[data-hero-stat]",
          { y: 10, opacity: 0, stagger: 0.1, duration: 0.4 },
          "-=0.2",
        )
        .from(
          "[data-hero-visual]",
          { x: 16, scale: 0.98, opacity: 0, duration: 0.7 },
          0.15,
        );

      gsap.utils.toArray("[data-reveal]").forEach((element) => {
        gsap.from(element, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: "power2.out",
          scrollTrigger: {
            trigger: element,
            start: "top 88%",
            once: true,
          },
        });
      });
    },
    { scope: pageRef },
  );

  return (
    <main ref={pageRef} className="overflow-x-clip bg-[#faf8f5] text-stone-900">
      {/* HERO SECTION */}
      <section className="relative isolate overflow-hidden bg-[#211a17] pt-24 text-white sm:pt-28 md:pt-32">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-20 h-64 w-64 rounded-full bg-orange-600/20 blur-3xl sm:-right-28 sm:top-24 sm:h-[28rem] sm:w-[28rem]"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-12 pt-6 sm:px-5 sm:pb-14 sm:pt-8 md:grid-cols-[1.05fr_.95fr] md:gap-10 md:px-8 md:pb-20 md:pt-10">
          <div className="relative z-10 min-w-0">
            <span
              data-hero-badge
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-[10px] font-bold uppercase tracking-[.14em] text-orange-200 sm:px-4 sm:text-xs sm:tracking-[.18em]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-green-400" />
              {t("freshFromKitchen")}
            </span>

            <h1
              data-hero-title
              className="mt-5 max-w-2xl text-[clamp(2.55rem,10vw,4.5rem)] font-black leading-[.98] tracking-[-.065em] sm:mt-7 sm:text-6xl lg:text-7xl"
            >
              {t("heroTitle1")}
              <br />
              <span className="text-orange-400">{t("heroTitle2")}</span>
            </h1>

            <p
              data-hero-copy
              className="mt-5 max-w-lg text-sm leading-7 text-stone-200 sm:mt-6 sm:text-base md:text-lg"
            >
              {t("heroDescription")}
            </p>

            <div className="mt-6 flex flex-col gap-3 min-[380px]:flex-row sm:mt-8">
              <Link
                data-hero-action
                href="#menu"
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-orange-500 px-5 py-3 text-center text-sm font-extrabold text-white transition duration-200 hover:bg-orange-400 active:scale-[.98] sm:px-6"
              >
                {t("exploreMenu")}
                <span className="ml-2" aria-hidden="true">
                  ↘
                </span>
              </Link>

              <Link
                data-hero-action
                href="/cart"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-5 py-3 text-center text-sm font-bold text-white transition duration-200 hover:bg-white/10 active:scale-[.98] sm:px-6"
              >
                {t("buildOrder")}
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 sm:mt-10 sm:gap-6 sm:pt-6">
              {[
                [t("statFresh"), t("madeToOrder")],
                [t("statEasy"), t("whatsappCheckout")],
                [t("statLocal"), t("madeForArea")],
              ].map(([title, description]) => (
                <div key={title} data-hero-stat className="min-w-0">
                  <p className="text-base font-black sm:text-xl">{title}</p>
                  <p className="mt-1 text-[10px] leading-4 text-stone-300 sm:text-xs">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div
            data-hero-visual
            className="relative mx-auto w-full max-w-lg px-1 sm:px-0"
          >
            <div className="relative">
              <Image
                data-hero-image
                src={optimizeImage(
                  "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=1200&q=100",
                  900,
                )}
                decoding="async"
                alt={t("heroImageAlt")}
                fetchPriority="high"
                className="relative z-10 block w-full aspect-[4/3] object-cover rounded-[1.25rem] shadow-2xl shadow-black/30 sm:aspect-[4/3.4] sm:rounded-[1.75rem] md:aspect-[4/4.2] md:rounded-[2rem]"
              />

              <div className="absolute bottom-3 left-3 z-20 max-w-[calc(100%-1.5rem)] rounded-xl border border-stone-200/70 bg-[#faf8f5] px-3 py-2.5 text-stone-900 shadow-xl sm:bottom-4 sm:left-4 sm:rounded-2xl sm:px-4 sm:py-3 md:-bottom-4 md:-left-6">
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-stone-600 sm:text-[10px]">
                  {t("todaysMood")}
                </p>
                <p className="mt-1 text-xs font-black sm:text-base">
                  {t("moodText")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MENU SECTION */}
      <section
        id="menu"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:scroll-mt-28 sm:px-5 sm:py-16 md:px-8 md:py-20"
      >
        <div
          data-reveal
          className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-700 sm:text-xs sm:tracking-[.24em]">
              {t("menuEyebrow")}
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-[-.055em] sm:text-4xl md:text-5xl">
              {t("crowdFavourites")}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">
              {t("menuDescription")}
            </p>
          </div>

          <label className="block w-full md:max-w-xs">
            <span className="sr-only">{t("searchMenuLabel")}</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchMenu")}
              className="min-h-12 w-full rounded-full border border-stone-200 bg-white px-5 py-3 text-base outline-none transition placeholder:text-stone-500 focus:border-orange-500 focus:ring-4 focus:ring-orange-100 sm:text-sm"
            />
          </label>
        </div>

        {/* CATEGORY SECTION */}
        <div className="mt-5 w-full">
          {/* Navigation Arrows */}
          <div className="mb-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => scrollCategories(-1)}
              aria-label="Scroll categories left"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 hover:text-orange-600 active:scale-90"
            >
              <ChevronLeft size={17} />
            </button>

            <button
              type="button"
              onClick={() => scrollCategories(1)}
              aria-label="Scroll categories right"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 hover:text-orange-600 active:scale-90"
            >
              <ChevronRight size={17} />
            </button>
          </div>

          {/* Category Carousel */}
          <div
            ref={categoryScrollRef}
            role="group"
            aria-label={t("filterByCategory")}
            className="flex w-full snap-x snap-mandatory flex-nowrap gap-2 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-3"
          >
            {categories.map((item) => {
              const isActive = category === item;
              const CategoryIcon = getCategoryIcon(item);

              const itemCount =
                item === "All"
                  ? products.length
                  : products.filter((product) => product.category === item)
                      .length;

              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setCategory(item)}
                  className={`group flex min-w-0 shrink-0 snap-start basis-[calc((100%-1rem)/3)] flex-col items-center justify-center gap-2 rounded-[20px] border px-1.5 py-3 text-center transition-all duration-200 active:scale-95 sm:rounded-[24px] sm:px-2 sm:py-3.5 md:basis-[calc((100%-3rem)/5)] lg:basis-[calc((100%-4.5rem)/7)] ${
                    isActive
                      ? "border-[#211a17] bg-[#211a17] text-white shadow-md shadow-stone-900/10"
                      : "border-stone-200 bg-white text-stone-800 hover:border-orange-300 hover:shadow-md"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors sm:h-10 sm:w-10 ${
                      isActive
                        ? "bg-orange-500 text-white"
                        : "bg-orange-50 text-orange-600 group-hover:bg-orange-100"
                    }`}
                  >
                    <CategoryIcon size={19} strokeWidth={2} />
                  </span>

                  <span className="w-full min-w-0">
                    <span className="block break-words text-[10px] font-bold leading-tight sm:text-xs">
                      {item === "All" ? t("all") : item}
                    </span>

                    <span
                      className={`mt-1 block text-[9px] font-medium ${
                        isActive ? "text-stone-300" : "text-stone-400"
                      }`}
                    >
                      {itemCount} items
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* PRODUCTS  */}
        {error ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            {error === "Unable to load menu." ? t("menuLoadError") : error}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ml-3 font-bold underline underline-offset-4"
            >
              {t("tryAgain")}
            </button>
          </div>
        ) : loading ? (
          <div
            role="status"
            aria-label={t("loadingMenu")}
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
            {filteredProducts.map((product, index) => (
              <ProductCard
                key={product._id}
                product={product}
                priority={index < 2}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white px-5 py-12 text-center text-sm text-stone-500 sm:p-10">
            {t("noProducts")}
          </div>
        )}
      </section>

      {/* STORY / CTA SECTION  */}
      <section
        id="story"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-12 pt-6 sm:scroll-mt-28 sm:px-5 md:px-8"
      >
        <div
          data-reveal
          className="
            grid gap-8 rounded-[1.5rem]
            bg-[#211a17] p-6 text-white
            sm:rounded-[2rem] sm:p-10
            md:p-14
          "
        >
          <div>
            <p
              className="
                text-[10px] font-black uppercase
                tracking-[.2em] text-orange-400
                sm:text-xs sm:tracking-[.24em]
              "
            >
              {t("goodFood")}
            </p>

            <h2
              className="
                mt-3 max-w-3xl text-3xl
                font-black tracking-[-.045em]
                sm:text-4xl md:text-5xl
              "
            >
              {t("orderMessage")}
            </h2>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-300 sm:text-base">
              {t("orderDescription")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Card 1 */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#2a221f] p-6 sm:p-8 border border-white/10 transition hover:border-orange-500/50 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("menuCollectionTitle")}
                </span>
                <Sparkles className="h-6 w-6 text-orange-400 animate-pulse" />
              </div>

              <div className="mt-6">
                <span className="text-4xl sm:text-5xl font-black text-white">
                  {currentCount}+
                </span>
                <p className="mt-2 text-sm sm:text-base font-semibold text-stone-300">
                  {t("itemsAvailableText")}
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#2a221f] p-6 sm:p-8 border border-white/10 transition hover:border-emerald-500/50 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("deliveryFeeHeader")}
                </span>
                <ShieldCheck className="h-6 w-6 text-emerald-400" />
              </div>

              <div className="mt-6">
                <span className="text-4xl sm:text-5xl font-black text-white">
                  ৳২০
                </span>
                <p className="mt-2 text-sm sm:text-base font-semibold text-stone-300">
                  {t("deliveryChargeText")}
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#2a221f] p-6 sm:p-8 border border-white/10 transition hover:border-amber-500/50 shadow-lg md:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("expressLabel")}
                </span>
                <Bike className="h-6 w-6 text-amber-400" />
              </div>

              <div className="mt-6">
                <span className="text-3xl sm:text-4xl font-black text-white">
                  {t("fastDeliveryTitle")}
                </span>
                <p className="mt-2 text-sm sm:text-base font-semibold text-stone-300">
                  {t("fastDeliverySub")}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/cart"
              className="
                inline-flex min-h-14 w-full
                items-center justify-center
                rounded-full bg-orange-600
                px-8 py-4 text-base font-extrabold
                text-white transition duration-200
                hover:bg-orange-700 active:scale-[.98]
                md:w-auto shadow-lg
              "
            >
              {t("startOrder")} ↗
            </Link>
          </div>
        </div>
      </section>

      <StoreMap />

      {/* TEAM SECTION  */}
      <div className="pt-8 sm:pt-12">
        <TeamSection />
      </div>

      {/* FAQ SECTION  */}
      <FaqSection />
    </main>
  );
}
