'use client';

import { usePathname } from 'next/navigation';
import { useLanguage } from '@/components/provider/languageproviders';

export default function Footer() {
  const { t } = useLanguage();
  const pathname = usePathname();

  const restaurantName =
    process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

  const whatsappNumber = '8801844824334';

  // Facebook Page username or ID, e.g. "orderlykitchen" -> https://m.me/orderlykitchen
  const messengerPage = (process.env.NEXT_PUBLIC_MESSENGER_PAGE || '').trim();

  // No storefront footer inside the admin area (it also printed on receipts).
  if (pathname?.startsWith('/admin')) return null;

  return (
    <footer className="relative mt-16 overflow-hidden border-t border-stone-200/70 bg-[#faf8f5]/80 backdrop-blur-2xl sm:mt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/3 h-40 w-64 rounded-full bg-orange-100/50 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-9 md:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          {/* Copyright */}
          <div>
            <p className="text-sm font-bold text-stone-800">
              © {new Date().getFullYear()} {restaurantName}
            </p>

            <p className="mt-1.5 text-xs text-stone-600">
              {t('footerTagline')}
            </p>
          </div>

          {/* Developer credit */}
          <div className="flex flex-col gap-3 sm:items-end">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-600">
              {t('designedBy')}
            </p>

            <a
              href="https://saiful-portfolio-aj18.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex w-fit items-center gap-2 rounded-full border border-white/90 bg-white/70 px-4 py-2.5 text-sm font-extrabold text-stone-800 shadow-sm backdrop-blur-xl transition duration-200 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20"
            >
              <span>Saiful</span>

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              >
                <path d="M7 17 17 7M7 7h10v10" />
              </svg>
            </a>

            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-stone-700 transition hover:text-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-[18px] w-[18px] text-green-600"
                aria-hidden="true"
              >
                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.07 0C5.5 0 .15 5.35.15 11.93c0 2.1.55 4.15 1.6 5.95L.05 24l6.27-1.64a11.9 11.9 0 0 0 5.74 1.46h.01c6.57 0 11.92-5.35 11.93-11.93a11.86 11.86 0 0 0-3.48-8.41ZM12.07 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.72.98.99-3.63-.24-.37a9.87 9.87 0 0 1-1.52-5.26c0-5.48 4.46-9.94 9.95-9.94a9.88 9.88 0 0 1 7.03 2.92 9.88 9.88 0 0 1 2.91 7.04c0 5.48-4.46 9.94-9.94 9.94Zm5.46-7.45c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.66.15-.2.3-.76.97-.93 1.17-.17.2-.34.22-.64.07-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.77-1.67-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.34.45-.51.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" />
              </svg>

              <span>{t('connectWhatsapp')}</span>
              <span className="tabular-nums">01844-824334</span>
            </a>

            {messengerPage && (
              <a
                href={`https://m.me/${encodeURIComponent(messengerPage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-stone-700 transition hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px] text-blue-600" aria-hidden="true">
                  <path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.652V24l4.088-2.242c1.092.3 2.246.464 3.443.464 6.627 0 12-4.974 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z" />
                </svg>
                <span>{t('connectMessenger')}</span>
              </a>
            )}
          </div>
        </div>

        <div className="mt-7 border-t border-stone-200/70 pt-4 text-center sm:mt-6 sm:text-left">
          <p className="text-[11px] leading-5 text-stone-600">
            {t('craftedBefore')} <span className="text-orange-500">♥</span>{' '}
            {t('craftedAfter')}
          </p>
        </div>
      </div>
    </footer>
  );
}
