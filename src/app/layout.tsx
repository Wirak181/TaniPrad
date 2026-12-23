import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'TaniPrąd.pl — Ceny prądu na żywo (PSE) i kalkulator oszczędności',
  description:
    'Oficjalne godzinowe ceny prądu PSE (RCE) w Polsce na dziś i jutro. Kalkulator taryfy dynamicznej, magazynu energii i ładowania auta elektrycznego.',
  icons: {
    icon: '/logo.svg',
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className={jakarta.variable}>
      <body>{children}</body>
    </html>
  );
}
