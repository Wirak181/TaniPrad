export type OperatorId = 'tauron' | 'pge' | 'enea' | 'energa' | 'eon';

export interface OperatorInfo {
  id: OperatorId;
  name: string;
  region: string;
  distFeeBrutto: number;
  g11EnergyBrutto: number;
  slug: string;
}

export const OPERATORS: Record<OperatorId, OperatorInfo> = {
  tauron: {
    id: 'tauron',
    name: 'Tauron',
    region: 'Polska Południowa (Dolny Śląsk, Opolskie, Śląsk, Małopolska)',
    distFeeBrutto: 0.43,
    g11EnergyBrutto: 0.62,
    slug: 'taryfa-dynamiczna-tauron',
  },
  pge: {
    id: 'pge',
    name: 'PGE',
    region: 'Polska Centralna i Wschodnia (Mazowsze, Łódzkie, Lubelskie, Podlasie, Podkarpacie)',
    distFeeBrutto: 0.45,
    g11EnergyBrutto: 0.62,
    slug: 'taryfa-dynamiczna-pge',
  },
  enea: {
    id: 'enea',
    name: 'Enea',
    region: 'Polska Zachodnia (Wielkopolska, Lubuskie, Pomorze Zachodnie)',
    distFeeBrutto: 0.41,
    g11EnergyBrutto: 0.62,
    slug: 'taryfa-dynamiczna-enea',
  },
  energa: {
    id: 'energa',
    name: 'Energa',
    region: 'Polska Północna (Pomorze, Warmia i Mazury, Kujawy)',
    distFeeBrutto: 0.46,
    g11EnergyBrutto: 0.62,
    slug: 'taryfa-dynamiczna-energa',
  },
  eon: {
    id: 'eon',
    name: 'E.ON',
    region: 'Warszawa i okolice',
    distFeeBrutto: 0.39,
    g11EnergyBrutto: 0.62,
    slug: 'taryfa-dynamiczna-eon',
  },
};

export interface QuarterHourPrice {
  period: string;
  hour: number;
  quarter: number;
  rce_mwh: number;
  netto_kwh: number;
  brutto_kwh: number;
}

export interface HourlyPrice {
  hour: number;
  label: string;
  rce_mwh: number;
  netto_kwh: number;
  brutto_kwh: number;
}

export interface PriceWindow {
  start: number;
  end: number;
  avgNetto: number;
  avgBrutto: number;
}

export interface DaySummary {
  min: HourlyPrice;
  max: HourlyPrice;
  avg_netto_kwh: number;
  avg_brutto_kwh: number;
  spread_brutto_kwh: number;
  best_2h_window: PriceWindow | null;
  best_3h_window: PriceWindow | null;
  best_4h_window: PriceWindow | null;
  worst_3h_window: PriceWindow | null;
  publication_ts: string | null;
}

export interface DayPrices {
  date: string;
  available: boolean;
  stale?: boolean;
  hourly: HourlyPrice[];
  quarters?: QuarterHourPrice[];
  summary: DaySummary | null;
}

export interface SavingsInput {
  operatorId: OperatorId;
  houseKwh: number;
  pvKwp: number;
  bessKwh: number;
  bessCostPln: number;
  evKmPerYear: number;
  avgEnergyBrutto: number;
  cheapEnergyBrutto: number;
  peakEnergyBrutto: number;
}

export interface SolarWindowStats {
  avgNettoKwh: number;
  netBillingAvgSellNetto: number;
  minNettoKwh: number;
  lowPriceHours: number[];
  hasNegativeOrZero: boolean;
}

export interface SavingsOutput {
  costG11: number;
  costG12w: number;
  costDynamicNoBess: number;
  costDynamicWithBess: number;
  annualSavingsVsG11: number;
  annualBessArbitrage: number;
  bessPaybackYears: number | null;
  evCostPer100Km: number;
}

export type BillProfile = 'standard' | 'pv' | 'heat_ev';

export interface BillCheckInput {
  monthlyBillPln: number;
  profile: BillProfile;
  operatorId: OperatorId;
  rollingAvgBrutto: number;
  rollingCheapBrutto: number;
  rollingPeakBrutto: number;
}

export interface BillCheckOutput {
  annualBillPln: number;
  estimatedKwh: number;
  potentialAnnualSavingsPln: number;
  conservativeSavingsPln: number;
  optimisticSavingsPln: number;
  freeMonthsEquivalent: number;
  savingsPct: number;
  worthSwitching: boolean;
  verdictTitle: string;
  verdictNote: string;
}

export const POLISH_PV_MONTHLY_WEIGHTS: readonly number[] = [
  0.025, 0.045, 0.085, 0.115, 0.14, 0.145, 0.145, 0.125, 0.085, 0.05, 0.022,
  0.018,
];

