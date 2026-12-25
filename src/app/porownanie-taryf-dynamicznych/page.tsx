import type { Metadata } from 'next';
import { DynamicOffersPageClient } from '@/components/DynamicOffersPageClient';
import { StaticDocLayout } from '@/components/StaticDocLayout';
import {
  SITE_URL,
  buildStaticDocMetadata,
  pageUrl,
  type StaticDocSeoConfig,
} from '@/lib/seo';

const PAGE_CONFIG: StaticDocSeoConfig = {
  slug: 'porownanie-taryf-dynamicznych',
  title:
    'Porównanie taryf dynamicznych 2026 — marże i opłaty handlowe w Polsce',
  description:
    'Niezależne zestawienie 6 sprzedawców taryf dynamicznych w Polsce (Tauron, Pstryk, Enea, Energa, PGE, E.ON). Porównaj marżę za kWh, opłatę handlową i koszt vs G11.',
  h1: 'Porównanie taryf dynamicznych w Polsce (2026)',
};

const COMPARE_FAQ = [
  {
    q: 'Która taryfa dynamiczna jest najtańsza bez dużego zużycia?',
    a: 'Przy małym i średnim zużyciu najlepiej wypadają oferty bez stałej opłaty handlowej (np. Tauron w kolejnych i pierwszym roku oraz Pstryk po amortyzacji opłaty aktywacyjnej). Wysoki abonament miesięczny szybko przewyższa oszczędność na niższej marży.',
  },
  {
    q: 'Czy ranking ofert jest zależny od współpracy partnerskiej?',
    a: 'Nie. Kolejność ofert jest zawsze ustalana wyłącznie matematycznie — rosnąco według łącznego rocznego narzutu sprzedawcy (marża + opłata handlowa + opcjonalna opłata aktywacyjna). Ewentualne linki partnerskie są zawsze jawnie oznaczone.',
  },
  {
    q: 'Czy przy zmianie sprzedawcy na taryfę dynamiczną zmienia się dystrybucja?',
    a: 'Nie. Za kable, licznik i przesył nadal odpowiada lokalny operator sieci dystrybucyjnej (OSD: Tauron, PGE, Enea, Energa lub E.ON/Stoen), a taryfa dynamiczna dotyczy wyłącznie kosztu samej energii czynnej.',
  },
  {
    q: 'Czy opłaca się przejść na taryfę dynamiczną bez magazynu energii?',
    a: 'Dla mieszkań i domów bez automatyki lub magazynu energii bezpieczniejszą alternatywą bywa taryfa dwustrefowa G12 lub G12w. Taryfa dynamiczna najwięcej zyskuje przy ładowaniu auta elektrycznego, pracy pompy ciepła lub magazynie energii.',
  },
];

export const metadata: Metadata = buildStaticDocMetadata(PAGE_CONFIG);

function buildCompareJsonLd() {
  const url = pageUrl(PAGE_CONFIG.slug);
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
        name: PAGE_CONFIG.title,
        description: PAGE_CONFIG.description,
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
          { '@type': 'ListItem', position: 2, name: PAGE_CONFIG.h1, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: 'pl-PL',
        mainEntity: COMPARE_FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };
}

export default function PorownanieTaryfDynamicznychPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildCompareJsonLd()),
        }}
      />
      <StaticDocLayout
        breadcrumbLabel="Porównanie taryf dynamicznych"
        title={PAGE_CONFIG.h1}
        lead="Porównaj realne marże do ceny giełdowej PSE/TGE, opłaty handlowe i jednorazowe koszty aktywacji u 6 największych sprzedawców w Polsce — bez rejestracji i bez podawania telefonu."
        meta="Ostatnia weryfikacja cenników (e-faktura): grudzień 2026"
      >
        <DynamicOffersPageClient />

        <section className="doc-section">
          <h2 className="doc-h2">Najczęstsze pytania o porównanie ofert</h2>
          {COMPARE_FAQ.map((item) => (
            <div key={item.q} className="doc-callout">
              <strong>{item.q}</strong>
              <p className="doc-p" style={{ marginTop: '0.375rem' }}>
                {item.a}
              </p>
            </div>
          ))}
        </section>
      </StaticDocLayout>
    </>
  );
}
