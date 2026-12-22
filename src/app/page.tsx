import type { Metadata } from 'next';
import EnergyDashboard from '@/components/EnergyDashboard';
import { getLivePseBundle } from '@/lib/pse';
import { FAQ_ITEMS, HOME_SEO } from '@/lib/seo';

export const revalidate = 900;

export const metadata: Metadata = {
  title: HOME_SEO.title,
  description: HOME_SEO.description,
};

export default async function HomePage() {
  const bundle = await getLivePseBundle();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: 'TaniPrąd.pl',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        description: HOME_SEO.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EnergyDashboard page={HOME_SEO} bundle={bundle} />
    </>
  );
}