export const POLISH_LOAD_MONTHLY_WEIGHTS: readonly number[] = [
  0.105, 0.095, 0.088, 0.075, 0.068, 0.065, 0.065, 0.068, 0.075, 0.088, 0.098,
  0.11,
];

export interface MonthlyPseStats {
  month: number;
  label: string;
  avgBrutto: number;
  cheapBrutto: number;
  peakBrutto: number;
  solarNetto: number;
  sampleDays: number;
}

export interface MonthlySavingsPoint {
  month: number;
  label: string;
  savingsPln: number;
  pvKwh: number;
}

export interface SeasonalSavingsOutput {
  costG11: number;
  costG12w: number;
  costDynamicNoBess: number;
  costDynamicWithBess: number;
  conservativeAnnualSavingsPln: number;
  baseAnnualSavingsPln: number;
  optimisticAnnualSavingsPln: number;
  annualBessArbitrage: number;
  bessPaybackYears: number | null;
  evCostPer100Km: number;
  monthlyBreakdown: MonthlySavingsPoint[];
}

export interface EvSessionInput {
  chargerKw: number;
  needKwh: number;
  window: PriceWindow | null;
  operatorId: OperatorId;
}

export interface EvSessionOutput {
  lossFactor: number;
  lossPct: number;
  gridKwh: number;
  hoursNeeded: number;
  sessionCostPln: number;
  costPer100Km: number;
  highPowerWarning: boolean;
}

export interface BessArbitrageInput {
  cheapBrutto: number;
  peakBrutto: number;
  bessKwh: number;
  bessCostPln: number;
}

export interface BessArbitrageOutput {
  rtePct: number;
  degradationPerKwh: number;
  effectiveSpread: number;
  netProfitPerKwh: number;
  breakEvenSpreadPln: number;
  profitableToChargeFromGrid: boolean;
  verdictTitle: string;
  verdictNote: string;
}

const FIXED_POLISH_HOLIDAYS = new Set([
  '01-01', // Nowy Rok
  '01-06', // Trzech Króli
  '05-01', // Święto Pracy
  '05-03', // Święto Konstytucji 3 Maja
  '08-15', // Wniebowzięcie NMP / Święto Wojska Polskiego
  '11-01', // Wszystkich Świętych
  '11-11', // Narodowe Święto Niepodległości
  '12-25', // Boże Narodzenie (1. dzień)
  '12-26', // Boże Narodzenie (2. dzień)
]);

export function isPolishPublicHoliday(dateStr: string): boolean {
  const match = String(dateStr || '').match(/^\d{4}-(\d{2}-\d{2})$/);
  if (!match) return false;
  return FIXED_POLISH_HOLIDAYS.has(match[1]);
}

export function isG12wOffPeakDay(dateStr: string): boolean {
  if (isPolishPublicHoliday(dateStr)) return true;
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const utcDate = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const day = utcDate.getUTCDay();
  return day === 0 || day === 6; // niedziela lub sobota
}

export function evChargingLossFactor(chargerKw: number): number {
  if (chargerKw <= 2.5) return 1.16;
  if (chargerKw <= 4.0) return 1.12;
  if (chargerKw <= 7.5) return 1.09;
  return 1.07;
}

export function calculateEvSession(input: EvSessionInput): EvSessionOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const distAndMargin = op.distFeeBrutto + 0.06;
  const lossFactor = evChargingLossFactor(input.chargerKw);
  const lossPct = Math.round((lossFactor - 1) * 100);
  const gridKwh = Number((input.needKwh * lossFactor).toFixed(1));
  const hoursNeeded = Math.max(
    1,
    Math.min(10, Math.ceil(gridKwh / Math.max(input.chargerKw, 0.1))),
  );
  const unitRate = input.window ? input.window.avgBrutto + distAndMargin : 0;
  const sessionCostPln = Number((gridKwh * unitRate).toFixed(2));
  const costPer100Km = Number((18 * lossFactor * unitRate).toFixed(2));

  return {
    lossFactor,
    lossPct,
    gridKwh,
    hoursNeeded,
    sessionCostPln,
    costPer100Km,
    highPowerWarning: input.chargerKw >= 11,
  };
}

