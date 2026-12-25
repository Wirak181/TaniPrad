import {
  OPERATORS,
  computeG12BreakEvenPct,
  estimateMonthlyFixedFeeBrutto,
  isG12wOffPeakDay,
  type OperatorId,
} from './energy.ts';

export const MAX_METER_CSV_BYTES = 15 * 1024 * 1024;
export const MAX_METER_CSV_ROWS = 120_000;
export const METER_PROFILE_STORAGE_KEY = 'taniprad_meter_profile_v1';

export type MeterSourceId =
  | 'tauron'
  | 'energa'
  | 'pge'
  | 'enea'
  | 'stoen'
  | 'generic';

export type MeterTimeConvention =
  | 'hour_ending'
  | 'hour_starting'
  | 'interval_start';

export interface MeterHourlyProfilePoint {
  hour: number;
  avgImportKwh: number;
  workdayAvgImportKwh: number;
  weekendAvgImportKwh: number;
  avgExportKwh: number;
  sharePct: number;
}

export interface MeterMonthlySummary {
  period: string;
  daysCount: number;
  importKwh: number;
  exportKwh: number;
  g12OffPeakSharePct: number;
  g12wOffPeakSharePct: number;
}

export interface MeterTariffComparison {
  operatorId: OperatorId;
  fixedMonthlyBrutto: number;
  periodCostG11: number;
  periodCostG12: number;
  periodCostG12w: number;
  annualCostG11: number;
  annualCostG12: number;
  annualCostG12w: number;
  annualSavingsG12VsG11: number;
  annualSavingsG12wVsG11: number;
  recommendedTariff: 'G11' | 'G12' | 'G12w';
  breakEvenOffPeakPct: number;
  g12MarginPct: number;
  g12wMarginPct: number;
  safetyStatus: 'safe' | 'borderline' | 'risk';
  verdictTitle: string;
  verdictNote: string;
}

export interface MeterCsvProfile {
  detectedSource: MeterSourceId;
  sourceLabel: string;
  encoding: 'utf-8' | 'windows-1250' | 'string';
  resolutionMinutes: 15 | 60;
  timeConvention: MeterTimeConvention;
  strippedSensitiveColumns: boolean;
  startDate: string;
  endDate: string;
  daysCount: number;
  monthsCount: number;
  isShortPeriod: boolean;
  validRows: number;
  skippedRows: number;
  totalImportKwh: number;
  totalExportKwh: number;
  hasPvExport: boolean;
  annualizedImportKwh: number;
  annualizedExportKwh: number;
  g12OffPeakKwh: number;
  g12PeakKwh: number;
  g12OffPeakSharePct: number;
  g12wOffPeakKwh: number;
  g12wPeakKwh: number;
  g12wOffPeakSharePct: number;
  peakHour: number;
  quietestHour: number;
  hourlyProfile24h: MeterHourlyProfilePoint[];
  monthlySummary: MeterMonthlySummary[];
}

export type MeterCsvParseResult =
  | { ok: true; profile: MeterCsvProfile; tariffs: MeterTariffComparison }
  | { ok: false; error: string };

export const OSD_CSV_GUIDES: Record<
  OperatorId,
  { portalName: string; steps: string[] }
> = {
  tauron: {
    portalName: 'Tauron eLicznik',
    steps: [
      'Zaloguj się do eLicznik (elicznik.tauron-dystrybucja.pl) i przejdź do wykresu zużycia.',
      'Wybierz widok godzinowy i zakres dat (najlepiej ostatnie 12 miesięcy).',
      'Kliknij „Eksportuj” i zapisz plik CSV (ze zbilansowaniem godzinowym, jeśli masz PV).',
    ],
  },
  energa: {
    portalName: 'Energa Mój Licznik',
    steps: [
      'Zaloguj się do Mój Licznik (mojlicznik.energa-operator.pl) lub złóż bezpłatny wniosek o profil pomiarowy.',
      'Wybierz rozdzielczość godzinową lub 15-minutową i zakres dat.',
      'Pobierz plik CSV z kolumną energii czynnej pobranej (A+).',
    ],
  },
  pge: {
    portalName: 'PGE eBOK',
    steps: [
      'Zaloguj się do PGE eBOK i otwórz zakładkę „Twoje zużycie”.',
      'Wybierz zakres dat (najlepiej pełny rok) oraz raport godzinowy.',
      'Pobierz plik CSV (układ kolumnowy lub macierzowy H01–H24).',
    ],
  },
  enea: {
    portalName: 'Enea Portal Odbiorcy / eBOK',
    steps: [
      'Zaloguj się do Portalu Odbiorcy Enea Operator lub eBOK Enea.',
      'Wejdź w sekcję danych pomiarowych i wybierz zakres dat.',
      'Wyeksportuj zestawienie godzinowe lub 15-minutowe do pliku CSV.',
    ],
  },
  eon: {
    portalName: 'Stoen Operator / E.ON eBOK',
    steps: [
      'Zaloguj się do eBOK Stoen Operator (lub złóż elektroniczny wniosek o profil LZO).',
      'Wybierz okres pomiarowy dla swojego punktu poboru.',
      'Zapisz raport w formacie CSV z godzinowym lub 15-minutowym zużyciem.',
    ],
  },
};

