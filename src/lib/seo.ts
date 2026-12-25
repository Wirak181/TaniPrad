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
  const ogImageUrl = `${SITE_URL}/opengraph-image`;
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
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: 'TaniPrąd.pl — Ceny prądu PSE na żywo',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: page.title,
      description: page.description,
      images: [ogImageUrl],
    },
  };
}

export interface StaticDocSeoConfig {
  slug: string;
  title: string;
  description: string;
  h1: string;
}

/** Metadane dla statycznych stron informacyjnych i prawnych. */
export function buildStaticDocMetadata(config: StaticDocSeoConfig): Metadata {
  const url = pageUrl(config.slug);
  const ogImageUrl = `${SITE_URL}/opengraph-image`;
  return {
    title: config.title,
    description: config.description,
    alternates: { canonical: url },
    openGraph: {
      title: config.title,
      description: config.description,
      url,
      siteName: 'TaniPrąd.pl',
      locale: 'pl_PL',
      type: 'website',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: 'TaniPrąd.pl — Ceny prądu PSE na żywo',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: config.title,
      description: config.description,
      images: [ogImageUrl],
    },
  };
}

/** Dane strukturalne JSON-LD dla statycznych stron informacyjnych i prawnych. */
export function buildStaticDocJsonLd(
  config: StaticDocSeoConfig,
): Record<string, unknown> {
  const url = pageUrl(config.slug);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        url: SITE_URL,
        name: 'TaniPrąd.pl',
        inLanguage: 'pl-PL',
      },
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: config.title,
        description: config.description,
        inLanguage: 'pl-PL',
        isPartOf: { '@id': `${SITE_URL}#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Strona główna',
            item: SITE_URL,
          },
          { '@type': 'ListItem', position: 2, name: config.h1, item: url },
        ],
      },
    ],
  };
}

/**
 * Dane strukturalne strony. FAQPage dodajemy wyłącznie na stronach, na których
 * sekcja „Najczęstsze pytania” jest renderowana bezpośrednio w pierwszym widoku
 * SSR (today, planner, map).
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
  const hasVisibleFaq =
    page.defaultTab === 'today' ||
    page.defaultTab === 'planner' ||
    page.defaultTab === 'map';
  const faqNode = hasVisibleFaq
    ? {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: 'pl-PL',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      }
    : null;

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
        ...(faqNode ? [faqNode] : []),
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
      ...(faqNode ? [faqNode] : []),
    ],
  };
}

export type DashboardTab = 'today' | 'planner' | 'bess_pv' | 'ev' | 'bills' | 'map';

export const TAB_TO_PATH: Record<DashboardTab, string> = {
  today: '/',
  planner: '/kalkulator-zuzycia-pradu',
  bess_pv: '/kalkulator-magazynu-energii',
  ev: '/ladowanie-auta-elektrycznego',
  bills: '/moje-rachunki',
  map: '/?widok=operatorzy',
};

export function resolveTabFromLocation(
  pathname: string,
  search: string,
  fallback: DashboardTab,
): DashboardTab {
  if (search) {
    const params = new URLSearchParams(search);
    if (params.get('widok') === 'operatorzy') return 'map';
  }
  const slug = pathname.replace(/^\/+|\/+$/g, '');
  if (!slug) return 'today';
  const matched = SEO_ROUTES[slug];
  return matched ? matched.defaultTab : fallback;
}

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
  h1: 'Ceny prądu na dziś i jutro',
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
  'kalkulator-zuzycia-pradu': {
    slug: 'kalkulator-zuzycia-pradu',
    title: 'Kalkulator zużycia prądu w domu — ile kWh i zł zużywają urządzenia',
    description:
      'Sprawdź bez rejestracji, które urządzenia w domu zużywają najwięcej prądu. Policz koszt lodówki, pralki, płyty indukcyjnej i bojlera w taryfie G11, G12w i dynamicznej.',
    h1: 'Kalkulator zużycia prądu w domu',
    subtitle:
      'Wybierz swoje sprzęty, sprawdź udział w miesięcznym rachunku i zobacz, czy zmiana godzin lub taryfy realnie się opłaca.',
    defaultOperator: 'tauron',
    defaultTab: 'planner',
  },
};

export const FAQ_ITEMS = [
  {
    q: 'Skąd pochodzą ceny prądu widoczne na tej stronie?',
    a: 'Wszystkie stawki są pobierane automatycznie z oficjalnego, publicznego systemu Polskich Sieci Elektroenergetycznych (PSE — Rynkowa Cena Energii RCE). Dane na kolejny dzień pojawiają się codziennie między 13:30 a 14:30.',
  },
  {
    q: 'Czy godziny z wykresu zmieniają mój rachunek w obecnej taryfie G11?',
    a: 'Nie. W najpopularniejszej w Polsce taryfie G11 płacisz stałą stawkę za każdą kWh przez całą dobę, niezależnie od godziny włączenia pralki czy zmywarki. Godziny z wykresu obniżają rachunek w taryfie dynamicznej oraz wpływają na stawkę sprzedaży energii z fotowoltaiki w systemie net-billing.',
  },
  {
    q: 'G12, G12w czy taryfa dynamiczna — co wybrać bez magazynu energii?',
    a: 'Dla większości domów i mieszkań bez magazynu energii oraz automatyki domowej bezpieczniejszą i często tańszą opcją niż taryfa dynamiczna jest dwustrefowa taryfa G12 (noce i 13:00–15:00) lub G12w (dodatkowo całe weekendy i święta ustawowe). Taryfa dynamiczna wymaga aktywnego przesuwania dużego zużycia i akceptacji okresowych skoków cen giełdowych.',
  },
  {
    q: 'Czy cena na wykresie to pełny koszt prądu na fakturze?',
    a: 'Nie — domyślnie w trybie „Pełna cena (z przesyłem)” doliczamy zmienną opłatę dystrybucyjną operatora (ok. 0,39–0,46 zł/kWh) oraz orientacyjną marżę sprzedawcy. Na fakturze występują jednak także opłaty stałe niezależne od godziny zużycia.',
  },
  {
    q: 'Co to są opłaty stałe i dlaczego nie zmniejszę ich zmianą godziny?',
    a: 'To comiesięczne pozycje wynikające z posiadania przyłącza i umowy: opłata abonamentowa, sieciowa stała oraz progowa opłata mocowa URE (zwykle łącznie ok. 18–50 zł brutto miesięcznie, zależnie od przyłącza 1- lub 3-fazowego i progu zużycia). Płacisz je niezależnie od tego, o której godzinie korzystasz z urządzeń.',
  },
  {
    q: 'Czy potrzebuję specjalnego licznika zdalnego odczytu (LZO) i co jeśli wynajmuję mieszkanie?',
    a: 'Tak — umowę z ceną dynamiczną można zawrzeć wyłącznie przy posiadaniu licznika zdalnego odczytu (LZO). Możesz to sprawdzić na obudowie licznika lub w portalu operatora (np. Tauron eLicznik, Energa Mój Licznik, eBOK PGE/Enea). Bez LZO możesz wybrać taryfę G12 lub G12w. Przy wynajmie zmianę taryfy lub wymianę licznika trzeba uzgodnić z właścicielem lokalu (lub przepisać umowę na siebie).',
  },
  {
    q: 'Mieszkam w bloku i obowiązuje cisza nocna — czy opłaca się cokolwiek przesuwać?',
    a: 'W bloku nie musisz włączać głośnej pralki ani suszarki o 02:00 w nocy. W taryfie G12/G12w tańsza strefa działa także w dzień między 13:00 a 15:00 oraz przez całe weekendy i święta (w G12w). Przy małym zużyciu poniżej 1 200–1 500 kWh/rok różnica względem G11 bywa jednak niewielka.',
  },
  {
    q: 'Mam fotowoltaikę sprzed kwietnia 2022 r. (net-metering) — czy zmieniać system na net-billing?',
    a: 'W starym systemie opustów (net-metering) odbierasz z sieci 0,8 kWh (do 10 kWp) lub 0,7 kWh (powyżej 10 kWp) za każdą oddaną kWh. Przejście na net-billing lub taryfę dynamiczną oznacza trwałą i nieodwracalną utratę opustów — w zdecydowanej większości przypadków jest to nieopłacalne bez dużego magazynu energii.',
  },
  {
    q: 'Krótki słowniczek pojęć (RCE, OSD, LZO, BESS, LFP, netto/brutto)',
    a: 'RCE to rynkowa cena energii elektrycznej publikowana przez PSE. OSD to lokalny operator sieci (Tauron, PGE, Enea, Energa, E.ON/Stoen), który odpowiada za kable i licznik. LZO to licznik zdalnego odczytu wysyłający dane co 15 min. BESS to domowy magazyn energii, a LFP to rodzaj trwałych ogniw litowo-żelazowo-fosforanowych. Cena netto nie zawiera 23% VAT (używana m.in. przy wycenie sprzedaży z PV), a brutto zawiera VAT.',
  },
];