export function evaluateBessArbitrageToday(
  input: BessArbitrageInput,
): BessArbitrageOutput {
  const rte = 0.86; // AC-DC-AC round-trip efficiency
  const dod = 0.8;
  const lfpCycles = 4500;
  const degradationPerKwh =
    input.bessKwh > 0
      ? Number((input.bessCostPln / (input.bessKwh * dod * lfpCycles)).toFixed(2))
      : 0.4;

  const effectiveSpread = input.peakBrutto - input.cheapBrutto / rte;
  const netProfitPerKwh = Number((effectiveSpread - degradationPerKwh).toFixed(2));
  const breakEvenSpreadPln = Number(
    (input.cheapBrutto / rte - input.cheapBrutto + degradationPerKwh).toFixed(2),
  );
  const profitableToChargeFromGrid = netProfitPerKwh > 0.02;

  if (profitableToChargeFromGrid) {
    return {
      rtePct: Math.round(rte * 100),
      degradationPerKwh,
      effectiveSpread: Number(effectiveSpread.toFixed(2)),
      netProfitPerKwh,
      breakEvenSpreadPln,
      profitableToChargeFromGrid: true,
      verdictTitle: 'TAK — dziś arbitraż z sieci się opłaca',
      verdictNote: `Po odjęciu strat falownika (sprawność ${Math.round(rte * 100)}%) i kosztu zużycia ogniw LFP (~${degradationPerKwh.toFixed(2).replace('.', ',')} zł/kWh) zostaje ok. +${netProfitPerKwh.toFixed(2).replace('.', ',')} zł czystego zysku na każdej przepuszczonej kWh.`,
    };
  }

  return {
    rtePct: Math.round(rte * 100),
    degradationPerKwh,
    effectiveSpread: Number(effectiveSpread.toFixed(2)),
    netProfitPerKwh,
    breakEvenSpreadPln,
    profitableToChargeFromGrid: false,
    verdictTitle: 'NIE — dziś nie ładuj baterii z sieci',
    verdictNote: `Dzisiejsza różnica cen jest zbyt mała. Aby pokryć straty falownika (${Math.round(rte * 100)}%) i degradację ogniw LFP (~${degradationPerKwh.toFixed(2).replace('.', ',')} zł/kWh), potrzebny jest spread co najmniej ${breakEvenSpreadPln.toFixed(2).replace('.', ',')} zł/kWh.`,
  };
}

export function detectOperatorByZip(rawZip: string): OperatorId | null {
  const digits = String(rawZip || '').replace(/\D/g, '');
  if (digits.length < 2) return null;
  const prefix = Number(digits.slice(0, 2));
  if (prefix >= 0 && prefix <= 4) return 'eon';
  if (prefix >= 30 && prefix <= 59) return 'tauron';
  if (prefix >= 60 && prefix <= 74) return 'enea';
  if (prefix >= 75 && prefix <= 89) return 'energa';
  return 'pge';
}

export function findBestWindow(
  hourly: HourlyPrice[],
  lengthHours: number,
): PriceWindow | null {
  if (!Array.isArray(hourly) || hourly.length < lengthHours || lengthHours <= 0) {
    return null;
  }
  let best: PriceWindow = {
    start: 0,
    end: lengthHours,
    avgNetto: Infinity,
    avgBrutto: Infinity,
  };
  for (let i = 0; i <= hourly.length - lengthHours; i++) {
    let sum = 0;
    for (let j = 0; j < lengthHours; j++) {
      sum += hourly[i + j].netto_kwh;
    }
    const avg = sum / lengthHours;
    if (avg < best.avgNetto) {
      best = {
        start: hourly[i].hour,
        end: (hourly[i + lengthHours - 1].hour + 1) % 24,
        avgNetto: Number(avg.toFixed(4)),
        avgBrutto: Number((avg * 1.23).toFixed(4)),
      };
    }
  }
  return best;
}

export function findBestWindowInRange(
  hourly: HourlyPrice[],
  lengthHours: number,
  startHour: number,
  endHourExclusive: number,
): PriceWindow | null {
  if (!Array.isArray(hourly) || hourly.length === 0 || lengthHours <= 0) {
    return null;
  }

  let ordered: HourlyPrice[];
  if (startHour < endHourExclusive) {
    ordered = hourly
      .filter((h) => h.hour >= startHour && h.hour < endHourExclusive)
      .sort((a, b) => a.hour - b.hour);
  } else {
    const late = hourly
      .filter((h) => h.hour >= startHour)
      .sort((a, b) => a.hour - b.hour);
    const early = hourly
      .filter((h) => h.hour < endHourExclusive)
      .sort((a, b) => a.hour - b.hour);
    ordered = [...late, ...early];
  }

  return findBestWindow(ordered, lengthHours);
}