const SOURCE_LABELS: Record<MeterSourceId, string> = {
  tauron: 'Tauron eLicznik',
  energa: 'Energa Mój Licznik',
  pge: 'PGE eBOK',
  enea: 'Enea Portal Odbiorcy',
  stoen: 'Stoen Operator (E.ON)',
  generic: 'Plik CSV (format standardowy)',
};

const SENSITIVE_COL_TOKENS = [
  'ppe',
  'punkt poboru',
  'licznik',
  'meter',
  'adres',
  'klient',
  'odbiorca',
  'umowa',
  'nr punktu',
  'numer punktu',
];

const REACTIVE_COL_TOKENS = [
  'kvarh',
  'bierna',
  'indukcyjn',
  'pojemnosciow',
  'q+',
  'q-',
  'ri',
  'rc',
];

export function isG12OffPeakHour(hour: number): boolean {
  return hour >= 22 || hour < 6 || (hour >= 13 && hour < 15);
}

export function isG12wOffPeakSlot(dateStr: string, hour: number): boolean {
  return isG12wOffPeakDay(dateStr) || isG12OffPeakHour(hour);
}

function normalizeText(raw: string): string {
  return String(raw || '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function decodeMeterCsvBytes(
  input: Uint8Array | ArrayBuffer | string,
):
  | { ok: true; text: string; encoding: 'utf-8' | 'windows-1250' | 'string' }
  | { ok: false; error: string } {
  if (typeof input === 'string') {
    const byteLen = new TextEncoder().encode(input).byteLength;
    if (byteLen > MAX_METER_CSV_BYTES) {
      return {
        ok: false,
        error: 'Plik przekracza limit 15 MB. Wybierz krótszy zakres dat (np. 12 miesięcy).',
      };
    }
    return { ok: true, text: stripBom(input), encoding: 'string' };
  }

  const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;
  if (bytes.byteLength > MAX_METER_CSV_BYTES) {
    return {
      ok: false,
      error: 'Plik przekracza limit 15 MB. Wybierz krótszy zakres dat (np. 12 miesięcy).',
    };
  }
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'Wybrany plik CSV jest pusty.' };
  }

  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { ok: true, text: stripBom(utf8), encoding: 'utf-8' };
  } catch {
    try {
      const cp1250 = new TextDecoder('windows-1250').decode(bytes);
      return { ok: true, text: stripBom(cp1250), encoding: 'windows-1250' };
    } catch {
      return {
        ok: false,
        error: 'Nie udało się odczytać kodowania pliku. Zapisz plik jako CSV UTF-8.',
      };
    }
  }
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      out.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  out.push(current.trim());
  return out;
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 12).join('\n');
  const candidates = [';', '\t', ','];
  let best = ';';
  let bestScore = -1;
  for (const delim of candidates) {
    const counts = lines
      .slice(0, 12)
      .filter((l) => l.trim().length > 0)
      .map((l) => splitCsvLine(l, delim).length);
    const maxCols = counts.length > 0 ? Math.max(...counts) : 0;
    const score = maxCols >= 2 ? maxCols * 100 + sample.split(delim).length : -1;
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

function parseLocaleNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  let cleaned = String(raw)
    .replace(/[\u00A0\u202F\s]/g, '')
    .replace(/["']/g, '');
  if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'n/a') {
    return null;
  }
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    // Format typu 1.234,56 -> usuń separator tysięcy
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function isValidIsoDate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function shiftDateDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function parseDatePart(raw: string): string | null {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) {
    return isValidIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }
  const pl = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (pl) {
    return isValidIsoDate(Number(pl[3]), Number(pl[2]), Number(pl[1]));
  }
  return null;
}

interface ParsedTimestamp {
  date: string;
  hour: number;
  minute: number;
  isRange: boolean;
  isDstRepeat: boolean;
}

function parseCombinedTimestamp(raw: string): ParsedTimestamp | null {
  const s = raw.trim().replace('T', ' ');
  // Zakres typu "2026-06-01 13:00 - 14:00"
  const rangeMatch = s.match(
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*-\s*\d{1,2}:\d{2}/,
  );
  if (rangeMatch) {
    const date = parseDatePart(rangeMatch[1]);
    const hour = Number(rangeMatch[2]);
    const minute = Number(rangeMatch[3]);
    if (!date || hour < 0 || hour > 24 || minute < 0 || minute > 59) return null;
    return { date, hour, minute, isRange: true, isDstRepeat: false };
  }

  const m = s.match(
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\s+(\d{1,2}):(\d{2})(?::\d{2})?([aAbB])?/,
  );
  if (!m) return null;
  const date = parseDatePart(m[1]);
  const hour = Number(m[2]);
  const minute = Number(m[3]);
  if (!date || hour < 0 || hour > 24 || minute < 0 || minute > 59) return null;
  const dstSuffix = (m[4] || '').toLowerCase();
  return {
    date,
    hour,
    minute,
    isRange: false,
    isDstRepeat: dstSuffix === 'b',
  };
}

function parseHourColumn(
  raw: string,
): { hour: number; minute: number; isRange: boolean; isDstRepeat: boolean } | null {
  const s = raw.trim();
  if (!s) return null;
  // Zakres typu "13:00 - 14:00"
  const rangeMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*-\s*\d{1,2}:\d{2}/);
  if (rangeMatch) {
    const hour = Number(rangeMatch[1]);
    const minute = Number(rangeMatch[2]);
    if (hour < 0 || hour > 24 || minute < 0 || minute > 59) return null;
    return { hour, minute, isRange: true, isDstRepeat: false };
  }
  const timeMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?([aAbB])?$/);
  if (timeMatch) {
    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);
    if (hour < 0 || hour > 24 || minute < 0 || minute > 59) return null;
    return {
      hour,
      minute,
      isRange: false,
      isDstRepeat: (timeMatch[3] || '').toLowerCase() === 'b',
    };
  }
  // Numer godziny typu "1".."24", "2A", "2B", "H01".."H24"
  const numMatch = s.match(/^[hH]?(\d{1,2})([aAbB])?$/);
  if (numMatch) {
    const hour = Number(numMatch[1]);
    if (hour < 0 || hour > 24) return null;
    return {
      hour,
      minute: 0,
      isRange: false,
      isDstRepeat: (numMatch[2] || '').toLowerCase() === 'b',
    };
  }
  return null;
}

