import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

const fontScaleInitScript = `try{var s=localStorage.getItem('taniprad_font_scale_v1');if(s==='large'){document.documentElement.classList.add('large-font');}else if(s==='xlarge'){document.documentElement.classList.add('xlarge-font');}var a=localStorage.getItem('taniprad_appliance_audit_v2');if(a&&a.indexOf('"completedWizard":true')!==-1){document.documentElement.dataset.auditSaved='1';}}catch(e){}`;

export const viewport: Viewport = {
  themeColor: '#0B2545',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'TaniPrąd.pl — Ceny prądu na żywo (PSE) i kalkulator oszczędności',
  description:
    'Oficjalne godzinowe ceny prądu PSE (RCE) w Polsce na dziś i jutro. Kalkulator taryfy dynamicznej, magazynu energii i ładowania auta elektrycznego.',
  icons: {
    icon: '/logo.svg',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pl"
      className={`${plexSans.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: fontScaleInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