export function estimateBillCheck(input: BillCheckInput): BillCheckOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const monthly = Math.max(0, input.monthlyBillPln);
  const annualBillPln = Math.round(monthly * 12);
  const g11Rate = op.g11EnergyBrutto + op.distFeeBrutto;
  const estimatedKwh = Math.round(annualBillPln / Math.max(g11Rate, 0.1));

  const dynMargin = 0.06;
  const avgFull = Math.max(0.5, input.rollingAvgBrutto + op.distFeeBrutto + dynMargin);
  const spreadFull = Math.max(0, input.rollingPeakBrutto - input.rollingCheapBrutto);
  const spreadFactor = Math.min(1.2, Math.max(0.75, spreadFull / avgFull / 0.32));

  let minPct = 0.12;
  let basePct = 0.14;
  let maxPct = 0.16;

  if (input.profile === 'pv') {
    minPct = 0.18;
    basePct = 0.21;
    maxPct = 0.24;
  } else if (input.profile === 'heat_ev') {
    minPct = 0.22;
    basePct = 0.26;
    maxPct = 0.3;
  }

  const worthSwitching = !(input.profile === 'standard' && monthly <= 180);
  const effectivePct = worthSwitching
    ? Math.min(maxPct, Math.max(minPct, basePct * spreadFactor))
    : 0.05;

  const potentialAnnualSavingsPln = Math.round(annualBillPln * effectivePct);
  const conservativeSavingsPln = Math.round(potentialAnnualSavingsPln * 0.65);
  const optimisticSavingsPln = Math.round(potentialAnnualSavingsPln * 1.25);
  const freeMonthsEquivalent = Number(
    (potentialAnnualSavingsPln / Math.max(monthly, 1)).toFixed(1),
  );
  const savingsPct = Math.round(effectivePct * 100);

  if (!worthSwitching) {
    return {
      annualBillPln,
      estimatedKwh,
      potentialAnnualSavingsPln,
      conservativeSavingsPln,
      optimisticSavingsPln,
      freeMonthsEquivalent,
      savingsPct,
      worthSwitching: false,
      verdictTitle: `Przy rachunku ${monthly} zł/mies. zostań przy taryfie G11`,
      verdictNote:
        'Różnica wyniosłaby tylko ok. kilka–kilkanaście zł miesięcznie. Przy tak niskim zużyciu zmiana taryfy na dynamiczną nie zwróci czasu ani wysiłku.',
    };
  }

  const verdictTitle =
    input.profile === 'heat_ev'
      ? 'W Twoim domu zmiana taryfy i omijanie szczytów dają duży zysk'
      : input.profile === 'pv'
        ? 'Przy fotowoltaice unikasz strat na taniej sprzedaży w południe'
        : `Przy rachunku ${monthly} zł/mies. realnie przepłacasz w godzinach szczytu`;

  const verdictNote =
    input.profile === 'heat_ev'
      ? 'Pompa ciepła i ładowanie EV pozwalają przenosić większość dużego zużycia na tanie okna doby bez żadnej zmiany nawyków.'
      : input.profile === 'pv'
        ? 'Przesuwając duże urządzenia na godziny słoneczne i tanie okna, kupujesz mniej drogiego prądu z sieci w wieczornym szczycie.'
        : 'Używając taryfy dwustrefowej (G12w) lub dynamicznej i omijając wieczorny szczyt, zostawiasz realną kwotę w domowym budżecie.';

  return {
    annualBillPln,
    estimatedKwh,
    potentialAnnualSavingsPln,
    conservativeSavingsPln,
    optimisticSavingsPln,
    freeMonthsEquivalent,
    savingsPct,
    worthSwitching: true,
    verdictTitle,
    verdictNote,
  };
}

export function findWorstWindow(
  hourly: HourlyPrice[],
  lengthHours: number,
): PriceWindow | null {
  if (!Array.isArray(hourly) || hourly.length < lengthHours || lengthHours <= 0) {
    return null;
  }
  let worst: PriceWindow = {
    start: 0,
    end: lengthHours,
    avgNetto: -Infinity,
    avgBrutto: -Infinity,
  };
  for (let i = 0; i <= hourly.length - lengthHours; i++) {
    let sum = 0;
    for (let j = 0; j < lengthHours; j++) {
      sum += hourly[i + j].netto_kwh;
    }
    const avg = sum / lengthHours;
    if (avg > worst.avgNetto) {
      worst = {
        start: hourly[i].hour,
        end: (hourly[i + lengthHours - 1].hour + 1) % 24,
        avgNetto: Number(avg.toFixed(4)),
        avgBrutto: Number((avg * 1.23).toFixed(4)),
      };
    }
  }
  return worst;
}

export function parseQuarterHours(
  rows: Array<{ period?: string; rce_pln?: number | string }>,
): QuarterHourPrice[] {
  const out: QuarterHourPrice[] = [];
  for (const row of rows || []) {
    const period = String(row.period || '').trim();
    const hour = Number(period.slice(0, 2));
    const minute = Number(period.slice(3, 5));
    const priceMwh = Number(row.rce_pln);
    if (
      Number.isNaN(hour) ||
      hour < 0 ||
      hour > 23 ||
      Number.isNaN(priceMwh) ||
      !Number.isFinite(priceMwh)
    ) {
      continue;
    }
    const quarter = Number.isNaN(minute) ? 0 : Math.floor(minute / 15);
    const nettoKwh = priceMwh / 1000;
    const bruttoKwh = nettoKwh * 1.23;
    out.push({
      period: period || `${String(hour).padStart(2, '0')}:00`,
      hour,
      quarter,
      rce_mwh: Number(priceMwh.toFixed(2)),
      netto_kwh: Number(nettoKwh.toFixed(4)),
      brutto_kwh: Number(bruttoKwh.toFixed(4)),
    });
  }
  return out;
}

