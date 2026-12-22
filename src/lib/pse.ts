import {
  aggregateQuarterHoursToHourly,
  parseQuarterHours,
  summarizeHourlyDay,
  type DayPrices,
} from './energy';

const PSE_TIMEOUT_MS = 8000;
const staleCache = new Map<string, DayPrices>();

export function polandDateString(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')!.value;
  const m = parts.find((p) => p.type === 'month')!.value;
  const d = parts.find((p) => p.type === 'day')!.value;
  return `${y}-${m}-${d}`;
}

export function polandCurrentHour(): number {
  const h = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  return Number(h) % 24;
}

export async function fetchPseDay(dateStr: string): Promise<DayPrices> {
  const filter = encodeURIComponent(`business_date eq '${dateStr}'`);
  const url = `https://api.raporty.pse.pl/api/rce-pln?$filter=${filter}&$first=100`;

  try {
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(PSE_TIMEOUT_MS),
      next: { revalidate: 900 },
      headers: {
        'User-Agent': 'TaniPradLive/1.0 (public PSE RCE SSR)',
        Accept: 'application/json',
      },
    });

    if (!resp.ok) {
      throw new Error(`PSE API HTTP ${resp.status}`);
    }

    const json = (await resp.json()) as {
      value?: Array<{ period?: string; rce_pln?: number; publication_ts?: string }>;
    };
    const rows = Array.isArray(json.value) ? json.value : [];
    const hourly = aggregateQuarterHoursToHourly(rows);
    const quarters = parseQuarterHours(rows);
    const data: DayPrices = {
      ...summarizeHourlyDay(dateStr, hourly, rows[0]?.publication_ts || null),
      quarters,
    };

    if (data.available) {
      staleCache.set(dateStr, data);
    }
    return data;
  } catch {
    const fallback = staleCache.get(dateStr);
    if (fallback) {
      return { ...fallback, stale: true };
    }
    return {
      date: dateStr,
      available: false,
      hourly: [],
      summary: null,
    };
  }
}

export interface LivePseBundle {
  currentHour: number;
  today: DayPrices;
  tomorrow: DayPrices;
  rollingAvgBrutto: number;
  rollingCheapBrutto: number;
  rollingPeakBrutto: number;
  rollingDaysCount: number;
}

/**
 * Pobiera dzisiejsze i jutrzejsze stawki PSE oraz średnią z ostatnich 7 dni
 * dla bardziej miarodajnych obliczeń rocznych w kalkulatorze.
 */
export async function getLivePseBundle(): Promise<LivePseBundle> {
  const todayStr = polandDateString(0);
  const tomorrowStr = polandDateString(1);
  const pastDates = [-1, -2, -3, -4, -5, -6].map((d) => polandDateString(d));

  const [today, tomorrow, ...pastDays] = await Promise.all([
    fetchPseDay(todayStr),
    fetchPseDay(tomorrowStr),
    ...pastDates.map((d) => fetchPseDay(d)),
  ]);

  const validDays = [today, ...pastDays].filter(
    (d) => d.available && d.summary !== null,
  );

  let rollingAvgBrutto = 0.65;
  let rollingCheapBrutto = 0.35;
  let rollingPeakBrutto = 0.95;

  if (validDays.length > 0) {
    rollingAvgBrutto = Number(
      (
        validDays.reduce((acc, d) => acc + d.summary!.avg_brutto_kwh, 0) /
        validDays.length
      ).toFixed(4),
    );
    rollingCheapBrutto = Number(
      (
        validDays.reduce(
          (acc, d) => acc + (d.summary!.best_3h_window?.avgBrutto ?? d.summary!.avg_brutto_kwh),
          0,
        ) / validDays.length
      ).toFixed(4),
    );
    rollingPeakBrutto = Number(
      (
        validDays.reduce(
          (acc, d) => acc + (d.summary!.worst_3h_window?.avgBrutto ?? d.summary!.avg_brutto_kwh),
          0,
        ) / validDays.length
      ).toFixed(4),
    );
  }

  return {
    currentHour: polandCurrentHour(),
    today,
    tomorrow,
    rollingAvgBrutto,
    rollingCheapBrutto,
    rollingPeakBrutto,
    rollingDaysCount: validDays.length,
  };
}
