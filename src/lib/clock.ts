import type { HourlyPrice, PriceWindow, QuarterHourPrice } from './energy';
import type { LivePseBundle } from './pse';

export interface PolandClockSnapshot {
  /** 'YYYY-MM-DD' w strefie Europe/Warsaw */
  dateStr: string;
  /** 0..23 */
  hour: number;
  /** 0..59 */
  minute: number;
  /** 0..59 */
  second: number;
  /** 0..3 */
  quarter: 0 | 1 | 2 | 3;
  /** Postęp w bieżącej godzinie [0, 1) */
  hourProgress: number;
  /** Postęp w bieżącym kwadransie [0, 1) */
  quarterProgress: number;
  /** Offset UTC w minutach: 60 (CET) lub 120 (CEST) */
  utcOffsetMinutes: number;
  /** 0 dla normalnej doby i pierwszej 02:00A (CEST), 1 dla drugiej 02:00B (CET) */
  dstHourOccurrence: 0 | 1;
  /** true dopiero po hydracji w przeglądarce */
  isHydrated: boolean;
  /** Czas epoch w ms (0 dla migawki SSR) */
  epochMs: number;
}

export interface LiveCountdown {
  phaseKey: string;
  text: string;
}

export interface WindowDelayInfo {
  status: 'active' | 'upcoming' | 'passed';
  totalMinutes: number;
  hint: string;
}

export interface PseRefreshState {
  isVisible: boolean;
  nowMs: number;
  lastFetchMs: number | null;
  consecutiveErrors: number;
  inFlight: boolean;
}

export interface PseRefreshDecision {
  shouldFetch: boolean;
  reason: 'midnight' | 'tomorrow_window' | 'stale_today' | 'none';
  minWaitMs: number;
}

const WARSAW_PARTS_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Warsaw',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function extractWarsawParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = WARSAW_PARTS_FMT.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

function calcOffsetMinutes(date: Date, p: ReturnType<typeof extractWarsawParts>): number {
  const asUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncatedMs = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtcMs - truncatedMs) / 60_000);
}

export function getPolandClockSnapshot(now: Date = new Date()): PolandClockSnapshot {
  const p = extractWarsawParts(now);
  const utcOffsetMinutes = calcOffsetMinutes(now, p);

  let dstHourOccurrence: 0 | 1 = 0;
  if (p.hour === 2 && utcOffsetMinutes === 60) {
    const hourEarlier = new Date(now.getTime() - 3_600_000);
    const earlierParts = extractWarsawParts(hourEarlier);
    const earlierOffset = calcOffsetMinutes(hourEarlier, earlierParts);
    if (earlierOffset === 120 && earlierParts.hour === 2) {
      dstHourOccurrence = 1;
    }
  }

  const dateStr = `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  const quarter = Math.min(3, Math.floor(p.minute / 15)) as 0 | 1 | 2 | 3;

  return {
    dateStr,
    hour: p.hour,
    minute: p.minute,
    second: p.second,
    quarter,
    hourProgress: (p.minute + p.second / 60) / 60,
    quarterProgress: ((p.minute % 15) + p.second / 60) / 15,
    utcOffsetMinutes,
    dstHourOccurrence,
    isHydrated: true,
    epochMs: now.getTime(),
  };
}

export function buildSsrClockSnapshot(
  dateStr: string,
  hour: number,
): PolandClockSnapshot {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  return {
    dateStr,
    hour: safeHour,
    minute: 0,
    second: 0,
    quarter: 0,
    hourProgress: 0.5,
    quarterProgress: 0.5,
    utcOffsetMinutes: 60,
    dstHourOccurrence: 0,
    isHydrated: false,
    epochMs: 0,
  };
}

export function computeNextTickDelayMs(
  nowMs: number,
  cadenceMs: 1000 | 60_000,
): number {
  const rem = cadenceMs - (((nowMs % cadenceMs) + cadenceMs) % cadenceMs);
  return (rem <= 0 ? cadenceMs : rem) + 25;
}

export function resolveActiveQuarterIndex(
  quarters: QuarterHourPrice[],
  clock: PolandClockSnapshot,
): number {
  const matches: number[] = [];
  for (let i = 0; i < quarters.length; i += 1) {
    const q = quarters[i];
    if (q.hour === clock.hour && q.quarter === clock.quarter) {
      matches.push(i);
    }
  }
  if (matches.length === 0) return -1;
  if (matches.length === 1) return matches[0];
  return matches[clock.dstHourOccurrence] ?? matches[0];
}

export function computeNowMarkerX(params: {
  mode: '1h' | '15m';
  chartItems: HourlyPrice[];
  quarters: QuarterHourPrice[];
  clock: PolandClockSnapshot;
  plotLeft: number;
  plotWidth: number;
}): number | null {
  const { mode, chartItems, quarters, clock, plotLeft, plotWidth } = params;
  if (mode === '15m') {
    if (quarters.length === 0) return null;
    const idx = resolveActiveQuarterIndex(quarters, clock);
    if (idx < 0) return null;
    const slotW = plotWidth / Math.max(quarters.length, 1);
    const progress = clock.isHydrated ? clock.quarterProgress : 0.5;
    return plotLeft + (idx + progress) * slotW;
  }

  if (chartItems.length === 0) return null;
  const idx = chartItems.findIndex((h) => h.hour === clock.hour);
  if (idx < 0) return null;
  const slotW = plotWidth / Math.max(chartItems.length, 1);
  const isDoubleHourBar = (chartItems[idx].quartersCount ?? 4) > 4;
  const progress = !clock.isHydrated
    ? 0.5
    : isDoubleHourBar
      ? (clock.dstHourOccurrence + clock.hourProgress) / 2
      : clock.hourProgress;
  return plotLeft + (idx + progress) * slotW;
}

export function formatClockTime(clock: PolandClockSnapshot): string {
  return `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}`;
}

export function formatDurationPl(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 1) return '<\u00A01\u00A0min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}\u00A0min`;
  if (m === 0) return `${h}\u00A0h`;
  return `${h}\u00A0h\u00A0${m}\u00A0min`;
}

