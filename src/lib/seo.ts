import type { Metadata } from 'next';
import type { OperatorId } from './energy';

/**
 * Adres produkcyjny serwisu. Domyślna domena wynika z dotychczasowych
 * fallbacków w sitemap.ts i robots.ts oraz nazwy serwisu w README/AGENTS;
 * zmienna SITE_URL pozwala nadpisać ją np. na środowisku testowym.
 * Jedno źródło prawdy dla canonical, Open Graph, sitemap i robots.
 */
export const SITE_URL = (process.env.SITE_URL || 'https://taniprad.pl').replace(
  /\/+$/,
  '',
);

/** Kanoniczny adres strony (strona główna bez końcowego ukośnika, jak w sitemap). */
export function pageUrl(slug: string): string {
  return slug ? `${SITE_URL}/${slug}` : SITE_URL;
}

/** Metadane strony: tytuł, opis, canonical, Open Graph i karta Twittera. */
export function buildPageMetadata(page: SeoPageConfig): Metadata {
  const url = pageUrl(page.slug);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: url },
    openGraph: {
      title: page.title,
      description: page.description,
      url,
      siteName: 'TaniPrąd.pl',
      locale: 'pl_PL',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title: page.title,
      description: page.description,
    },
  };
}

/**
 * Dane strukturalne strony. FAQ celowo nie jest tu opisywane jako FAQPage:
 * sekcja „Najczęstsze pytania” pokazuje się dopiero po przełączeniu zakładki
 * dashboardu na „Planer domu” albo „Operatorzy i Mapa”, więc nie jest treścią
 * widoczną przy wejściu na stronę główną ani żadną podstronę SEO.
 */
export function buildPageJsonLd(page: SeoPageConfig): Record<string, unknown> {
  const url = pageUrl(page.slug);
  const website = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}#website`,
    url: SITE_URL,
    name: 'TaniPrąd.pl',
    inLanguage: 'pl-PL',
  };
  const webPage = {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: 'pl-PL',
    isPartOf: { '@id': `${SITE_URL}#website` },
  };

  if (!page.slug) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        website,
        webPage,
        {
          '@type': 'WebApplication',
          '@id': `${SITE_URL}#application`,
          url: SITE_URL,
          name: 'TaniPrąd.pl',
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Web',
          inLanguage: 'pl-PL',
          description: page.description,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
        },
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      website,
      webPage,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Strona główna',
            item: SITE_URL,
          },
          { '@type': 'ListItem', position: 2, name: page.h1, item: url },
        ],
      },
    ],
  };
}

export type DashboardTab = 'today' | 'planner' | 'bess_pv' | 'ev' | 'bills' | 'map';

export interface SeoPageConfig {
  slug: string;
  title: string;
  description: string;
  h1: string;
  subtitle: string;
  defaultOperator: OperatorId;
  defaultTab: DashboardTab;
}

export const HOME_SEO: SeoPageConfig = {
  slug: '',
  title: 'TaniPrąd.pl — Ceny prądu na żywo (PSE) i kalkulator oszczędności',
  description:
    'Sprawdź aktualne godzinowe ceny prądu w Polsce na dziś i jutro. Zobacz, kiedy najtaniej włączyć pralkę, zmywarkę, ładować auto elektryczne lub magazyn energii.',
  h1: 'Sprawdź, kiedy prąd jest dziś najtańszy',
  subtitle:
    'Oficjalne stawki godzinowe Polskich Sieci Elektroenergetycznych (PSE) na dziś i jutro. Czytelnie, bez rejestracji i bez podawania numeru telefonu.',
  defaultOperator: 'tauron',
  defaultTab: 'today',
};

