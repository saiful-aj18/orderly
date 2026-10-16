import './globals.css';
import { Analytics } from '@vercel/analytics/next';

import StoreProvider from '@/components/StoreProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Orderly Kitchen | Fresh food, easy ordering',
  description:
    'Explore the menu and send your food order directly through WhatsApp.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <Header />
          {children}
          <Footer />
        </StoreProvider>

        <Analytics />
      </body>
    </html>
  );
}