function isHourInsideWindow(hour: number, win: PriceWindow | null): boolean {
  if (!win) return false;
  if (win.start < win.end) return hour >= win.start && hour < win.end;
  if (win.start === win.end) return false;
  return hour >= win.start || hour < win.end;
}

function windowEndAbsoluteMinutes(win: PriceWindow, startDayOffset = 0): number {
  const startAbs = startDayOffset * 24 + win.start;
  let endAbs = startDayOffset * 24 + win.end;
  if (win.end <= win.start) endAbs += 24;
  return Math.max(startAbs + 1, endAbs) * 60;
}

function minutesRemainingInHour(clock: PolandClockSnapshot): number {
  if (!clock.isHydrated) return 60;
  const secLeft = (60 - clock.minute) * 60 - clock.second;
  return Math.max(0, secLeft / 60);
}

export function computeHeroCountdown(params: {
  clock: PolandClockSnapshot;
  statusTier: 'cheap' | 'mid' | 'high' | 'unavailable';
  currentPrice: number | null;
  dayBest3h: PriceWindow | null;
  tomorrowDayBest3h: PriceWindow | null;
  worst3: PriceWindow | null;
  tomorrowAvailable: boolean;
}): LiveCountdown {
  const {
    clock,
    statusTier,
    currentPrice,
    dayBest3h,
    tomorrowDayBest3h,
    worst3,
    tomorrowAvailable,
  } = params;

  if (statusTier === 'unavailable' || currentPrice === null) {
    return {
      phaseKey: 'unavailable',
      text: 'Czekamy na aktualne stawki PSE',
    };
  }

  const nowMin = clock.hour * 60 + clock.minute + clock.second / 60;
  const hourLeftMin = minutesRemainingInHour(clock);

  if (currentPrice < 0) {
    return {
      phaseKey: `neg-${clock.hour}`,
      text: `Cena ujemna jeszcze ${formatDurationPl(hourLeftMin)}`,
    };
  }

  if (dayBest3h && isHourInsideWindow(clock.hour, dayBest3h)) {
    const left = Math.max(0, windowEndAbsoluteMinutes(dayBest3h, 0) - nowMin);
    const dur = formatDurationPl(left);
    return {
      phaseKey: `cheap-active-${dayBest3h.start}-${dayBest3h.end}`,
      text:
        left < 60
          ? `Tanie okno kończy się za ${dur}`
          : `Tanie okno jeszcze ${dur}`,
    };
  }

  if (worst3 && isHourInsideWindow(clock.hour, worst3)) {
    const left = Math.max(0, windowEndAbsoluteMinutes(worst3, 0) - nowMin);
    const dur = formatDurationPl(left);
    return {
      phaseKey: `peak-active-${worst3.start}-${worst3.end}`,
      text:
        left < 60
          ? `Drogi szczyt kończy się za ${dur}`
          : `Drogi szczyt jeszcze ${dur}`,
    };
  }

  if (dayBest3h && dayBest3h.start > clock.hour) {
    const wait = Math.max(0, dayBest3h.start * 60 - nowMin);
    return {
      phaseKey: `cheap-upcoming-${dayBest3h.start}`,
      text: `Tańsze okno za ${formatDurationPl(wait)}`,
    };
  }

  if (worst3 && worst3.start > clock.hour) {
    const wait = Math.max(0, worst3.start * 60 - nowMin);
    return {
      phaseKey: `peak-upcoming-${worst3.start}`,
      text: `Drogi szczyt za ${formatDurationPl(wait)}`,
    };
  }

  if (tomorrowAvailable && tomorrowDayBest3h) {
    return {
      phaseKey: `tomorrow-${tomorrowDayBest3h.start}`,
      text: `Kolejne tanie okno jutro o ${String(tomorrowDayBest3h.start).padStart(2, '0')}:00`,
    };
  }

  if (clock.hour < 15) {
    return {
      phaseKey: 'await-tomorrow',
      text: 'Jutrzejsze ceny po 14:30',
    };
  }

  return {
    phaseKey: `hour-${clock.hour}`,
    text: `Koniec tej godziny za ${formatDurationPl(hourLeftMin)}`,
  };
}

