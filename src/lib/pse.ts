import {
  aggregateQuarterHoursToHourly,
  parseQuarterHours,
  summarizeHourlyDay,
  type DayPrices,
} from './energy';

const PSE_TIMEOUT_MS = 8000;

// Cache ostatnich poprawnych odpowiedzi na wypadek awarii PSE. Ograniczony
// rozmiarem (LRU): proces SSR żyje długo, a bez limitu mapa rosłaby o jeden
// wpis dziennie bez końca. 14 wpisów pokrywa dziś/jutro i okno 7 dni.
const STALE_CACHE_MAX_ENTRIES = 14;
const staleCache = new Map<string, DayPrices>();
const liveDayCache = new Map<string, { data: DayPrices; expiresAt: number }>();
const inFlightDayRequests = new Map<string, Promise<DayPrices>>();

function rememberInLiveCache(
  dateStr: string,
  data: DayPrices,
  ttlMs: number,
): void {
  liveDayCache.delete(dateStr);
  liveDayCache.set(dateStr, { data, expiresAt: Date.now() + ttlMs });
  while (liveDayCache.size > STALE_CACHE_MAX_ENTRIES) {
    const oldest = liveDayCache.keys().next().value;
    if (oldest === undefined) break;
    liveDayCache.delete(oldest);
  }
}

function rememberInStaleCache(dateStr: string, data: DayPrices): void {
  // Ponowny zapis odświeża pozycję w kolejności LRU (Map trzyma kolejność
  // wstawiania, najstarszy wpis jest pierwszy).
  staleCache.delete(dateStr);
  staleCache.set(dateStr, data);
  while (staleCache.size > STALE_CACHE_MAX_ENTRIES) {
    const oldest = staleCache.keys().next().value;
    if (oldest === undefined) break;
    staleCache.delete(oldest);
  }
}

function staleFallback(dateStr: string): DayPrices | null {
  const fallback = staleCache.get(dateStr);
  if (!fallback) return null;
  rememberInStaleCache(dateStr, fallback); // użycie też odświeża LRU
  // stale: true pozwala UI jawnie oznaczyć dane jako ostatnie znane,
  // zamiast pokazywać je jak świeże.
  return { ...fallback, stale: true };
}

/**
 * Data kalendarzowa w strefie Europe/Warsaw przesunięta o offsetDays.
 * Najpierw ustalamy dzisiejszą datę warszawską, a dopiero potem dodajemy
 * dni w UTC — przesuwanie daty w strefie serwera przed formatowaniem
 * warszawskim dawało błędny dzień przy serwerze w UTC/DST i okolicy północy.
 * Parametr now służy testom; wywołania produkcyjne go nie podają.
 */
export function polandDateString(offsetDays = 0, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === 'year')!.value);
  const m = Number(parts.find((p) => p.type === 'month')!.value);
  const d = Number(parts.find((p) => p.type === 'day')!.value);
  const shifted = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return shifted.toISOString().slice(0, 10);
}

export function polandCurrentHour(now: Date = new Date()): number {
  const h = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    hour: '2-digit',
    hour12: false,
  }).format(now);
  return Number(h) % 24;
}

export interface FetchPseDayOptions {
  live?: boolean;
  todayStr?: string;
}

function getLiveTtlMs(
  dateStr: string,
  todayStr: string,
  available: boolean,
): number {
  if (dateStr > todayStr) {
    return available ? 900_000 : 120_000;
  }
  if (dateStr === todayStr) {
    return available ? 900_000 : 120_000;
  }
  return available ? 3_600_000 : 300_000;
}

export async function fetchPseDay(
  dateStr: string,
  options?: FetchPseDayOptions,
): Promise<DayPrices> {
  const isLive = Boolean(options?.live);
  const todayStr = options?.todayStr ?? polandDateString(0);

  if (isLive) {
    const cached = liveDayCache.get(dateStr);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    const existing = inFlightDayRequests.get(dateStr);
    if (existing) return existing;
  }

  const runFetch = async (): Promise<DayPrices> => {
    const filter = encodeURIComponent(`business_date eq '${dateStr}'`);
    const url = `https://api.raporty.pse.pl/api/rce-pln?$filter=${filter}&$first=100`;

    try {
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(PSE_TIMEOUT_MS),
        ...(isLive ? { cache: 'no-store' as const } : { next: { revalidate: 900 } }),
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
        rememberInStaleCache(dateStr, data);
        if (isLive) {
          rememberInLiveCache(
            dateStr,
            data,
            getLiveTtlMs(dateStr, todayStr, true),
          );
        }
        return data;
      }

      const fallback =
        staleFallback(dateStr) ?? {
          date: dateStr,
          available: false,
          stale: false,
          hourly: [],
          summary: null,
        };
      if (isLive) {
        rememberInLiveCache(
          dateStr,
          fallback,
          getLiveTtlMs(dateStr, todayStr, false),
        );
      }
      return fallback;
    } catch {
      return (
        staleFallback(dateStr) ?? {
          date: dateStr,
          available: false,
          stale: false,
          hourly: [],
          summary: null,
        }
      );
    }
  };

  if (!isLive) {
    return runFetch();
  }

  const promise = runFetch().finally(() => {
    inFlightDayRequests.delete(dateStr);
  });
  inFlightDayRequests.set(dateStr, promise);
  return promise;
}
export interface LivePseBundle {
  currentHour: number;
  today: DayPrices;
  tomorrow: DayPrices;
  rollingAvgBrutto: number;
  rollingCheapBrutto: number;
  rollingPeakBrutto: number;
  rollingDaysCount: number;
  fetchedAt?: string;
}

/**
 * Pobiera dzisiejsze i jutrzejsze stawki PSE oraz średnią z ostatnich 7 dni
 * dla bardziej miarodajnych obliczeń rocznych w kalkulatorze.
 */
export async function getLivePseBundle(options?: {
  live?: boolean;
}): Promise<LivePseBundle> {
  const isLive = Boolean(options?.live);
  const todayStr = polandDateString(0);
  const tomorrowStr = polandDateString(1);
  const pastDates = [-1, -2, -3, -4, -5, -6].map((d) => polandDateString(d));
  const fetchOpts = isLive ? { live: true, todayStr } : undefined;

  const [today, tomorrow, ...pastDays] = await Promise.all([
    fetchPseDay(todayStr, fetchOpts),
    fetchPseDay(tomorrowStr, fetchOpts),
    ...pastDates.map((d) => fetchPseDay(d, fetchOpts)),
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
    fetchedAt: new Date().toISOString(),
  };
}