function isSensitiveHeader(norm: string): boolean {
  return SENSITIVE_COL_TOKENS.some((tok) => norm.includes(tok));
}

function isReactiveHeader(norm: string): boolean {
  return REACTIVE_COL_TOKENS.some((tok) => norm.includes(tok));
}

function scoreImportColumn(norm: string): number {
  if (!norm || isSensitiveHeader(norm) || isReactiveHeader(norm)) return -1;
  if (
    norm.includes('oddani') ||
    norm.includes('wprowadz') ||
    norm.includes('eksport') ||
    norm.includes('export') ||
    norm.includes('produkcj') ||
    norm.includes('a-')
  ) {
    return -1;
  }
  if (
    norm === 'data' ||
    norm === 'date' ||
    norm.includes('godzin') ||
    norm.includes('hour') ||
    norm.includes('okres') ||
    norm.includes('czas') ||
    norm.includes('strefa') ||
    norm.includes('taryf') ||
    norm.includes('kanal') ||
    norm.includes('channel')
  ) {
    return -1;
  }

  let score = -1;
  if (
    norm.includes('pobor') ||
    norm.includes('pobran') ||
    norm.includes('zuzyci') ||
    norm.includes('a+') ||
    norm.includes('import') ||
    norm.includes('consum') ||
    norm.includes('wartosc')
  ) {
    score = 10;
  }
  if (score < 0) return -1;

  if (norm.includes('energia czynna') || norm.includes('kwh')) score += 5;
  if (norm.includes('po zbilansow') || norm.includes('zbilansowan')) score += 12;
  if (norm.includes('przed bilansow') || norm.includes('przed zbilansow')) score -= 6;
  if (norm.includes('a+')) score += 4;
  return score;
}

function scoreExportColumn(norm: string): number {
  if (!norm || isSensitiveHeader(norm) || isReactiveHeader(norm)) return -1;
  let score = -1;
  if (
    norm.includes('oddani') ||
    norm.includes('oddan') ||
    norm.includes('wprowadz') ||
    norm.includes('eksport') ||
    norm.includes('export') ||
    norm.includes('a-')
  ) {
    score = 10;
  }
  if (score < 0) return -1;
  if (norm.includes('energia czynna') || norm.includes('kwh')) score += 5;
  if (norm.includes('po zbilansow') || norm.includes('zbilansowan')) score += 12;
  if (norm.includes('przed bilansow') || norm.includes('przed zbilansow')) score -= 6;
  if (norm.includes('a-')) score += 4;
  return score;
}

function detectMatrixHourCols(normHeaders: string[]): Array<{ idx: number; hourEnding: number }> {
  const cols: Array<{ idx: number; hourEnding: number }> = [];
  for (let i = 0; i < normHeaders.length; i += 1) {
    const h = normHeaders[i].replace(/\s+/g, '');
    const m = h.match(/^h(\d{1,2})([ab])?$/);
    if (!m) continue;
    const num = Number(m[1]);
    if (num >= 1 && num <= 24) {
      cols.push({ idx: i, hourEnding: num });
    }
  }
  return cols.length >= 20 ? cols : [];
}