export function computeWindowDelayMinutes(
  clock: PolandClockSnapshot,
  win: PriceWindow,
  startDayOffset: 0 | 1 = 0,
): WindowDelayInfo {
  const nowMin = clock.hour * 60 + clock.minute + clock.second / 60;
  const startAbsMin = (startDayOffset * 24 + win.start) * 60;
  const endAbsMin = windowEndAbsoluteMinutes(win, startDayOffset);

  if (nowMin >= startAbsMin && nowMin < endAbsMin) {
    const left = Math.max(0, endAbsMin - nowMin);
    return {
      status: 'active',
      totalMinutes: Math.round(left),
      hint: `Możesz włączyć teraz · zostało ${formatDurationPl(left)}`,
    };
  }

  if (nowMin < startAbsMin) {
    const wait = Math.max(0, startAbsMin - nowMin);
    return {
      status: 'upcoming',
      totalMinutes: Math.round(wait),
      hint: `Opóźniony start: za ${formatDurationPl(wait)}`,
    };
  }

  return {
    status: 'passed',
    totalMinutes: 0,
    hint: 'Dzisiejsze okno już minęło',
  };
}

function addOneDayIso(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

export function promoteBundleAcrossMidnight(
  bundle: LivePseBundle,
  newDateStr: string,
): LivePseBundle | null {
  if (bundle.tomorrow.date !== newDateStr || !bundle.tomorrow.available) {
    return null;
  }
  return {
    ...bundle,
    currentHour: 0,
    today: bundle.tomorrow,
    tomorrow: {
      date: addOneDayIso(newDateStr),
      available: false,
      stale: false,
      hourly: [],
      summary: null,
    },
  };
}

const MIN_AUTO_FETCH_GAP_MS = 60_000;
const FIVE_MIN_MS = 5 * 60_000;
const FIFTEEN_MIN_MS = 15 * 60_000;

export function decidePseRefresh(
  bundle: LivePseBundle,
  clock: PolandClockSnapshot,
  state: PseRefreshState,
): PseRefreshDecision {
  if (!state.isVisible || state.inFlight) {
    return { shouldFetch: false, reason: 'none', minWaitMs: 0 };
  }

  const elapsed =
    state.lastFetchMs === null ? Infinity : Math.max(0, state.nowMs - state.lastFetchMs);

  const backoffMs =
    state.consecutiveErrors > 0
      ? Math.min(600_000, 30_000 * 2 ** (state.consecutiveErrors - 1))
      : 0;
  const minCooldown = Math.max(MIN_AUTO_FETCH_GAP_MS, backoffMs);

  if (elapsed < minCooldown) {
    return {
      shouldFetch: false,
      reason: 'none',
      minWaitMs: minCooldown - elapsed,
    };
  }

  if (bundle.today.date !== clock.dateStr) {
    return { shouldFetch: true, reason: 'midnight', minWaitMs: 0 };
  }

  if (!bundle.today.available || bundle.today.stale) {
    const wait = state.lastFetchMs === null ? 0 : Math.max(0, FIVE_MIN_MS - elapsed);
    return {
      shouldFetch: wait === 0,
      reason: wait === 0 ? 'stale_today' : 'none',
      minWaitMs: wait,
    };
  }

  if (!bundle.tomorrow.available) {
    const minutesOfDay = clock.hour * 60 + clock.minute;
    const inPrimaryWindow = minutesOfDay >= 13 * 60 + 25 && minutesOfDay < 15 * 60 + 30;
    const inFallbackWindow = minutesOfDay >= 15 * 60 + 30 && minutesOfDay < 21 * 60;
    if (inPrimaryWindow) {
      const wait =
        state.lastFetchMs === null ? 0 : Math.max(0, FIVE_MIN_MS - elapsed);
      return {
        shouldFetch: wait === 0,
        reason: wait === 0 ? 'tomorrow_window' : 'none',
        minWaitMs: wait,
      };
    }
    if (inFallbackWindow) {
      const wait =
        state.lastFetchMs === null ? 0 : Math.max(0, FIFTEEN_MIN_MS - elapsed);
      return {
        shouldFetch: wait === 0,
        reason: wait === 0 ? 'tomorrow_window' : 'none',
        minWaitMs: wait,
      };
    }
  }

  return { shouldFetch: false, reason: 'none', minWaitMs: 0 };
}
