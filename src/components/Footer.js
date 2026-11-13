'use client';

/**
 * File: src/components/Footer.js   (REPLACED - detailed footer)
 *
 * Columns: brand + social | quick links | contact | delivery area
 * Text comes from src/lib/storefront-content.js, contact details from .env.local:
 *   NEXT_PUBLIC_WHATSAPP_NUMBER, NEXT_PUBLIC_BKASH_NUMBER, NEXT_PUBLIC_FACEBOOK_URL,
 *   NEXT_PUBLIC_YOUTUBE_URL, NEXT_PUBLIC_MESSENGER_PAGE, NEXT_PUBLIC_STORE_ADDRESS(_BN)
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Facebook, Youtube, MapPin, Phone, MessageCircle, Wallet, Clock } from 'lucide-react';
import { useLanguage } from '@/components/provider/languageproviders';
import {
  deliveryArea,
  footerContent,
  formatLocalPhone,
  pick,
} from '@/lib/storefront-content';

const restaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';
// SECURITY: no hardcoded phone number fallback. A real number shipped in
// source leaks the owner's contact to anyone who reads the repo / bundle.
// Set NEXT_PUBLIC_WHATSAPP_NUMBER in .env.local; if it is unset the
// WhatsApp / call rows are simply hidden (see the `whatsappDigits &&` guards).
const whatsappDigits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');
const bkash = (process.env.NEXT_PUBLIC_BKASH_NUMBER || '').trim();
const messengerPage = (process.env.NEXT_PUBLIC_MESSENGER_PAGE || '').trim();
const facebookUrl =
  (process.env.NEXT_PUBLIC_FACEBOOK_URL || '').trim() ||
  (messengerPage ? `https://www.facebook.com/${encodeURIComponent(messengerPage)}` : '');
const youtubeUrl = (process.env.NEXT_PUBLIC_YOUTUBE_URL || '').trim();
const envAddress = process.env.NEXT_PUBLIC_STORE_ADDRESS;
const envAddressBn = process.env.NEXT_PUBLIC_STORE_ADDRESS_BN;
const envHours = process.env.NEXT_PUBLIC_STORE_HOURS;
const envHoursBn = process.env.NEXT_PUBLIC_STORE_HOURS_BN;

const phoneLocal = formatLocalPhone(whatsappDigits);

function ColumnTitle({ children }) {
  return (
    <h3 className="text-xs font-black uppercase tracking-[0.18em] text-orange-300">
      {children}
    </h3>
  );
}

function SocialLink({ href, label, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-white/5 text-stone-200 transition hover:border-orange-400 hover:bg-orange-500 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      {children}
    </a>
  );
}

function ContactRow({ icon: Icon, href, external, children }) {
  const content = (
    <>
      <Icon aria-hidden="true" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-orange-300" />
      <span className="min-w-0 break-words">{children}</span>
    </>
  );

  const className = 'flex items-start gap-3 text-sm leading-6 text-stone-300';

  if (!href) return <li className={className}>{content}</li>;

  return (
    <li>
      <a
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        className={`${className} transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
      >
        {content}
      </a>
    </li>
  );
}

export default function Footer() {
  const { t, language } = useLanguage();
  const pathname = usePathname();

  // No storefront footer inside the admin area (it also printed on receipts).
  if (pathname?.startsWith('/admin')) return null;

  const address =
    (language === 'bn' && envAddressBn) || envAddress || t('defaultAddress');
  const hours =
    (language === 'bn' && envHoursBn) || envHours || t('defaultHours');

  return (
    <footer className="relative mt-16 overflow-hidden bg-[#211a17] text-stone-300 sm:mt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-1/4 h-48 w-72 rounded-full bg-orange-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-12 sm:px-6 sm:pt-14 md:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_.8fr_1.1fr_1.2fr] lg:gap-12">
          {/* Brand */}
          <div>
            <p className="text-xl font-black tracking-tight text-white">{restaurantName}</p>

            <p className="mt-3 max-w-xs text-sm leading-6 text-stone-400">
              {pick(footerContent.tagline, language)}
            </p>

            {(facebookUrl || youtubeUrl) && (
              <div className="mt-6">
                <ColumnTitle>{pick(footerContent.follow, language)}</ColumnTitle>

                <div className="mt-3 flex gap-3">
                  {facebookUrl && (
                    <SocialLink href={facebookUrl} label="Facebook">
                      <Facebook aria-hidden="true" className="h-5 w-5" />
                    </SocialLink>
                  )}

                  {youtubeUrl && (
                    <SocialLink href={youtubeUrl} label="YouTube">
                      <Youtube aria-hidden="true" className="h-5 w-5" />
                    </SocialLink>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick links */}
          <nav aria-label={pick(footerContent.quickLinks, language)}>
            <ColumnTitle>{pick(footerContent.quickLinks, language)}</ColumnTitle>

            <ul className="mt-4 space-y-2.5">
              {footerContent.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-8 items-center text-sm text-stone-300 transition hover:text-orange-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  >
                    {pick(link.label, language)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <ColumnTitle>{pick(footerContent.contact, language)}</ColumnTitle>

            <ul className="mt-4 space-y-3.5">
              <ContactRow icon={MapPin}>{address}</ContactRow>

              <ContactRow icon={Clock}>{hours}</ContactRow>

              {whatsappDigits && (
                <ContactRow
                  icon={MessageCircle}
                  href={`https://wa.me/${whatsappDigits}`}
                  external
                >
                  {pick(footerContent.whatsapp, language)}:{' '}
                  <span className="tabular-nums">{phoneLocal}</span>
                </ContactRow>
              )}

              {whatsappDigits && (
                <ContactRow icon={Phone} href={`tel:+${whatsappDigits}`}>
                  {pick(footerContent.call, language)}:{' '}
                  <span className="tabular-nums">{phoneLocal}</span>
                </ContactRow>
              )}

              {bkash && (
                <ContactRow icon={Wallet} href={`tel:${bkash.replace(/\s/g, '')}`}>
                  {pick(footerContent.bkash, language)}:{' '}
                  <span className="tabular-nums">{bkash}</span>
                </ContactRow>
              )}

              {messengerPage && (
                <ContactRow
                  icon={Facebook}
                  href={`https://m.me/${encodeURIComponent(messengerPage)}`}
                  external
                >
                  {t('connectMessenger')}
                </ContactRow>
              )}
            </ul>
          </div>

          {/* Delivery area */}
          <div>
            <ColumnTitle>{pick(deliveryArea.title, language)}</ColumnTitle>

            <ul className="mt-4 space-y-2.5 text-sm leading-6 text-stone-300">
              <li>{pick(deliveryArea.northSouth, language)}</li>
              <li>{pick(deliveryArea.eastWest, language)}</li>
              <li className="font-bold text-orange-200">{pick(deliveryArea.insideFee, language)}</li>
            </ul>

            <p className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-5 text-stone-400">
              {pick(deliveryArea.highRise, language)}
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-stone-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {restaurantName}. {pick(footerContent.rights, language)}
          </p>

          <p className="flex flex-wrap items-center gap-x-1.5">
            <span>{t('designedBy')}</span>
            <a
              href="https://saiful-portfolio-aj18.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-stone-200 transition hover:text-orange-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              Saiful ↗
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
