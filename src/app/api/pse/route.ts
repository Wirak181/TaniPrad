import { NextResponse } from 'next/server';
import { getLivePseBundle } from '@/lib/pse';

export const dynamic = 'force-dynamic';

export async function GET() {
  const bundle = await getLivePseBundle({ live: true });

  let cacheControl = 'public, max-age=120, s-maxage=600, stale-while-revalidate=900';
  if (!bundle.today.available || bundle.today.stale) {
    cacheControl = 'public, max-age=30, s-maxage=60, stale-while-revalidate=120';
  } else if (
    !bundle.tomorrow.available &&
    bundle.currentHour >= 13 &&
    bundle.currentHour <= 15
  ) {
    cacheControl = 'public, max-age=60, s-maxage=120, stale-while-revalidate=180';
  }

  return NextResponse.json(bundle, {
    headers: {
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
