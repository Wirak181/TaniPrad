import type { CSSProperties } from 'react';
import type {
  BillTariffType,
  NightPriceWindow,
  PriceWindow,
  UserBillEntry,
} from '@/lib/energy';
import {
  BILL_PERIOD_RE,
  MAX_BILL_AMOUNT_PLN,
  MAX_BILL_KWH,
  VALID_BILL_MONTHS,
  VALID_BILL_TARIFFS,
} from './types';

const POLISH_MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];

export function fmtPln(v: number): string {
  return `${v.toFixed(2).replace('.', ',')} zł`;
}

export function fmtDeltaPln(diff: number): string {
  if (diff === 0) return 'baza G11';
  const sign = diff > 0 ? '+' : '−';
  return `${sign}${Math.abs(diff).toLocaleString('pl-PL')} zł vs G11`;
}

export function windowEndHour(w: PriceWindow): number {
  return w.end === 0 && w.start > 0 ? 24 : w.end;
}

export function isHourInPriceWindow(
  hour: number,
  win: PriceWindow | null,
): boolean {
  if (!win) return false;
  return hour >= win.start && hour < windowEndHour(win);
}

export function fmtWindow(w: PriceWindow | null): string {
  if (!w) return '—';
  const end = windowEndHour(w);
  return `${String(w.start).padStart(2, '0')}:00–${String(end).padStart(2, '0')}:00`;
}

export function fmtShortRange(w: PriceWindow | null): string {
  if (!w) return '';
  const end = windowEndHour(w);
  return `${String(w.start).padStart(2, '0')}–${String(end).padStart(2, '0')}`;
}

export function fmtPolishDateLong(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const monthName = POLISH_MONTHS_GENITIVE[month - 1];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

export function fmtShortDayMonth(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}`;
}

export function delayHoursFromBedtime(
  targetStartHour: number,
  bedtimeHour = 22,
): number {
  return (targetStartHour - bedtimeHour + 24) % 24;
}

export function fmtNightWindow(w: NightPriceWindow | null): string {
  if (!w) return '—';
  const hh = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  const startDay = w.startDayOffset === 1 ? 'jutro' : 'dziś';
  if (w.endDayOffset !== w.startDayOffset) {
    const endDay = w.endDayOffset === 1 ? 'jutro' : 'dziś';
    return `${startDay} ${hh(w.start)} – ${endDay} ${hh(w.end)}`;
  }
  return `${startDay} ${hh(w.start)}–${hh(w.end)}`;
}

export function rangeStyle(
  value: number,
  min: number,
  max: number,
): CSSProperties {
  const pct =
    max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return { '--range-pct': `${pct}%` } as CSSProperties;
}

export function isValidBillFields(rec: Partial<UserBillEntry>): boolean {
  return (
    typeof rec.period === 'string' &&
    BILL_PERIOD_RE.test(rec.period) &&
    typeof rec.kwh === 'number' &&
    Number.isFinite(rec.kwh) &&
    rec.kwh > 0 &&
    rec.kwh <= MAX_BILL_KWH &&
    typeof rec.amountPln === 'number' &&
    Number.isFinite(rec.amountPln) &&
    rec.amountPln > 0 &&
    rec.amountPln <= MAX_BILL_AMOUNT_PLN &&
    rec.tariff !== undefined &&
    VALID_BILL_TARIFFS.includes(rec.tariff)
  );
}

export interface SanitizedBills {
  bills: UserBillEntry[];
  skipped: number;
  duplicatePeriods: number;
}

export function sanitizeBillEntries(
  rawList: unknown[],
  dedupePeriods: boolean,
): SanitizedBills {
  const usedIds = new Set<string>();
  const byPeriod = new Map<string, UserBillEntry>();
  const bills: UserBillEntry[] = [];
  let skipped = 0;
  let duplicatePeriods = 0;
  let idCounter = 0;

  const freshId = (): string => {
    let id = '';
    do {
      idCounter += 1;
      id = `imp-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 7)}`;
    } while (usedIds.has(id));
    return id;
  };

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') {
      skipped += 1;
      continue;
    }
    const rec = raw as Partial<UserBillEntry>;
    if (!isValidBillFields(rec)) {
      skipped += 1;
      continue;
    }
    const kwh = Number((rec.kwh as number).toFixed(1));
    const amountPln = Number((rec.amountPln as number).toFixed(2));
    if (kwh <= 0 || amountPln <= 0) {
      skipped += 1;
      continue;
    }
    let id =
      typeof rec.id === 'string' && rec.id.trim().length > 0 ? rec.id : freshId();
    if (usedIds.has(id)) id = freshId();
    usedIds.add(id);
    const rawMonths = rec.monthsCount;
    const monthsCount: 1 | 2 | 6 | 12 =
      rawMonths !== undefined && VALID_BILL_MONTHS.includes(rawMonths)
        ? rawMonths
        : 1;
    const entryKind =
      rec.entryKind === 'forecast' || rec.entryKind === 'settlement'
        ? rec.entryKind
        : 'actual';
    const entry: UserBillEntry = {
      id,
      period: rec.period as string,
      kwh,
      amountPln,
      tariff: rec.tariff as BillTariffType,
      monthsCount,
      entryKind,
    };
    if (dedupePeriods) {
      if (byPeriod.has(entry.period)) duplicatePeriods += 1;
      byPeriod.set(entry.period, entry);
    } else {
      bills.push(entry);
    }
  }

  return {
    bills: dedupePeriods ? [...byPeriod.values()] : bills,
    skipped,
    duplicatePeriods,
  };
}

export function dedupeBillsByPeriod(bills: UserBillEntry[]): UserBillEntry[] {
  const byPeriod = new Map<string, UserBillEntry>();
  for (const bill of bills) byPeriod.set(bill.period, bill);
  return [...byPeriod.values()];
}