export const SEO_ROUTES: Record<string, SeoPageConfig> = {
  'taryfa-dynamiczna-tauron': {
    slug: 'taryfa-dynamiczna-tauron',
    title: 'Taryfa dynamiczna Tauron — ceny prądu dziś i kalkulator oszczędności',
    description:
      'Kalkulator taryfy dynamicznej Tauron na żywych cenach PSE (RCE). Porównaj rachunek w taryfie G11 z cenami godzinowymi bez rejestracji.',
    h1: 'Taryfa dynamiczna Tauron — aktualne ceny i kalkulator',
    subtitle:
      'Porównanie stałej taryfy G11 w Tauronie z cenami godzinowymi PSE (RCE) oraz wyliczenie oszczędności z magazynem energii i autem elektrycznym.',
    defaultOperator: 'tauron',
    defaultTab: 'today',
  },
  'taryfa-dynamiczna-pge': {
    slug: 'taryfa-dynamiczna-pge',
    title: 'Taryfa dynamiczna PGE — ceny prądu dziś i kalkulator oszczędności',
    description:
      'Kalkulator taryfy dynamicznej PGE na oficjalnych stawkach PSE (RCE). Sprawdź, kiedy prąd jest najtańszy i ile zaoszczędzisz rocznie.',
    h1: 'Taryfa dynamiczna PGE — aktualne ceny i kalkulator',
    subtitle:
      'Zestawienie kosztów w taryfie G11 PGE oraz w taryfie dynamicznej na podstawie realnych stawek godzinowych PSE z ostatnich dni.',
    defaultOperator: 'pge',
    defaultTab: 'today',
  },
  'taryfa-dynamiczna-enea': {
    slug: 'taryfa-dynamiczna-enea',
    title: 'Taryfa dynamiczna Enea — ceny prądu dziś i kalkulator oszczędności',
    description:
      'Bezpłatny kalkulator taryfy dynamicznej Enea oparty na danych PSE. Sprawdź najtańsze godziny dziś i jutro bez podawania numeru telefonu.',
    h1: 'Taryfa dynamiczna Enea — aktualne ceny i kalkulator',
    subtitle:
      'Policz w kilka sekund, czy taryfa dynamiczna w Enea opłaca się przy zużyciu prądu w Twoim domu.',
    defaultOperator: 'enea',
    defaultTab: 'today',
  },
  'taryfa-dynamiczna-energa': {
    slug: 'taryfa-dynamiczna-energa',
    title: 'Taryfa dynamiczna Energa — ceny prądu dziś i kalkulator oszczędności',
    description:
      'Aktualne ceny godzinowe i kalkulator taryfy dynamicznej Energa. Porównanie z G11, opłacalność magazynu energii i koszt ładowania EV.',
    h1: 'Taryfa dynamiczna Energa — aktualne ceny i kalkulator',
    subtitle:
      'Sprawdź, ile możesz zaoszczędzić w Energa dzięki przesunięciu zużycia prądu na najtańsze godziny doby.',
    defaultOperator: 'energa',
    defaultTab: 'today',
  },
  'taryfa-dynamiczna-eon': {
    slug: 'taryfa-dynamiczna-eon',
    title: 'Taryfa dynamiczna E.ON Warszawa — ceny prądu dziś i kalkulator',
    description:
      'Kalkulator taryfy dynamicznej E.ON na żywych stawkach PSE (RCE). Sprawdź najtańsze godziny ładowania auta i pracy urządzeń w Warszawie.',
    h1: 'Taryfa dynamiczna E.ON — aktualne ceny i kalkulator',
    subtitle:
      'Porównanie stałej taryfy G11 w E.ON z cenami godzinowymi PSE dla domów, mieszkań i kierowców aut elektrycznych.',
    defaultOperator: 'eon',
    defaultTab: 'today',
  },
  'kalkulator-magazynu-energii': {
    slug: 'kalkulator-magazynu-energii',
    title: 'Kalkulator opłacalności magazynu energii (BESS) — zwrot z arbitrażu',
    description:
      'Policz bez podawania telefonu, po ilu latach zwraca się magazyn energii 10 kWh lub 15 kWh w taryfie dynamicznej na prawdziwych stawkach PSE.',
    h1: 'Kalkulator opłacalności magazynu energii',
    subtitle:
      'Rzetelne wyliczenie na prawdziwych cenach PSE z ostatnich dni: ile zarabia bateria, ładując się w najtańszych godzinach i oddając prąd w szczycie.',
    defaultOperator: 'tauron',
    defaultTab: 'bess_pv',
  },
  'ladowanie-auta-elektrycznego': {
    slug: 'ladowanie-auta-elektrycznego',
    title: 'Koszt ładowania auta elektrycznego w domu (ceny PSE na żywo)',
    description:
      'Sprawdź ile kosztuje 100 km autem elektrycznym przy ładowaniu w najtańszych godzinach doby w Polsce. Aktualne ceny PSE na dziś i jutro.',
    h1: 'Kiedy najtaniej naładować auto elektryczne w domu?',
    subtitle:
      'Automatyczne wskazanie najtańszego okna ładowania w Polsce oraz porównanie kosztu 100 km w domu względem benzyny.',
    defaultOperator: 'tauron',
    defaultTab: 'ev',
  },
  'moje-rachunki': {
    slug: 'moje-rachunki',
    title: 'Moje rachunki za prąd — prywatny dziennik i analiza kosztów',
    description:
      'Zapisuj swoje rachunki za prąd lokalnie w przeglądarce bez logowania i danych osobowych. Sprawdź realną stawkę za kWh, trend zużycia i porównanie z G11.',
    h1: 'Moje rachunki za prąd — prywatna analiza',
    subtitle:
      'Zestawienie Twoich faktur zapisywane wyłącznie w pamięci tej przeglądarki. Zero logowania, zero chmury i pełna prywatność.',
    defaultOperator: 'tauron',
    defaultTab: 'bills',
  },
};

export const FAQ_ITEMS = [
  {
    q: 'Skąd pochodzą ceny prądu widoczne na tej stronie?',
    a: 'Wszystkie stawki są pobierane automatycznie z oficjalnego, publicznego systemu Polskich Sieci Elektroenergetycznych (PSE — Rynkowa Cena Energii RCE). Dane na kolejny dzień pojawiają się codziennie między 13:30 a 14:30.',
  },
  {
    q: 'Czy cena na wykresie to pełny koszt prądu na fakturze?',
    a: 'Na wykresie widoczna jest rynkowa cena samej energii elektrycznej (RCE). Na fakturze od operatora (np. Tauron, PGE, Enea) doliczana jest opłata dystrybucyjna ok. 0,39–0,46 zł/kWh oraz marża sprzedawcy — nasz kalkulator oraz planer urządzeń automatycznie je uwzględniają.',
  },
  {
    q: 'Dla kogo taryfa dynamiczna opłaca się najbardziej?',
    a: 'Najwięcej zyskują gospodarstwa, które mogą przesuwać większe zużycie na najtańsze godziny doby — przede wszystkim właściciele fotowoltaiki z magazynem energii (BESS), pomp ciepła z buforem oraz aut elektrycznych ładowanych w domu.',
  },
];
