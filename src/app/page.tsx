import type { Metadata } from 'next';
import EnergyDashboard from '@/components/EnergyDashboard';
import { getLivePseBundle } from '@/lib/pse';
import { buildPageJsonLd, buildPageMetadata, HOME_SEO } from '@/lib/seo';

export const revalidate = 900;

export const metadata: Metadata = buildPageMetadata(HOME_SEO);

export default async function HomePage() {
  const bundle = await getLivePseBundle();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildPageJsonLd(HOME_SEO)),
        }}
      />
      <EnergyDashboard page={HOME_SEO} bundle={bundle} />
    </>
  );
}
