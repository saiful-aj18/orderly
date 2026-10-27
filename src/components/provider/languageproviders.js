'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { translations } from '@/lib/translations';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'orderly-language';

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const savedLanguage = localStorage.getItem(STORAGE_KEY);

      if (savedLanguage === 'bn' || savedLanguage === 'en') {
        setLanguageState(savedLanguage);
      }
    } catch {
      // Continue with English if browser storage is unavailable.
    } finally {
      setReady(true);
    }
  }, []);

  const setLanguage = useCallback((nextLanguage) => {
    if (nextLanguage !== 'bn' && nextLanguage !== 'en') return;

    setLanguageState(nextLanguage);

    try {
      localStorage.setItem(STORAGE_KEY, nextLanguage);
    } catch {
      // The language still changes for the current session.
    }

    document.documentElement.lang = nextLanguage;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // t('key')  or  t('key', { name: 'Burger' }) for {name} placeholders.
  const t = useCallback(
    (key, vars) => {
      const text =
        translations[language]?.[key] ?? translations.en[key] ?? key;

      if (!vars) return text;

      return text.replace(/\{(\w+)\}/g, (match, name) =>
        vars[name] !== undefined ? String(vars[name]) : match
      );
    },
    [language]
  );

  // Prices / counts: Bangla digits in Bangla mode, same as before in English.
  const formatNumber = useCallback(
    (value) =>
      Number(value || 0).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-BD'),
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t, ready, formatNumber }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      'useLanguage must be used inside LanguageProvider.'
    );
  }

  return context;
}