export function aggregateQuarterHoursToHourly(
  rows: Array<{ period?: string; rce_pln?: number | string }>,
): HourlyPrice[] {
  const quarters = parseQuarterHours(rows);
  const buckets: number[][] = Array.from({ length: 24 }, () => []);
  for (const q of quarters) {
    buckets[q.hour].push(q.rce_mwh);
  }

  const hourly: HourlyPrice[] = [];
  for (let h = 0; h < 24; h++) {
    if (buckets[h].length === 0) continue;
    const avgMwh = buckets[h].reduce((a, b) => a + b, 0) / buckets[h].length;
    const nettoKwh = avgMwh / 1000;
    const bruttoKwh = nettoKwh * 1.23;
    hourly.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rce_mwh: Number(avgMwh.toFixed(2)),
      netto_kwh: Number(nettoKwh.toFixed(4)),
      brutto_kwh: Number(bruttoKwh.toFixed(4)),
    });
  }
  return hourly;
}

export function summarizeHourlyDay(
  dateStr: string,
  hourly: HourlyPrice[],
  publicationTs: string | null = null,
): DayPrices {
  let summary: DaySummary | null = null;
  if (hourly.length > 0) {
    const sorted = [...hourly].sort((a, b) => a.netto_kwh - b.netto_kwh);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const avgNetto =
      hourly.reduce((acc, item) => acc + item.netto_kwh, 0) / hourly.length;

    summary = {
      min,
      max,
      avg_netto_kwh: Number(avgNetto.toFixed(4)),
      avg_brutto_kwh: Number((avgNetto * 1.23).toFixed(4)),
      spread_brutto_kwh: Number((max.brutto_kwh - min.brutto_kwh).toFixed(4)),
      best_2h_window: findBestWindow(hourly, 2),
      best_3h_window: findBestWindow(hourly, 3),
      best_4h_window: findBestWindow(hourly, 4),
      worst_3h_window: findWorstWindow(hourly, 3),
      publication_ts: publicationTs,
    };
  }
  return {
    date: dateStr,
    available: hourly.length > 0,
    hourly,
    summary,
  };
}

export function getSolarWindowStats(hourly: HourlyPrice[]): SolarWindowStats | null {
  const solar = hourly.filter((h) => h.hour >= 10 && h.hour <= 15);
  if (solar.length === 0) return null;
  const avgNettoKwh = Number(
    (solar.reduce((a, b) => a + b.netto_kwh, 0) / solar.length).toFixed(4),
  );
  // Zgodnie z ustawą o OZE, w net-billingu ujemne ceny RCE są obcinane do 0,00 zł
  const netBillingAvgSellNetto = Number(
    (solar.reduce((a, b) => a + Math.max(0, b.netto_kwh), 0) / solar.length).toFixed(4),
  );
  const minNettoKwh = Math.min(...solar.map((h) => h.netto_kwh));
  const lowPriceHours = hourly
    .filter((h) => h.netto_kwh <= 0.05)
    .map((h) => h.hour);
  return {
    avgNettoKwh,
    netBillingAvgSellNetto,
    minNettoKwh,
    lowPriceHours,
    hasNegativeOrZero: lowPriceHours.length > 0,
  };
}

