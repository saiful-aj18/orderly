import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { Noto_Sans_Bengali } from 'next/font/google';

import { LanguageProvider } from '@/components/provider/languageproviders';
import StoreProvider from '@/components/StoreProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import LazyAIChatWidget from '@/components/LazyAIChatWidget';

// Bangla-capable font (Arial has no Bangla letters).
const bengaliFont = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  display: 'swap',
  variable: '--font-bengali',
});

export const metadata = {
  title: 'Orderly Kitchen | Fresh food, easy ordering',
  description:
    'Explore the menu and send your food order directly through WhatsApp.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={bengaliFont.variable}>
      <body>
        <LanguageProvider>
          <StoreProvider>
            <Header />
            {children}
            <Footer />
            <LazyAIChatWidget />
          </StoreProvider>
        </LanguageProvider>

        <Analytics />
      </body>
    </html>
  );
}
