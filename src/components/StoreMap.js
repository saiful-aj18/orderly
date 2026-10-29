'use client';

/**
 * Store location section: Google map (no API key needed), address, opening
 * hours and "Get directions" / "Chat on WhatsApp" buttons.
 *
 * Set your store in .env.local (then restart `npm run dev`):
 *   NEXT_PUBLIC_STORE_ADDRESS="House 12, Road 3, Agrabad, Chattogram"
 *   NEXT_PUBLIC_STORE_MAP_QUERY="Your Restaurant Name, Agrabad, Chattogram"
 *   NEXT_PUBLIC_STORE_LAT=22.3250      (optional, more exact than the query)
 *   NEXT_PUBLIC_STORE_LNG=91.8120      (optional)
 *   NEXT_PUBLIC_STORE_HOURS="Every day, 11:00 AM - 11:00 PM"
 */

import { useLanguage } from '@/components/provider/languageproviders';

// Optional Bangla versions: NEXT_PUBLIC_STORE_ADDRESS_BN / NEXT_PUBLIC_STORE_HOURS_BN
const envAddress = process.env.NEXT_PUBLIC_STORE_ADDRESS;
const envAddressBn = process.env.NEXT_PUBLIC_STORE_ADDRESS_BN;
const envHours = process.env.NEXT_PUBLIC_STORE_HOURS;
const envHoursBn = process.env.NEXT_PUBLIC_STORE_HOURS_BN;

const lat = process.env.NEXT_PUBLIC_STORE_LAT;
const lng = process.env.NEXT_PUBLIC_STORE_LNG;

// Exact point if lat/lng are set, otherwise a text search.
const mapQuery =
  lat && lng
    ? `${lat},${lng}`
    : process.env.NEXT_PUBLIC_STORE_MAP_QUERY ||
      process.env.NEXT_PUBLIC_STORE_ADDRESS ||
      'Bangladesh';

const embedUrl = `https://www.google.com/maps?q=${encodeURIComponent(
  mapQuery
)}&z=16&output=embed`;

const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  mapQuery
)}`;

const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(
  /\D/g,
  ''
);

function InfoRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700"
      >
        {icon}
      </span>

      <div className="min-w-0">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-500">
          {label}
        </p>
        <p className="mt-1 text-sm font-semibold leading-6 text-stone-800">
          {children}
        </p>
      </div>
    </div>
  );
}

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'h-5 w-5',
};

export default function StoreMap() {
  const { t, language } = useLanguage();

  const address =
    (language === 'bn' && envAddressBn) || envAddress || t('defaultAddress');

  const hours =
    (language === 'bn' && envHoursBn) || envHours || t('defaultHours');

  return (
    <section
      id="visit"
      aria-label={t('storeLocation')}
      className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-12 sm:scroll-mt-28 sm:px-5 sm:pb-16 md:px-8"
    >
      <div
        data-reveal
        className="overflow-hidden rounded-[1.5rem] border border-stone-200 bg-white shadow-sm sm:rounded-[2rem]"
      >
        <div className="grid md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
          {/* Info */}
          <div className="p-6 sm:p-8 md:p-10">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-700 sm:text-xs sm:tracking-[.24em]">
              {t('visitUs')}
            </p>

            <h2 className="mt-3 text-2xl font-black tracking-[-.045em] text-stone-950 sm:text-3xl md:text-4xl">
              {t('findKitchen')}
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-stone-500 sm:text-base">
              {t('pickupText')}
            </p>

            <div className="mt-7 space-y-5">
              <InfoRow
                label={t('address')}
                icon={
                  <svg {...iconProps}>
                    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                }
              >
                {address}
              </InfoRow>

              <InfoRow
                label={t('openingHours')}
                icon={
                  <svg {...iconProps}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                }
              >
                {hours}
              </InfoRow>
            </div>

            <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-orange-600 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/25 active:scale-[.98]"
              >
                {t('getDirections')}
                <span aria-hidden="true">↗</span>
              </a>

              {whatsapp && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-stone-200 px-6 py-3 text-sm font-bold text-stone-800 transition hover:border-green-300 hover:bg-green-50 hover:text-green-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-500/20 active:scale-[.98]"
                >
                  {t('chatWhatsapp')}
                </a>
              )}
            </div>
          </div>

          {/* Map (lazy: does not slow down the first paint) */}
          <div className="relative min-h-[280px] bg-stone-100 sm:min-h-[340px] md:min-h-full">
            <iframe
              title={t('mapTitle')}
              src={embedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      </div>
    </section>
  );
}