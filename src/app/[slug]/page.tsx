import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import EnergyDashboard from '@/components/EnergyDashboard';
import { getLivePseBundle } from '@/lib/pse';
import { buildPageJsonLd, buildPageMetadata, SEO_ROUTES } from '@/lib/seo';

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
  return buildPageMetadata(page);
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildPageJsonLd(page)),
        }}
      />
      <EnergyDashboard page={page} bundle={bundle} />
    </>
  );
}