export function calculateSavings(input: SavingsInput): SavingsOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const distFee = op.distFeeBrutto;
  const dynMargin = 0.06;
  const rte = 0.86; // realistyczna sprawność AC-DC-AC dla BESS LFP
  const evKwh = (input.evKmPerYear / 100) * 18;
  const totalKwh = input.houseKwh + evKwh;

  // Produkcja PV (~950 kWh rocznie z 1 kWp w Polsce)
  const pvGenKwh = Math.max(0, input.pvKwp) * 950;
  const rceNettoSell = Math.max(0.15, (input.avgEnergyBrutto / 1.23) * 0.78);

  const selfNoBess = Math.min(totalKwh, pvGenKwh * 0.3);
  const exportNoBess = Math.max(0, pvGenKwh - selfNoBess);
  const gridImportNoBess = Math.max(0, totalKwh - selfNoBess);
  const evGridShare = totalKwh > 0 ? evKwh / totalKwh : 0;

  const g11Rate = op.g11EnergyBrutto + distFee;
  const costG11 = Math.max(
    0,
    gridImportNoBess * g11Rate - exportNoBess * rceNettoSell,
  );

  // Taryfa G12w (noce, 13–15, weekendy i polskie święta ustawowe)
  const g12wOffPeakShare = input.evKmPerYear > 0 ? 0.68 : 0.55;
  const g12wOffPeakRate = 0.48 + distFee * 0.62;
  const g12wPeakRate = 0.76 + distFee * 1.15;
  const g12wBlendedRate =
    g12wOffPeakShare * g12wOffPeakRate + (1 - g12wOffPeakShare) * g12wPeakRate;
  const costG12w = Math.max(
    0,
    gridImportNoBess * g12wBlendedRate - exportNoBess * rceNettoSell,
  );

  const costDynamicNoBess = Math.max(
    0,
    gridImportNoBess * (1 - evGridShare) * (input.avgEnergyBrutto + dynMargin + distFee) +
      gridImportNoBess * evGridShare * (input.cheapEnergyBrutto + dynMargin + distFee) -
      exportNoBess * rceNettoSell,
  );

  const extraPvSelfCap = input.bessKwh * 180;
  const extraPvSelf = Math.min(
    Math.max(0, totalKwh - selfNoBess),
    exportNoBess * 0.6,
    extraPvSelfCap,
  );
  const pvBessGainPerKwh = Math.max(
    0,
    input.avgEnergyBrutto + dynMargin + distFee - rceNettoSell / rte,
  );
  const annualPvBessGain = extraPvSelf * pvBessGainPerKwh;

  const remainingGridHouse = Math.max(0, input.houseKwh - selfNoBess - extraPvSelf);
  const shiftedKwh = Math.min(remainingGridHouse * 0.75, input.bessKwh * 0.8 * 240);
  const arbitrageGainPerKwh = Math.max(
    0,
    input.peakEnergyBrutto - input.cheapEnergyBrutto / rte,
  );
  const annualBessArbitrage = shiftedKwh * arbitrageGainPerKwh + annualPvBessGain;

  const costDynamicWithBess = Math.max(0, costDynamicNoBess - annualBessArbitrage);
  const annualSavingsVsG11 = costG11 - costDynamicWithBess;

  const bessPaybackYears =
    input.bessKwh > 0 && annualBessArbitrage > 50
      ? Number((input.bessCostPln / annualBessArbitrage).toFixed(1))
      : null;

  const evCostPer100Km = Number(
    (18 * (input.cheapEnergyBrutto + dynMargin + distFee)).toFixed(2),
  );

  return {
    costG11: Math.round(costG11),
    costG12w: Math.round(costG12w),
    costDynamicNoBess: Math.round(costDynamicNoBess),
    costDynamicWithBess: Math.round(costDynamicWithBess),
    annualSavingsVsG11: Math.round(annualSavingsVsG11),
    annualBessArbitrage: Math.round(annualBessArbitrage),
    bessPaybackYears,
    evCostPer100Km,
  };
}