function findHeaderRow(
  lines: string[],
  delimiter: string,
): { headerIdx: number; headers: string[]; normHeaders: string[]; skippedMetaSensitive: boolean } | null {
  let skippedMetaSensitive = false;
  const maxScan = Math.min(lines.length, 20);

  for (let i = 0; i < maxScan; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const normLine = normalizeText(line);
    if (
      normLine.includes('ppe') ||
      /590\d{15}/.test(line) ||
      normLine.includes('numer licznika')
    ) {
      // Jeśli ta linia ma >= 4 kolumn, to pewnie sam nagłówek tabeli z kolumną PPE.
      if (splitCsvLine(line, delimiter).length < 4) {
        skippedMetaSensitive = true;
        continue;
      }
    }

    const cols = splitCsvLine(line, delimiter);
    if (cols.length < 2) continue;
    const normCols = cols.map(normalizeText);

    const matrixCols = detectMatrixHourCols(normCols);
    const hasDateLike = normCols.some(
      (c) =>
        c === 'data' ||
        c.startsWith('data ') ||
        c.includes('date') ||
        c.includes('timestamp') ||
        c.includes('okres') ||
        c.includes('dzien'),
    );
    const hasImportCol = normCols.some((c) => scoreImportColumn(c) > 0);

    if ((hasDateLike && matrixCols.length >= 20) || (hasDateLike && hasImportCol)) {
      return {
        headerIdx: i,
        headers: cols,
        normHeaders: normCols,
        skippedMetaSensitive,
      };
    }
  }

  return null;
}

function detectSource(
  metaText: string,
  normHeaders: string[],
  isMatrix: boolean,
  resolutionMinutes: 15 | 60,
): MeterSourceId {
  const combined = `${normalizeText(metaText)} ${normHeaders.join(' ')}`;
  if (combined.includes('tauron') || combined.includes('elicznik') || combined.includes('zbilansow')) {
    return 'tauron';
  }
  if (combined.includes('pge') || isMatrix) {
    return 'pge';
  }
  if (combined.includes('energa') || combined.includes('mojlicznik') || combined.includes('moj licznik')) {
    return 'energa';
  }
  if (combined.includes('enea')) {
    return 'enea';
  }
  if (combined.includes('stoen') || combined.includes('eon') || combined.includes('e.on')) {
    return 'stoen';
  }
  if (resolutionMinutes === 15 && normHeaders.some((c) => c.includes('ppe'))) {
    return 'energa';
  }
  return 'generic';
}

function isWeekendDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 6;
}

interface RawSlotRow {
  date: string;
  hour: number;
  minute: number;
  isRange: boolean;
  importKwh: number;
  exportKwh: number;
}

export function evaluateMeterTariffs(
  profile: MeterCsvProfile,
  operatorId: OperatorId,
): MeterTariffComparison {
  const op = OPERATORS[operatorId] || OPERATORS.tauron;
  const distFee = op.distFeeBrutto;
  const g11Rate = op.g11EnergyBrutto + distFee;
  const g12OffPeakRate = 0.48 + distFee * 0.62;
  const g12PeakRate = 0.76 + distFee * 1.15;

  const fixedMonthlyBrutto = estimateMonthlyFixedFeeBrutto(
    operatorId,
    profile.annualizedImportKwh,
  );
  const days = Math.max(1, profile.daysCount);
  const annualFactor = 365 / days;
  const periodFixed = (fixedMonthlyBrutto * 12) / annualFactor;

  const periodCostG11 = Math.round(profile.totalImportKwh * g11Rate + periodFixed);
  const periodCostG12 = Math.round(
    profile.g12OffPeakKwh * g12OffPeakRate +
      profile.g12PeakKwh * g12PeakRate +
      periodFixed,
  );
  const periodCostG12w = Math.round(
    profile.g12wOffPeakKwh * g12OffPeakRate +
      profile.g12wPeakKwh * g12PeakRate +
      periodFixed,
  );

  const annualCostG11 = Math.round(periodCostG11 * annualFactor);
  const annualCostG12 = Math.round(periodCostG12 * annualFactor);
  const annualCostG12w = Math.round(periodCostG12w * annualFactor);

  const annualSavingsG12VsG11 = annualCostG11 - annualCostG12;
  const annualSavingsG12wVsG11 = annualCostG11 - annualCostG12w;

  const breakEvenOffPeakPct = computeG12BreakEvenPct(operatorId);
  const g12MarginPct = Number(
    (profile.g12OffPeakSharePct - breakEvenOffPeakPct).toFixed(1),
  );
  const g12wMarginPct = Number(
    (profile.g12wOffPeakSharePct - breakEvenOffPeakPct).toFixed(1),
  );
  const bestMargin = Math.max(g12MarginPct, g12wMarginPct);
  const safetyStatus: 'safe' | 'borderline' | 'risk' =
    bestMargin >= 5 ? 'safe' : bestMargin >= 0 ? 'borderline' : 'risk';

  let recommendedTariff: 'G11' | 'G12' | 'G12w' = 'G11';
  let bestSaving = 0;
  if (annualSavingsG12VsG11 > bestSaving) {
    bestSaving = annualSavingsG12VsG11;
    recommendedTariff = 'G12';
  }
  if (annualSavingsG12wVsG11 > bestSaving) {
    bestSaving = annualSavingsG12wVsG11;
    recommendedTariff = 'G12w';
  }

  if (bestSaving < 120) {
    return {
      operatorId,
      fixedMonthlyBrutto,
      periodCostG11,
      periodCostG12,
      periodCostG12w,
      annualCostG11,
      annualCostG12,
      annualCostG12w,
      annualSavingsG12VsG11,
      annualSavingsG12wVsG11,
      recommendedTariff: 'G11',
      breakEvenOffPeakPct,
      g12MarginPct,
      g12wMarginPct,
      safetyStatus,
      verdictTitle: `Zostań przy G11 w ${op.name}`,
      verdictNote: profile.isShortPeriod
        ? `Dla wgranego okresu (${profile.daysCount} dni) różnica względem G12/G12w jest poniżej 120 zł/rok w przeliczeniu rocznym.`
        : `Na podstawie danych z licznika (${profile.daysCount} dni) przejście na G12 lub G12w nie daje istotnej oszczędności (< 120 zł/rok).`,
    };
  }

  const sharePct =
    recommendedTariff === 'G12w'
      ? profile.g12wOffPeakSharePct
      : profile.g12OffPeakSharePct;

  return {
    operatorId,
    fixedMonthlyBrutto,
    periodCostG11,
    periodCostG12,
    periodCostG12w,
    annualCostG11,
    annualCostG12,
    annualCostG12w,
    annualSavingsG12VsG11,
    annualSavingsG12wVsG11,
    recommendedTariff,
    breakEvenOffPeakPct,
    g12MarginPct,
    g12wMarginPct,
    safetyStatus,
    verdictTitle: `W ${op.name} wygrywa ${recommendedTariff}: ok. +${bestSaving.toLocaleString('pl-PL')} zł/rok`,
    verdictNote: `Aż ${sharePct.toFixed(0)}% Twojego realnego zużycia przypada na tańszą strefę taryfy ${recommendedTariff} (zmiana grupy w eBOK, bez zmiany operatora).`,
  };
}

