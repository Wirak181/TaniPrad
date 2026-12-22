import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import EnergyDashboard from '@/components/EnergyDashboard';
import { getLivePseBundle } from '@/lib/pse';
import { FAQ_ITEMS, SEO_ROUTES } from '@/lib/seo';

export const revalidate = 900;

export function generateStaticParams() {
  return Object.keys(SEO_ROUTES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = SEO_ROUTES[slug];
  if (!page) {
    return { title: 'Nie znaleziono strony — TaniPrąd.pl' };
  }
  return {
    title: page.title,
    description: page.description,
  };
}

export default async function SeoSubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = SEO_ROUTES[slug];
  if (!page) {
    notFound();
  }

  const bundle = await getLivePseBundle();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EnergyDashboard page={page} bundle={bundle} />
    </>
  );
}