export function calculateSeasonalSavings(
  input: Omit<SavingsInput, 'avgEnergyBrutto' | 'cheapEnergyBrutto' | 'peakEnergyBrutto'>,
  monthlyProfile: MonthlyPseStats[],
): SeasonalSavingsOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const distFee = op.distFeeBrutto;
  const dynMargin = 0.06;
  const rte = 0.86;
  const evAnnualKwh = (input.evKmPerYear / 100) * 18;
  const pvAnnualKwh = Math.max(0, input.pvKwp) * 950;
  const g11Rate = op.g11EnergyBrutto + distFee;

  const g12wOffPeakShare = input.evKmPerYear > 0 ? 0.68 : 0.55;
  const g12wOffPeakRate = 0.48 + distFee * 0.62;
  const g12wPeakRate = 0.76 + distFee * 1.15;
  const g12wBlendedRate =
    g12wOffPeakShare * g12wOffPeakRate + (1 - g12wOffPeakShare) * g12wPeakRate;

  let totalG11 = 0;
  let totalG12w = 0;
  let totalDynNoBess = 0;
  let totalDynWithBess = 0;
  let totalBessGain = 0;
  let weightedEvCheapSum = 0;

  const monthlyBreakdown: MonthlySavingsPoint[] = [];

  for (let i = 0; i < 12; i++) {
    const stats = monthlyProfile[i] || monthlyProfile[monthlyProfile.length - 1];
    const pvWeight = POLISH_PV_MONTHLY_WEIGHTS[i] ?? 1 / 12;
    const loadWeight = POLISH_LOAD_MONTHLY_WEIGHTS[i] ?? 1 / 12;

    const mHouseKwh = input.houseKwh * loadWeight;
    const mEvKwh = evAnnualKwh / 12;
    const mTotalLoad = mHouseKwh + mEvKwh;
    const mPvKwh = pvAnnualKwh * pvWeight;

    const mSellNetto = Math.max(0, stats.solarNetto);
    const mCheapBuy = Math.max(0, stats.cheapBrutto);
    const mAvgBuy = Math.max(0, stats.avgBrutto);
    const mPeakBuy = Math.max(0, stats.peakBrutto);
    weightedEvCheapSum += mCheapBuy;

    const mSelfNoBess = Math.min(mTotalLoad, mPvKwh * 0.3);
    const mExportNoBess = Math.max(0, mPvKwh - mSelfNoBess);
    const mImportNoBess = Math.max(0, mTotalLoad - mSelfNoBess);
    const mEvShare = mTotalLoad > 0 ? mEvKwh / mTotalLoad : 0;

    const mG11 = Math.max(0, mImportNoBess * g11Rate - mExportNoBess * mSellNetto);
    const mG12w = Math.max(
      0,
      mImportNoBess * g12wBlendedRate - mExportNoBess * mSellNetto,
    );

    const mDynNoBess = Math.max(
      0,
      mImportNoBess * (1 - mEvShare) * (mAvgBuy + dynMargin + distFee) +
        mImportNoBess * mEvShare * (mCheapBuy + dynMargin + distFee) -
        mExportNoBess * mSellNetto,
    );

    // Z magazynem: dodatkowa autokonsumpcja PV + arbitraż z sieci w danym miesiącu
    const mExtraPvCap = input.bessKwh * 18; // ~18 cykli słonecznych mies. średnio w skali roku
    const mExtraPvSelf = Math.min(
      Math.max(0, mTotalLoad - mSelfNoBess),
      mExportNoBess * 0.65,
      mExtraPvCap * (pvWeight * 12),
    );
    const mPvGainPerKwh = Math.max(0, mAvgBuy + dynMargin + distFee - mSellNetto / rte);
    const mPvBessGain = mExtraPvSelf * mPvGainPerKwh;

    const mRemainingGrid = Math.max(0, mHouseKwh - mSelfNoBess - mExtraPvSelf);
    const mShiftedKwh = Math.min(mRemainingGrid * 0.72, input.bessKwh * 0.8 * 20);
    const mArbPerKwh = Math.max(0, mPeakBuy - mCheapBuy / rte);
    const mBessGain = mShiftedKwh * mArbPerKwh + mPvBessGain;

    const mDynWithBess = Math.max(0, mDynNoBess - mBessGain);

    totalG11 += mG11;
    totalG12w += mG12w;
    totalDynNoBess += mDynNoBess;
    totalDynWithBess += mDynWithBess;
    totalBessGain += mBessGain;

    monthlyBreakdown.push({
      month: i + 1,
      label: stats.label,
      savingsPln: Math.round(mG11 - mDynWithBess),
      pvKwh: Math.round(mPvKwh),
    });
  }

  const baseAnnualSavingsPln = Math.round(totalG11 - totalDynWithBess);
  const conservativeAnnualSavingsPln = Math.round(
    baseAnnualSavingsPln >= 0
      ? baseAnnualSavingsPln * 0.65
      : baseAnnualSavingsPln * 1.15,
  );
  const optimisticAnnualSavingsPln = Math.round(
    baseAnnualSavingsPln >= 0
      ? baseAnnualSavingsPln * 1.25
      : baseAnnualSavingsPln * 0.85,
  );

  const bessPaybackYears =
    input.bessKwh > 0 && totalBessGain > 50
      ? Number((input.bessCostPln / totalBessGain).toFixed(1))
      : null;

  const avgEvCheap = weightedEvCheapSum / 12;
  const evCostPer100Km = Number(
    (18 * (avgEvCheap + dynMargin + distFee)).toFixed(2),
  );

  return {
    costG11: Math.round(totalG11),
    costG12w: Math.round(totalG12w),
    costDynamicNoBess: Math.round(totalDynNoBess),
    costDynamicWithBess: Math.round(totalDynWithBess),
    conservativeAnnualSavingsPln,
    baseAnnualSavingsPln,
    optimisticAnnualSavingsPln,
    annualBessArbitrage: Math.round(totalBessGain),
    bessPaybackYears,
    evCostPer100Km,
    monthlyBreakdown,
  };
}

export type BillTariffType = 'G11' | 'G12' | 'G12w' | 'dynamic';

export interface UserBillEntry {
  id: string;
  period: string;
  kwh: number;
  amountPln: number;
  tariff: BillTariffType;
}

export interface UserBillsAnalysis {
  billCount: number;
  totalKwh: number;
  totalPln: number;
  effectiveRatePerKwh: number;
  operatorReferenceRate: number;
  diffVsReferencePct: number;
  projectedAnnualKwh: number;
  projectedAnnualPln: number;
  trendPct: number | null;
  insights: string[];
}