export function parseMeterCsv(
  input: Uint8Array | ArrayBuffer | string,
  operatorId: OperatorId = 'tauron',
): MeterCsvParseResult {
  const decoded = decodeMeterCsvBytes(input);
  if (!decoded.ok) return decoded;

  const rawLines = decoded.text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');
  const nonEmptyLines = rawLines.filter((l) => l.trim().length > 0);

  if (nonEmptyLines.length < 2) {
    return {
      ok: false,
      error: 'Plik nie zawiera wystarczającej liczby wierszy z danymi pomiarowymi.',
    };
  }

  const delimiter = detectDelimiter(nonEmptyLines);
  const headerInfo = findHeaderRow(nonEmptyLines, delimiter);
  if (!headerInfo) {
    return {
      ok: false,
      error:
        'Nie rozpoznano kolumn pliku CSV. Sprawdź, czy plik pochodzi z eLicznik, Mój Licznik lub eBOK i zawiera kolumnę daty oraz poboru (kWh).',
    };
  }

  const { headerIdx, normHeaders, skippedMetaSensitive } = headerInfo;
  const metaText = nonEmptyLines.slice(0, headerIdx).join('\n');
  const hasSensitiveCol = normHeaders.some(isSensitiveHeader);
  const strippedSensitiveColumns = skippedMetaSensitive || hasSensitiveCol;

  const matrixCols = detectMatrixHourCols(normHeaders);
  const isMatrix = matrixCols.length >= 20;

  let resolutionMinutes: 15 | 60 = 60;
  let timeConvention: MeterTimeConvention = 'hour_ending';
  let validRows = 0;
  let skippedRows = 0;

  const hourlyBuckets = new Map<string, { importKwh: number; exportKwh: number }>();

  const addToBucket = (date: string, hour: number, importKwh: number, exportKwh: number) => {
    const key = `${date}|${String(hour).padStart(2, '0')}`;
    const prev = hourlyBuckets.get(key);
    if (prev) {
      prev.importKwh += importKwh;
      prev.exportKwh += exportKwh;
    } else {
      hourlyBuckets.set(key, { importKwh, exportKwh });
    }
  };

  if (isMatrix) {
    const dateIdx = normHeaders.findIndex(
      (c) => c === 'data' || c.startsWith('data ') || c.includes('date') || c.includes('dzien'),
    );
    const channelIdx = normHeaders.findIndex(
      (c) => c.includes('kanal') || c.includes('channel') || c.includes('kierunek') || c.includes('typ'),
    );

    const dataLines = nonEmptyLines.slice(headerIdx + 1, headerIdx + 1 + MAX_METER_CSV_ROWS);
    for (const line of dataLines) {
      const cols = splitCsvLine(line, delimiter);
      const rawDate = cols[dateIdx] || '';
      const date = parseDatePart(rawDate);
      if (!date) {
        skippedRows += 1;
        continue;
      }

      let isExportRow = false;
      if (channelIdx >= 0) {
        const ch = normalizeText(cols[channelIdx] || '');
        if (isReactiveHeader(ch)) {
          skippedRows += 1;
          continue;
        }
        if (
          ch.includes('a-') ||
          ch.includes('oddani') ||
          ch.includes('wprowadz') ||
          ch.includes('export') ||
          ch.includes('eksport')
        ) {
          isExportRow = true;
        }
      }

      let rowHadValue = false;
      for (const mc of matrixCols) {
        const val = parseLocaleNumber(cols[mc.idx]);
        if (val === null) continue;
        rowHadValue = true;
        const slotHour = mc.hourEnding - 1; // H01 -> 00:00–01:00, H24 -> 23:00–24:00
        if (isExportRow) {
          addToBucket(date, slotHour, 0, val);
        } else {
          addToBucket(date, slotHour, val, 0);
        }
      }
      if (rowHadValue) validRows += 1;
      else skippedRows += 1;
    }
    resolutionMinutes = 60;
    timeConvention = 'hour_ending';
  } else {
    // Wybierz najlepszą kolumnę poboru (preferuj "po zbilansowaniu")
    let importIdx = -1;
    let bestImportScore = -1;
    let exportIdx = -1;
    let bestExportScore = -1;

    for (let i = 0; i < normHeaders.length; i += 1) {
      const impScore = scoreImportColumn(normHeaders[i]);
      if (impScore > bestImportScore) {
        bestImportScore = impScore;
        importIdx = i;
      }
      const expScore = scoreExportColumn(normHeaders[i]);
      if (expScore > bestExportScore) {
        bestExportScore = expScore;
        exportIdx = i;
      }
    }

    if (importIdx < 0) {
      return {
        ok: false,
        error:
          'Nie znaleziono kolumny z poborem energii (np. „Pobór”, „Zużycie”, „A+” w kWh).',
      };
    }

    const hourIdx = normHeaders.findIndex(
      (c) =>
        c.includes('godzin') ||
        c.includes('hour') ||
        c === 'okres' ||
        c === 'czas' ||
        c.includes('przedzial'),
    );
    const dateIdx = normHeaders.findIndex(
      (c) =>
        c === 'data' ||
        c.startsWith('data ') ||
        c.includes('date') ||
        c.includes('timestamp') ||
        c.includes('okres pomiar'),
    );

    if (dateIdx < 0) {
      return {
        ok: false,
        error: 'Nie znaleziono kolumny z datą pomiaru.',
      };
    }

    const rawRows: RawSlotRow[] = [];
    let hasSubHour = false;
    let hasHour24 = false;
    let hasHour0 = false;
    let hasRange = false;

    const dataLines = nonEmptyLines.slice(headerIdx + 1, headerIdx + 1 + MAX_METER_CSV_ROWS);
    for (const line of dataLines) {
      const cols = splitCsvLine(line, delimiter);
      const rawDate = cols[dateIdx] || '';
      const rawHour = hourIdx >= 0 && hourIdx !== dateIdx ? cols[hourIdx] || '' : '';

      let date: string | null = null;
      let hour = 0;
      let minute = 0;
      let isRange = false;

      if (rawHour) {
        date = parseDatePart(rawDate);
        const parsedH = parseHourColumn(rawHour);
        if (date && parsedH) {
          hour = parsedH.hour;
          minute = parsedH.minute;
          isRange = parsedH.isRange;
        } else {
          date = null;
        }
      } else {
        const ts = parseCombinedTimestamp(rawDate);
        if (ts) {
          date = ts.date;
          hour = ts.hour;
          minute = ts.minute;
          isRange = ts.isRange;
        }
      }

      if (!date) {
        skippedRows += 1;
        continue;
      }

      const importVal = parseLocaleNumber(cols[importIdx]);
      const exportVal = exportIdx >= 0 ? parseLocaleNumber(cols[exportIdx]) : 0;
      if (importVal === null && (exportIdx < 0 || exportVal === null)) {
        skippedRows += 1;
        continue;
      }

      if (minute % 60 !== 0) hasSubHour = true;
      if (hour === 24) hasHour24 = true;
      if (hour === 0 && minute === 0) hasHour0 = true;
      if (isRange) hasRange = true;

      rawRows.push({
        date,
        hour,
        minute,
        isRange,
        importKwh: importVal ?? 0,
        exportKwh: exportVal ?? 0,
      });
      validRows += 1;
    }

    if (rawRows.length === 0) {
      return {
        ok: false,
        error: 'Nie udało się odczytać żadnych poprawnych wierszy pomiarowych z pliku.',
      };
    }

    resolutionMinutes = hasSubHour ? 15 : 60;

    if (hasRange) {
      timeConvention = 'interval_start';
    } else if (hasSubHour) {
      // Interwały 15-min w polskich OSD (np. Energa 00:15..24:00 / nextDay 00:00)
      // oznaczają koniec kwadransa — cofamy o 15 minut, żeby przypisać poprawną godzinę.
      timeConvention = 'hour_ending';
    } else if (hasHour24 || !hasHour0) {
      timeConvention = 'hour_ending';
    } else {
      // Mamy 00:00 i brak 24:00: jeśli pierwsze wystąpienie 00:00 jest po innym wierszu
      // (np. zaczyna się od 01:00 i kończy na nextDay 00:00), to nadal hour_ending.
      const first = rawRows[0];
      const startsAtZero = first.hour === 0 && first.minute === 0;
      timeConvention = startsAtZero ? 'hour_starting' : 'hour_ending';
    }

    for (const row of rawRows) {
      let slotDate = row.date;
      let slotHour = row.hour;

      if (timeConvention === 'interval_start' || row.isRange) {
        if (slotHour === 24) {
          slotDate = shiftDateDays(slotDate, 1);
          slotHour = 0;
        }
      } else if (resolutionMinutes === 15 && timeConvention === 'hour_ending') {
        const totalMinutes = row.hour * 60 + row.minute - 15;
        if (totalMinutes < 0) {
          slotDate = shiftDateDays(row.date, -1);
          slotHour = 23;
        } else {
          slotHour = Math.min(23, Math.floor(totalMinutes / 60));
        }
      } else if (timeConvention === 'hour_ending') {
        if (row.hour === 0) {
          slotDate = shiftDateDays(row.date, -1);
          slotHour = 23;
        } else {
          slotHour = Math.min(23, row.hour - 1);
        }
      } else {
        slotHour = Math.min(23, row.hour);
      }

      addToBucket(slotDate, slotHour, row.importKwh, row.exportKwh);
    }
  }

  if (hourlyBuckets.size === 0) {
    return {
      ok: false,
      error: 'Brak danych zużycia po przetworzeniu pliku.',
    };
  }

  const datesSet = new Set<string>();
  const workdayDaysSet = new Set<string>();
  const weekendDaysSet = new Set<string>();

  const hourImportSum = Array(24).fill(0) as number[];
  const hourExportSum = Array(24).fill(0) as number[];
  const hourWorkdaySum = Array(24).fill(0) as number[];
  const hourWeekendSum = Array(24).fill(0) as number[];

  const monthlyMap = new Map<
    string,
    {
      dates: Set<string>;
      importKwh: number;
      exportKwh: number;
      g12OffPeakKwh: number;
      g12wOffPeakKwh: number;
    }
  >();

  let totalImportKwh = 0;
  let totalExportKwh = 0;
  let g12OffPeakKwh = 0;
  let g12PeakKwh = 0;
  let g12wOffPeakKwh = 0;
  let g12wPeakKwh = 0;

  for (const [key, val] of hourlyBuckets.entries()) {
    const [date, hourStr] = key.split('|');
    const hour = Number(hourStr);
    const period = date.slice(0, 7);

    datesSet.add(date);
    const weekend = isWeekendDate(date);
    if (weekend) weekendDaysSet.add(date);
    else workdayDaysSet.add(date);

    totalImportKwh += val.importKwh;
    totalExportKwh += val.exportKwh;

    hourImportSum[hour] += val.importKwh;
    hourExportSum[hour] += val.exportKwh;
    if (weekend) hourWeekendSum[hour] += val.importKwh;
    else hourWorkdaySum[hour] += val.importKwh;

    const inG12 = isG12OffPeakHour(hour);
    const inG12w = isG12wOffPeakSlot(date, hour);
    if (inG12) g12OffPeakKwh += val.importKwh;
    else g12PeakKwh += val.importKwh;
    if (inG12w) g12wOffPeakKwh += val.importKwh;
    else g12wPeakKwh += val.importKwh;

    let mEntry = monthlyMap.get(period);
    if (!mEntry) {
      mEntry = {
        dates: new Set<string>(),
        importKwh: 0,
        exportKwh: 0,
        g12OffPeakKwh: 0,
        g12wOffPeakKwh: 0,
      };
      monthlyMap.set(period, mEntry);
    }
    mEntry.dates.add(date);
    mEntry.importKwh += val.importKwh;
    mEntry.exportKwh += val.exportKwh;
    if (inG12) mEntry.g12OffPeakKwh += val.importKwh;
    if (inG12w) mEntry.g12wOffPeakKwh += val.importKwh;
  }

  const sortedDates = [...datesSet].sort();
  const startDate = sortedDates[0];
  const endDate = sortedDates[sortedDates.length - 1];
  const daysCount = sortedDates.length;
  const workdayDays = Math.max(1, workdayDaysSet.size);
  const weekendDays = Math.max(1, weekendDaysSet.size);

  const hourlyProfile24h: MeterHourlyProfilePoint[] = [];
  let peakHour = 19;
  let quietestHour = 3;
  let maxHourVal = -1;
  let minHourVal = Infinity;

  for (let h = 0; h < 24; h += 1) {
    const avgImport = hourImportSum[h] / daysCount;
    const avgExport = hourExportSum[h] / daysCount;
    const sharePct =
      totalImportKwh > 0 ? Number(((hourImportSum[h] / totalImportKwh) * 100).toFixed(2)) : 0;

    if (hourImportSum[h] > maxHourVal) {
      maxHourVal = hourImportSum[h];
      peakHour = h;
    }
    if (hourImportSum[h] < minHourVal) {
      minHourVal = hourImportSum[h];
      quietestHour = h;
    }

    hourlyProfile24h.push({
      hour: h,
      avgImportKwh: Number(avgImport.toFixed(3)),
      workdayAvgImportKwh:
        workdayDaysSet.size > 0 ? Number((hourWorkdaySum[h] / workdayDays).toFixed(3)) : 0,
      weekendAvgImportKwh:
        weekendDaysSet.size > 0 ? Number((hourWeekendSum[h] / weekendDays).toFixed(3)) : 0,
      avgExportKwh: Number(avgExport.toFixed(3)),
      sharePct,
    });
  }

  const monthlySummary: MeterMonthlySummary[] = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, m]) => ({
      period,
      daysCount: m.dates.size,
      importKwh: Number(m.importKwh.toFixed(2)),
      exportKwh: Number(m.exportKwh.toFixed(2)),
      g12OffPeakSharePct:
        m.importKwh > 0 ? Number(((m.g12OffPeakKwh / m.importKwh) * 100).toFixed(1)) : 0,
      g12wOffPeakSharePct:
        m.importKwh > 0 ? Number(((m.g12wOffPeakKwh / m.importKwh) * 100).toFixed(1)) : 0,
    }));

  const detectedSource = detectSource(metaText, normHeaders, isMatrix, resolutionMinutes);
  const annualFactor = 365 / Math.max(1, daysCount);

  const profile: MeterCsvProfile = {
    detectedSource,
    sourceLabel: SOURCE_LABELS[detectedSource],
    encoding: decoded.encoding,
    resolutionMinutes,
    timeConvention,
    strippedSensitiveColumns,
    startDate,
    endDate,
    daysCount,
    monthsCount: monthlySummary.length,
    isShortPeriod: daysCount < 90,
    validRows,
    skippedRows,
    totalImportKwh: Number(totalImportKwh.toFixed(2)),
    totalExportKwh: Number(totalExportKwh.toFixed(2)),
    hasPvExport: totalExportKwh > 1,
    annualizedImportKwh: Math.round(totalImportKwh * annualFactor),
    annualizedExportKwh: Math.round(totalExportKwh * annualFactor),
    g12OffPeakKwh: Number(g12OffPeakKwh.toFixed(2)),
    g12PeakKwh: Number(g12PeakKwh.toFixed(2)),
    g12OffPeakSharePct:
      totalImportKwh > 0 ? Number(((g12OffPeakKwh / totalImportKwh) * 100).toFixed(1)) : 0,
    g12wOffPeakKwh: Number(g12wOffPeakKwh.toFixed(2)),
    g12wPeakKwh: Number(g12wPeakKwh.toFixed(2)),
    g12wOffPeakSharePct:
      totalImportKwh > 0 ? Number(((g12wOffPeakKwh / totalImportKwh) * 100).toFixed(1)) : 0,
    peakHour,
    quietestHour,
    hourlyProfile24h,
    monthlySummary,
  };

  const tariffs = evaluateMeterTariffs(profile, operatorId);
  return { ok: true, profile, tariffs };
}

