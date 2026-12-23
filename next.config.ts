import type { NextConfig } from 'next';

// Nagłówki bezpieczeństwa. Uzasadnienia odstępstw od najciaśniejszej polityki:
//
// - script-src 'unsafe-inline' (produkcja): Next.js 15 (App Router) wstrzykuje
//   inline'owe skrypty z danymi RSC (self.__next_f.push(...)), których treść
//   zmienia się z cenami PSE, więc hash odpada. Nonce wymaga middleware
//   i wymusza renderowanie dynamiczne każdego żądania, co kasuje ISR
//   (revalidate = 900) i statyczną generację podstron SEO — świadomie
//   odłożone na osobną rundę. 'unsafe-eval' NIE jest potrzebne w produkcji
//   i zostało usunięte; wraca tylko w dev (React Refresh / HMR).
//   script-src-attr 'none' domyka inline'owe handlery zdarzeń (onerror= itd.),
//   których React i tak nie używa.
// - style-src 'unsafe-inline': komponenty używają atrybutów style={{...}}
//   (m.in. dynamiczne wysokości słupków wykresu), a wbudowana strona
//   404/błędu Next.js wstrzykuje własny inline'owy <style>.
// - connect-src 'self': klient nie łączy się z niczym zewnętrznym — dane PSE
//   pobiera wyłącznie serwer (src/lib/pse.ts), a nawigacja/prefetch Next.js
//   idzie do tego samego originu. W dev dochodzi ws:/wss: pod HMR.
// - font-src/img-src tylko 'self' (bez data:): next/font/google self-hostuje
//   fonty pod /_next/static, jedyny obraz to /logo.svg; nic nie ładuje
//   zasobów data:/blob: jako obrazów ani fontów.
// - media-src/frame-src 'none': strona nie ma audio/wideo ani iframe'ów.
// - HSTS i upgrade-insecure-requests tylko w produkcji: na http://127.0.0.1
//   w dev byłyby bezużyteczne/szkodliwe. Bez "preload" — wpis na listę
//   preload to praktycznie nieodwracalne zobowiązanie dla wszystkich
//   subdomen i wymaga osobnej decyzji właściciela.
const isDev = process.env.NODE_ENV === 'development';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self'",
  "font-src 'self'",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  // HSTS: 2 lata + subdomeny, bez preload (patrz komentarz wyżej).
  // Przed wdrożeniem upewnij się, że każda subdomena taniprad.pl działa po HTTPS.
  ...(isDev
    ? []
    : [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains',
        },
      ]),
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // frame-ancestors 'none' w CSP robi to samo w nowych przeglądarkach;
  // X-Frame-Options zostaje dla starszych.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Brak popupów/OAuth/iframe'ów, więc izolacja originu jest bezpieczna.
  // COEP celowo pominięte: bez SharedArrayBuffer nic nie daje, a potrafi
  // psuć przyszłe osadzenia zasobów z innych originów.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  {
    key: 'Permissions-Policy',
    // Wyłączone wszystko, czego strona nie używa. Celowo BEZ clipboard-write:
    // przycisk kopiowania podsumowania korzysta z navigator.clipboard.writeText.
    value: [
      'accelerometer=()',
      'autoplay=()',
      'bluetooth=()',
      'browsing-topics=()',
      'camera=()',
      'display-capture=()',
      'encrypted-media=()',
      'fullscreen=()',
      'geolocation=()',
      'gyroscope=()',
      'hid=()',
      'magnetometer=()',
      'microphone=()',
      'midi=()',
      'payment=()',
      'publickey-credentials-get=()',
      'serial=()',
      'usb=()',
      'xr-spatial-tracking=()',
    ].join(', '),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