export function analyzeUserBills(
  bills: UserBillEntry[],
  operatorId: OperatorId,
): UserBillsAnalysis {
  const op = OPERATORS[operatorId] || OPERATORS.tauron;
  const operatorReferenceRate = Number(
    (op.g11EnergyBrutto + op.distFeeBrutto).toFixed(2),
  );

  const valid = (Array.isArray(bills) ? bills : [])
    .filter(
      (b) =>
        b &&
        Number.isFinite(b.kwh) &&
        Number.isFinite(b.amountPln) &&
        b.kwh > 0 &&
        b.amountPln > 0,
    )
    .sort((a, b) => a.period.localeCompare(b.period));

  if (valid.length === 0) {
    return {
      billCount: 0,
      totalKwh: 0,
      totalPln: 0,
      effectiveRatePerKwh: 0,
      operatorReferenceRate,
      diffVsReferencePct: 0,
      projectedAnnualKwh: 0,
      projectedAnnualPln: 0,
      trendPct: null,
      insights: [
        'Dodaj co najmniej jeden rachunek (lub wczytaj przykład), aby zobaczyć realną średnią cenę za kWh i porównanie z taryfą G11 operatora.',
      ],
    };
  }

  const billCount = valid.length;
  const totalKwh = Number(
    valid.reduce((acc, item) => acc + item.kwh, 0).toFixed(1),
  );
  const totalPln = Number(
    valid.reduce((acc, item) => acc + item.amountPln, 0).toFixed(2),
  );
  const effectiveRatePerKwh = Number((totalPln / totalKwh).toFixed(2));
  const diffVsReferencePct = Math.round(
    ((effectiveRatePerKwh - operatorReferenceRate) / operatorReferenceRate) * 100,
  );
  const projectedAnnualKwh = Math.round((totalKwh / billCount) * 12);
  const projectedAnnualPln = Math.round((totalPln / billCount) * 12);

  let trendPct: number | null = null;
  if (billCount >= 2) {
    const latest = valid[valid.length - 1];
    const earlier = valid.slice(0, -1);
    const earlierMeanKwh =
      earlier.reduce((acc, item) => acc + item.kwh, 0) / earlier.length;
    if (earlierMeanKwh > 0) {
      trendPct = Math.round(((latest.kwh - earlierMeanKwh) / earlierMeanKwh) * 100);
    }
  }

  const insights: string[] = [];
  if (diffVsReferencePct > 5) {
    insights.push(
      `Twoja efektywna stawka (${effectiveRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) jest o ${diffVsReferencePct}% wyższa niż bazowa taryfa G11 dla ${op.name} (${operatorReferenceRate.toFixed(2).replace('.', ',')} zł/kWh). Warto sprawdzić na fakturze udział opłat stałych i handlowych.`,
    );
  } else if (diffVsReferencePct < -5) {
    insights.push(
      `Płacisz średnio o ${Math.abs(diffVsReferencePct)}% mniej za kWh niż standardowa taryfa G11 w ${op.name} (${operatorReferenceRate.toFixed(2).replace('.', ',')} zł/kWh).`,
    );
  } else {
    insights.push(
      `Twoja średnia cena (${effectiveRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) jest zbliżona do standardowej stawki G11 dla ${op.name} (${operatorReferenceRate.toFixed(2).replace('.', ',')} zł/kWh).`,
    );
  }

  if (trendPct !== null) {
    if (trendPct >= 10) {
      insights.push(
        `Ostatni wpis (${valid[valid.length - 1].period}) wykazuje zużycie wyższe o +${trendPct}% względem średniej z poprzednich miesięcy — typowe przy sezonie grzewczym lub dodatkowym urządzeniu.`,
      );
    } else if (trendPct <= -10) {
      insights.push(
        `Ostatni wpis (${valid[valid.length - 1].period}) wykazuje spadek zużycia o ${trendPct}% względem średniej z poprzednich miesięcy.`,
      );
    } else {
      insights.push(
        `Zużycie w ostatnim okresie (${valid[valid.length - 1].period}) jest stabilne (${trendPct > 0 ? `+${trendPct}%` : `${trendPct}%`} względem wcześniejszej średniej).`,
      );
    }
  }

  if (projectedAnnualKwh >= 4000) {
    insights.push(
      `Przy rocznym zużyciu ok. ${projectedAnnualKwh.toLocaleString('pl-PL')} kWh warto porównać w zakładce PV i Magazyn potencjalny efekt przejścia na taryfę G12w lub dynamiczną.`,
    );
  } else if (billCount < 4) {
    insights.push(
      'Uwaga metodologiczna: prognoza roczna jest prostym przeliczeniem średniej z wpisanych rachunków. Dla lepszej dokładności dodaj co najmniej 4–6 miesięcy (zima i lato).',
    );
  } else {
    insights.push(
      `Przy obecnym profilu (${projectedAnnualKwh.toLocaleString('pl-PL')} kWh/rok) prognozowany wydatek roczny wynosi ok. ${projectedAnnualPln.toLocaleString('pl-PL')} zł.`,
    );
  }

  return {
    billCount,
    totalKwh,
    totalPln,
    effectiveRatePerKwh,
    operatorReferenceRate,
    diffVsReferencePct,
    projectedAnnualKwh,
    projectedAnnualPln,
    trendPct,
    insights,
  };
}