/**
 * Generuje realistyczny, roczny (365 dni) przykładowy plik CSV w stylu
 * Tauron eLicznik (średnik, przecinek dziesiętny, godziny 1..24 po zbilansowaniu)
 * dla osób, które chcą sprawdzić działanie analizatora bez własnego eksportu.
 */
export function buildSampleMeterCsv(year = 2026): string {
  const lines: string[] = [
    'Data;Godzina;Pobór po zbilansowaniu [kWh];Oddanie po zbilansowaniu [kWh]',
  ];
  const monthWeights = [
    1.22, 1.12, 1.04, 0.92, 0.84, 0.8, 0.8, 0.84, 0.92, 1.05, 1.18, 1.27,
  ];
  // Realistyczny profil 24h domu jednorodzinnego (~3 700 kWh/rok z wieczornymi i nocnymi cyklami)
  const workdayShape = [
    0.26, 0.24, 0.22, 0.22, 0.24, 0.3, 0.42, 0.48, 0.38, 0.34, 0.32, 0.34,
    0.42, 0.56, 0.5, 0.38, 0.48, 0.62, 0.72, 0.68, 0.52, 0.44, 0.42, 0.34,
  ];
  const weekendShape = [
    0.28, 0.25, 0.23, 0.22, 0.22, 0.24, 0.3, 0.42, 0.56, 0.6, 0.62, 0.58,
    0.55, 0.62, 0.58, 0.48, 0.46, 0.54, 0.64, 0.6, 0.48, 0.38, 0.34, 0.3,
  ];

  const start = new Date(Date.UTC(year, 0, 1));
  for (let d = 0; d < 365; d += 1) {
    const dt = new Date(start.getTime() + d * 86_400_000);
    if (dt.getUTCFullYear() !== year) break;
    const dateStr = dt.toISOString().slice(0, 10);
    const mWeight = monthWeights[dt.getUTCMonth()];
    const offDay = isG12wOffPeakDay(dateStr);
    const shape = offDay ? weekendShape : workdayShape;

    for (let h = 0; h < 24; h += 1) {
      // Drobna deterministyczna wariancja bez Math.random()
      const jitter = 0.94 + (((d * 7 + h * 13) % 13) / 100);
      const importVal = (shape[h] * mWeight * jitter).toFixed(2).replace('.', ',');
      lines.push(`${dateStr};${h + 1};${importVal};0,00`);
    }
  }

  return lines.join('\n');
}
