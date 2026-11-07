'use client';

/**
 * File: src/components/FaqSection.js   (NEW)
 * FAQ accordion. Text comes from src/lib/storefront-content.js (faqContent).
 * Uses native <details>, so it works without JavaScript and is keyboard friendly.
 */

import { useLanguage } from '@/components/provider/languageproviders';
import { faqContent, pick } from '@/lib/storefront-content';

const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');

export default function FaqSection() {
  const { language } = useLanguage();

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="mx-auto max-w-4xl scroll-mt-24 px-4 pb-12 sm:scroll-mt-28 sm:px-5 sm:pb-16 md:px-8"
    >
      <div data-reveal className="text-center">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-700 sm:text-xs sm:tracking-[.24em]">
          {pick(faqContent.eyebrow, language)}
        </p>

        <h2
          id="faq-title"
          className="mt-3 text-3xl font-black tracking-[-.045em] text-stone-950 sm:text-4xl"
        >
          {pick(faqContent.title, language)}
        </h2>

        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">
          {pick(faqContent.subtitle, language)}
        </p>
      </div>

      <div data-reveal className="mt-8 space-y-3 sm:mt-10">
        {faqContent.items.map((item, index) => (
          <details
            key={index}
            className="group rounded-2xl border border-stone-200 bg-white shadow-sm transition open:border-orange-200 open:shadow-md"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-sm font-extrabold text-stone-900 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20 sm:text-base [&::-webkit-details-marker]:hidden">
              <span>{pick(item.q, language)}</span>

              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-orange-50 text-lg font-black leading-none text-orange-700 transition-transform duration-200 group-open:rotate-45"
              >
                +
              </span>
            </summary>

            <p className="px-5 pb-5 text-sm leading-7 text-stone-600 sm:text-[15px]">
              {pick(item.a, language)}
            </p>
          </details>
        ))}
      </div>

      {whatsapp && (
        <p data-reveal className="mt-6 text-center text-sm text-stone-600">
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-green-700 underline-offset-4 hover:underline"
          >
            {pick(faqContent.stillAsking, language)}
          </a>
        </p>
      )}
    </section>
  );
}
