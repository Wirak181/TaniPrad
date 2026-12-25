import type { MetadataRoute } from 'next';
import { pageUrl, SEO_ROUTES } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  // Bez lastModified: nie śledzimy daty zmiany treści poszczególnych
  // podstron, a wpisywanie bieżącego czasu przy każdym żądaniu oznaczałoby,
  // że każda strona zmieniła się „przed chwilą”. Fałszywy sygnał jest gorszy
  // niż jego brak; świeżość cen sygnalizuje changeFrequency: 'daily'.
  return [
    {
      url: pageUrl(''),
      changeFrequency: 'daily',
      priority: 1,
    },
    ...Object.keys(SEO_ROUTES).map((slug) => ({
      url: pageUrl(slug),
      changeFrequency: 'daily' as const,
      priority: 0.9,
    })),
    {
      url: pageUrl('porownanie-taryf-dynamicznych'),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: pageUrl('metodologia'),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: pageUrl('polityka-prywatnosci'),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: pageUrl('regulamin'),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];
}
