'use client';

/**
 * File: src/components/LanguageSwitcher.js
 * One-tap English <-> Bangla toggle. Pass extra classes via `className`.
 */
import { useLanguage } from '@/components/provider/languageproviders';

export default function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage, t } = useLanguage();

  const nextLanguage = language === 'bn' ? 'en' : 'bn';

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={t('selectLanguage')}
      title={t('selectLanguage')}
      lang={nextLanguage}
      className={`inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/70 font-bold text-stone-900 transition duration-200 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
      <span>{t('switchLanguage')}</span>
    </button>
  );
}
