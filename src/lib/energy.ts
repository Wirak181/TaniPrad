export type OperatorId = 'tauron' | 'pge' | 'enea' | 'energa' | 'eon';

export interface OperatorInfo {
  id: OperatorId;
  name: string;
  region: string;
  distFeeBrutto: number;
  g11EnergyBrutto: number;
  /** Orientacyjna miesięczna podstawa opłat stałych brutto dla przyłącza 1-fazowego (sieciowa stała 1-f + abonament, bez opłaty mocowej URE). */
  fixedMonthlyBase1fBrutto: number;
  /** Orientacyjna miesięczna podstawa opłat stałych brutto dla przyłącza 3-fazowego (sieciowa stała 3-f + abonament, bez opłaty mocowej URE). */
  fixedMonthlyBaseBrutto: number;
  slug: string;
}

/** Realna średnia marża sprzedawcy w taryfach dynamicznych (zł/kWh brutto, 2026). */
export const DEFAULT_DYNAMIC_MARGIN_BRUTTO = 0.1;

/** Ustawowy współczynnik korekcyjny depozytu prosumenckiego przy rozliczeniu godzinowym RCE (od VII 2024). */
export const NET_BILLING_DEPOSIT_FACTOR = 1.23;

export const OPERATORS: Record<OperatorId, OperatorInfo> = {
  tauron: {
    id: 'tauron',
    name: 'Tauron',
    region: 'Polska Południowa (Dolny Śląsk, Opolskie, Śląsk, Małopolska)',
    distFeeBrutto: 0.43,
    g11EnergyBrutto: 0.62,
    fixedMonthlyBase1fBrutto: 13.5,
    fixedMonthlyBaseBrutto: 20,
    slug: 'taryfa-dynamiczna-tauron',
  },
  pge: {
    id: 'pge',
    name: 'PGE',
    region: 'Polska Centralna i Wschodnia (Mazowsze, Łódzkie, Lubelskie, Podlasie, Podkarpacie)',
    distFeeBrutto: 0.45,
    g11EnergyBrutto: 0.62,
    fixedMonthlyBase1fBrutto: 14.5,
    fixedMonthlyBaseBrutto: 21,
    slug: 'taryfa-dynamiczna-pge',
  },
  enea: {
    id: 'enea',
    name: 'Enea',
    region: 'Polska Zachodnia (Wielkopolska, Lubuskie, Pomorze Zachodnie, Bydgoszcz i zach. Kujawy)',
    distFeeBrutto: 0.41,
    g11EnergyBrutto: 0.62,
    fixedMonthlyBase1fBrutto: 12.5,
    fixedMonthlyBaseBrutto: 19,
    slug: 'taryfa-dynamiczna-enea',
  },
  energa: {
    id: 'energa',
    name: 'Energa',
    region: 'Polska Północna (Pomorze, Warmia i Mazury, Toruń, Kalisz, Konin, Płock)',
    distFeeBrutto: 0.46,
    g11EnergyBrutto: 0.62,
    fixedMonthlyBase1fBrutto: 14.5,
    fixedMonthlyBaseBrutto: 21,
    slug: 'taryfa-dynamiczna-energa',
  },
  eon: {
    id: 'eon',
    name: 'E.ON',
    region: 'Warszawa (m.st. Warszawa)',
    distFeeBrutto: 0.39,
    g11EnergyBrutto: 0.62,
    fixedMonthlyBase1fBrutto: 15,
    fixedMonthlyBaseBrutto: 22,
    slug: 'taryfa-dynamiczna-eon',
  },
};

/**
 * Orientacyjne miesięczne opłaty stałe brutto na 2026 r. (opłata abonamentowa,
 * sieciowa stała dla przyłącza 1- lub 3-fazowego oraz progowa opłata mocowa URE
 * według 4 przedziałów zużycia rocznego; opłata przejściowa zniesiona od 1.01.2026).
 */
export function estimateMonthlyFixedFeeBrutto(
  operatorId: OperatorId,
  annualKwh: number,
  phases?: 1 | 3,
): number {
  const op = OPERATORS[operatorId] || OPERATORS.tauron;
  const kwh = Math.max(0, Number.isFinite(annualKwh) ? annualKwh : 0);
  let capacityFeeBrutto = 29.58;
  if (kwh < 500) capacityFeeBrutto = 5.28;
  else if (kwh < 1200) capacityFeeBrutto = 12.68;
  else if (kwh < 2800) capacityFeeBrutto = 21.13;
  const resolvedPhases: 1 | 3 = phases ?? (kwh >= 2800 ? 3 : 1);
  const base =
    resolvedPhases === 1
      ? op.fixedMonthlyBase1fBrutto
      : op.fixedMonthlyBaseBrutto;
  return Number((base + capacityFeeBrutto).toFixed(2));
}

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
  /**
   * Liczba kwadransów PSE, z których uśredniono godzinę (opcjonalne dla
   * wstecznej kompatybilności danych budowanych ręcznie). Pełny dzień ma 4;
   * w dobie jesiennej zmiany czasu godz. 02:00 ma 8.
   */
  quartersCount?: number;
  /**
   * false, gdy godzina powstała z mniej niż 4 kwadransów — średnia jest wtedy
   * orientacyjna i UI powinno to oznaczyć, zamiast pokazywać ją jak pełną.
   */
  complete?: boolean;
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
  habitLevel?: HabitLevel;
}

export type HabitLevel = 'none' | 'moderate' | 'automated';

/**
 * Dokładny próg udziału taniej strefy (%), od którego G12/G12w wychodzi
 * na zero względem stałej taryfy G11 dla wybranego operatora OSD.
 */
export function computeG12BreakEvenPct(operatorId: OperatorId): number {
  const op = OPERATORS[operatorId] || OPERATORS.tauron;
  const g11 = op.g11EnergyBrutto + op.distFeeBrutto;
  const g12Off = 0.48 + op.distFeeBrutto * 0.62;
  const g12Peak = 0.76 + op.distFeeBrutto * 1.15;
  return Number((((g12Peak - g11) / (g12Peak - g12Off)) * 100).toFixed(1));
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

export type BillProfile = 'flat' | 'standard' | 'pv' | 'heat_ev';

export type RecommendedTariff = 'G11' | 'G12' | 'G12w' | 'dynamic' | 'dynamic_bess';

export interface BillCheckInput {
  monthlyBillPln: number;
  profile: BillProfile;
  operatorId: OperatorId;
  rollingAvgBrutto: number;
  rollingCheapBrutto: number;
  rollingPeakBrutto: number;
  /** Gdy przekazany, szybki test używa dokładnie tego samego silnika co zakładka PV i Magazyn. */
  monthlyProfile?: MonthlyPseStats[];
  currentTariff?: BillTariffType;
  habitLevel?: HabitLevel;
}

export interface BillCheckOutput {
  annualBillPln: number;
  estimatedKwh: number;
  estimatedFixedMonthlyPln: number;
  potentialAnnualSavingsPln: number;
  conservativeSavingsPln: number;
  optimisticSavingsPln: number;
  freeMonthsEquivalent: number;
  savingsPct: number;
  worthSwitching: boolean;
  recommendedTariff: Exclude<RecommendedTariff, 'dynamic_bess'>;
  g12wAnnualSavingsPln: number;
  dynamicAnnualSavingsPln: number;
  estimatedG11AnnualPln?: number;
  estimatedDynamicAnnualPln?: number;
  breakEvenOffPeakPct?: number;
  slipAnnualLossPln?: number;
  dynamicPassiveLossPln?: number;
  slipScenarioLabel?: string;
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
  costG12: number;
  costG12w: number;
  costDynamicNoBess: number;
  costDynamicWithBess: number;
  fixedAnnualPln: number;
  recommendedTariff: RecommendedTariff;
  recommendedAnnualCost: number;
  recommendedSavingsVsG11: number;
  conservativeAnnualSavingsPln: number;
  baseAnnualSavingsPln: number;
  optimisticAnnualSavingsPln: number;
  /** Różnica roczna (costG11 - costDynamicPassive) przy braku pilnowania godzin (może być ujemna!). */
  noDisciplineAnnualSavingsPln: number;
  annualBessArbitrage: number;
  bessPaybackYears: number | null;
  /** true, gdy zwrot z magazynu przekracza 10 lat (blisko okresu gwarancji ogniw/falownika). */
  bessLongPaybackWarning: boolean;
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
  chargerWarningKind: 'none' | 'single_phase_32a' | 'three_phase_16a';
  chargerWarningText: string | null;
  g11SessionCostPln: number;
  savingVsG11Pln: number;
}

export interface BessArbitrageInput {
  cheapBrutto: number;
  peakBrutto: number;
  bessKwh: number;
  bessCostPln: number;
  operatorId?: OperatorId;
  distFeeBrutto?: number;
  dynMarginBrutto?: number;
}

export interface BessArbitrageOutput {
  rtePct: number;
  degradationPerKwh: number;
  gridLossCostPerKwh: number;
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

// Wigilia (24 grudnia) jest dniem ustawowo wolnym od pracy od 2025 r.
const WIGILIA_HOLIDAY_FROM_YEAR = 2025;

/**
 * Niedziela Wielkanocna dla danego roku — algorytm Computus
 * (anonimowy algorytm gregoriański). Zwraca datę w UTC (tylko dzień).
 */
function easterSundayUtc(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = marzec, 4 = kwiecień
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function utcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Święta ruchome ustawowo wolne od pracy w danym roku:
 * Poniedziałek Wielkanocny (Wielkanoc + 1 dzień) oraz
 * Boże Ciało (Wielkanoc + 60 dni, zawsze czwartek).
 */
function movablePolishHolidays(year: number): Set<string> {
  const easter = easterSundayUtc(year);
  const easterMonday = new Date(easter.getTime() + 1 * 24 * 60 * 60 * 1000);
  const corpusChristi = new Date(easter.getTime() + 60 * 24 * 60 * 60 * 1000);
  return new Set([utcDateString(easterMonday), utcDateString(corpusChristi)]);
}

export function isPolishPublicHoliday(dateStr: string): boolean {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Odrzucamy daty nieistniejące (np. 2026-02-31), które Date.UTC po cichu
  // przesunąłby na kolejny miesiąc.
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return false;
  }
  if (FIXED_POLISH_HOLIDAYS.has(`${match[2]}-${match[3]}`)) return true;
  if (month === 12 && day === 24 && year >= WIGILIA_HOLIDAY_FROM_YEAR) {
    return true; // Wigilia — święto ustawowe od 2025 r.
  }
  return movablePolishHolidays(year).has(dateStr);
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

export type PriceStatusTier = 'cheap' | 'mid' | 'high' | 'unavailable';

/**
 * Status bieżącej ceny względem średniej dziennej.
 *
 * Brak danych (null/undefined/NaN albo średnia równa 0) daje jawny stan
 * 'unavailable' — wcześniej UI podstawiało 0 za brak ceny i brak średniej,
 * przez co 0 <= 0 * 0,9 pokazywało status „tani prąd” przy pustych danych.
 * UI powinno przekazywać null zamiast 0 i dla 'unavailable' pokazać
 * komunikat o braku danych (oraz osobno oznaczyć day.stale === true).
 */
export function getPriceStatusTier(
  currentPrice: number | null | undefined,
  todayAvg: number | null | undefined,
): PriceStatusTier {
  if (
    currentPrice === null ||
    currentPrice === undefined ||
    todayAvg === null ||
    todayAvg === undefined ||
    !Number.isFinite(currentPrice) ||
    !Number.isFinite(todayAvg) ||
    todayAvg === 0
  ) {
    return 'unavailable';
  }
  // Próg ±10% średniej; zapis przez |avg| zachowuje kierunek porównania
  // także przy ujemnej średniej RCE (dla avg > 0 to dokładnie 0,9/1,1 * avg).
  const band = Math.abs(todayAvg) * 0.1;
  if (currentPrice <= todayAvg - band) return 'cheap';
  if (currentPrice >= todayAvg + band) return 'high';
  return 'mid';
}

export function evChargingLossFactor(chargerKw: number): number {
  if (chargerKw <= 2.5) return 1.16;
  if (chargerKw <= 4.0) return 1.12;
  if (chargerKw <= 7.5) return 1.09;
  return 1.07;
}

export function calculateEvSession(input: EvSessionInput): EvSessionOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const distAndMargin = op.distFeeBrutto + DEFAULT_DYNAMIC_MARGIN_BRUTTO;
  const lossFactor = evChargingLossFactor(input.chargerKw);
  const lossPct = Math.round((lossFactor - 1) * 100);
  const gridKwh = Number((input.needKwh * lossFactor).toFixed(1));
  const hoursNeeded = Math.max(
    1,
    Math.ceil(gridKwh / Math.max(input.chargerKw, 0.1)),
  );
  const unitRate = input.window ? input.window.avgBrutto + distAndMargin : 0;
  const sessionCostPln = Number((gridKwh * unitRate).toFixed(2));
  const costPer100Km = Number((18 * lossFactor * unitRate).toFixed(2));
  const g11Rate = op.g11EnergyBrutto + op.distFeeBrutto;
  const g11SessionCostPln = Number((gridKwh * g11Rate).toFixed(2));
  const savingVsG11Pln = input.window
    ? Number((g11SessionCostPln - sessionCostPln).toFixed(2))
    : 0;

  let chargerWarningKind: EvSessionOutput['chargerWarningKind'] = 'none';
  let chargerWarningText: string | null = null;
  if (input.chargerKw >= 7 && input.chargerKw < 10) {
    chargerWarningKind = 'single_phase_32a';
    chargerWarningText =
      'Przyłącze 1-fazowe (32 A): ładowarka 7,4 kW pobiera 32 A z jednej fazy — na typowym polskim przyłączu 25 A pełna moc wyzwoli bezpiecznik przedlicznikowy. Wymaga przyłącza ≥32–40 A lub ograniczenia prądu w ładowarce (np. do 16–20 A).';
  } else if (input.chargerKw >= 10) {
    chargerWarningKind = 'three_phase_16a';
    chargerWarningText =
      'Obciążenie 3-fazowe (3×16 A): sama ładowarka mieści się w 25 A na fazę, ale jednoczesna praca Wallboxa 11 kW oraz piekarnika, płyty indukcyjnej lub pompy ciepła może wyłączyć bezpiecznik główny (zalecany moduł dynamicznego równoważenia mocy DLB).';
  }

  return {
    lossFactor,
    lossPct,
    gridKwh,
    hoursNeeded,
    sessionCostPln,
    costPer100Km,
    highPowerWarning: chargerWarningKind !== 'none',
    chargerWarningKind,
    chargerWarningText,
    g11SessionCostPln,
    savingVsG11Pln,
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

  const distFee =
    input.distFeeBrutto ??
    (input.operatorId
      ? (OPERATORS[input.operatorId] || OPERATORS.tauron).distFeeBrutto
      : OPERATORS.tauron.distFeeBrutto);
  const dynMargin = input.dynMarginBrutto ?? DEFAULT_DYNAMIC_MARGIN_BRUTTO;
  const gridLossCostRaw = (distFee + dynMargin) * (1 / rte - 1);
  const gridLossCostPerKwh = Number(gridLossCostRaw.toFixed(2));

  const effectiveSpread =
    input.peakBrutto - input.cheapBrutto / rte - gridLossCostRaw;
  const netProfitPerKwh = Number(
    (effectiveSpread - degradationPerKwh).toFixed(2),
  );
  const breakEvenSpreadPln = Number(
    (
      (input.cheapBrutto + distFee + dynMargin) * (1 / rte - 1) +
      degradationPerKwh
    ).toFixed(2),
  );
  const profitableToChargeFromGrid = netProfitPerKwh > 0.02;

  if (profitableToChargeFromGrid) {
    return {
      rtePct: Math.round(rte * 100),
      degradationPerKwh,
      gridLossCostPerKwh,
      effectiveSpread: Number(effectiveSpread.toFixed(2)),
      netProfitPerKwh,
      breakEvenSpreadPln,
      profitableToChargeFromGrid: true,
      verdictTitle: 'TAK — dziś arbitraż z sieci się opłaca',
      verdictNote: `Po odjęciu strat falownika (sprawność ${Math.round(rte * 100)}%), kosztu przesyłu i marży od tych strat (~${gridLossCostPerKwh.toFixed(2).replace('.', ',')} zł/kWh) oraz zużycia ogniw LFP (~${degradationPerKwh.toFixed(2).replace('.', ',')} zł/kWh) zostaje ok. +${netProfitPerKwh.toFixed(2).replace('.', ',')} zł czystego zysku na każdej oddanej kWh.`,
    };
  }

  return {
    rtePct: Math.round(rte * 100),
    degradationPerKwh,
    gridLossCostPerKwh,
    effectiveSpread: Number(effectiveSpread.toFixed(2)),
    netProfitPerKwh,
    breakEvenSpreadPln,
    profitableToChargeFromGrid: false,
    verdictTitle: 'NIE — dziś nie ładuj baterii z sieci',
    verdictNote: `Dzisiejsza różnica cen jest zbyt mała. Aby pokryć straty falownika (${Math.round(rte * 100)}%), opłatę dystrybucyjną i marżę od tych strat (~${gridLossCostPerKwh.toFixed(2).replace('.', ',')} zł/kWh) oraz degradację ogniw LFP (~${degradationPerKwh.toFixed(2).replace('.', ',')} zł/kWh), potrzebny jest spread co najmniej ${breakEvenSpreadPln.toFixed(2).replace('.', ',')} zł/kWh.`,
  };
}

export function detectOperatorByZip(rawZip: string): OperatorId | null {
  // Wymagamy kompletnego kodu pocztowego (XX-XXX albo 5 cyfr). Sam prefiks
  // 2-cyfrowy wpisywany w trakcie pisania nie może jeszcze przełączać
  // operatora — np. „00” nie oznacza jeszcze Warszawy (E.ON).
  const match = String(rawZip || '')
    .trim()
    .match(/^(\d{2})-?(\d{3})$/);
  if (!match) return null;
  const prefix = Number(match[1]);
  const zip3 = Number(`${match[1]}${match[2][0]}`);

  // 1. Wyjątki 3-cyfrowe (Oddział Bydgoszcz Enei, Toruń/Kalisz/Konin/Płock Energi,
  //    zachodnia część zachodniopomorskiego Enei).
  if ((zip3 >= 850 && zip3 <= 869) || (zip3 >= 881 && zip3 <= 884)) return 'enea';
  if (
    (zip3 >= 870 && zip3 <= 879) ||
    (zip3 >= 625 && zip3 <= 628) ||
    (zip3 >= 633 && zip3 <= 635) ||
    (zip3 >= 94 && zip3 <= 96)
  ) {
    return 'energa';
  }
  if (zip3 >= 783 && zip3 <= 786) return 'enea';

  // 2. Poprawione zakresy 2-cyfrowe (m.in. Podkarpacie 35–39 → PGE,
  //    Warmia i Mazury 10–14 → Energa, 89 → Energa).
  if (prefix >= 0 && prefix <= 4) return 'eon';
  if ((prefix >= 10 && prefix <= 14) || (prefix >= 75 && prefix <= 84) || prefix === 89) {
    return 'energa';
  }
  if ((prefix >= 30 && prefix <= 34) || (prefix >= 40 && prefix <= 59)) return 'tauron';
  if (prefix >= 35 && prefix <= 39) return 'pge';
  if (prefix >= 60 && prefix <= 74) return 'enea';
  return 'pge';
}

/**
 * Zwraca true, jeśli kod pocztowy leży na rzeczywistej granicy dwóch OSD
 * (warto podpowiedzieć sprawdzenie nazwy dystrybutora w nagłówku faktury).
 */
export function isBorderlineZip(rawZip: string): boolean {
  const match = String(rawZip || '')
    .trim()
    .match(/^(\d{2})-?(\d{3})$/);
  if (!match) return false;
  const prefix = Number(match[1]);
  const zip3 = Number(`${match[1]}${match[2][0]}`);
  return (
    prefix === 5 ||
    prefix === 19 ||
    prefix === 78 ||
    prefix === 88 ||
    prefix === 89 ||
    zip3 === 122
  );
}

export interface FindWindowOptions {
  /**
   * Minimalna godzina startu okna (0–23). Dla danych z dnia bieżącego UI
   * powinno przekazać bieżącą godzinę warszawską (bundle.currentHour),
   * aby planer/EV nie rekomendowały godzin, które już minęły. Dla dnia
   * jutrzejszego opcji nie podajemy. Gdy żadne okno nie spełnia warunku
   * (np. późny wieczór), funkcje zwracają null.
   */
  minStartHour?: number;
}

/**
 * Wspólna implementacja szukania okna. Okno musi składać się z kolejnych
 * godzin (ciągłość modulo 24, więc 22, 23, 0, 1 jest poprawne, ale brakująca
 * godzina w środku — np. wiosenna zmiana czasu — przerywa okno i nie jest
 * „przechodzona”). Kolejność tablicy jest kolejnością okna, więc wywołujący
 * z zakresem przez północ (findBestWindowInRange) układa godziny wcześniej.
 */
function findExtremeWindow(
  hourly: HourlyPrice[],
  lengthHours: number,
  options: FindWindowOptions | undefined,
  mode: 'best' | 'worst',
): PriceWindow | null {
  if (
    !Array.isArray(hourly) ||
    hourly.length < lengthHours ||
    lengthHours <= 0 ||
    !Number.isInteger(lengthHours)
  ) {
    return null;
  }
  // NaN/Infinity w minStartHour traktujemy jak brak opcji — porównanie
  // z NaN byłoby zawsze fałszywe i po cichu wyłączałoby ograniczenie,
  // a Infinity odrzucałoby wszystkie okna bez wyraźnego powodu.
  const rawMinStartHour = options?.minStartHour;
  const minStartHour =
    rawMinStartHour !== undefined && Number.isFinite(rawMinStartHour)
      ? rawMinStartHour
      : undefined;
  let result: PriceWindow | null = null;
  for (let i = 0; i <= hourly.length - lengthHours; i++) {
    if (minStartHour !== undefined && hourly[i].hour < minStartHour) continue;
    let sum = 0;
    let continuous = true;
    for (let j = 0; j < lengthHours; j++) {
      if (j > 0 && hourly[i + j].hour !== (hourly[i + j - 1].hour + 1) % 24) {
        continuous = false;
        break;
      }
      // Okno z nieznaną ceną (NaN/Infinity) pomijamy — średnia NaN nigdy
      // nie wygrywa porównania „best”, ale przy pustym wyniku mogłaby
      // zostać zwrócona jako jedyne „okno” z ceną NaN.
      if (!Number.isFinite(hourly[i + j].netto_kwh)) {
        continuous = false;
        break;
      }
      sum += hourly[i + j].netto_kwh;
    }
    if (!continuous) continue;
    const avg = sum / lengthHours;
    const better =
      result === null ||
      (mode === 'best' ? avg < result.avgNetto : avg > result.avgNetto);
    if (better) {
      result = {
        start: hourly[i].hour,
        end: (hourly[i + lengthHours - 1].hour + 1) % 24,
        avgNetto: Number(avg.toFixed(4)),
        avgBrutto: Number((avg * 1.23).toFixed(4)),
      };
    }
  }
  return result;
}

export function findBestWindow(
  hourly: HourlyPrice[],
  lengthHours: number,
  options?: FindWindowOptions,
): PriceWindow | null {
  return findExtremeWindow(hourly, lengthHours, options, 'best');
}

export function findBestWindowInRange(
  hourly: HourlyPrice[],
  lengthHours: number,
  startHour: number,
  endHourExclusive: number,
  options?: FindWindowOptions,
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

  return findBestWindow(ordered, lengthHours, options);
}

/**
 * Okno planera nocnego z jawnym dniem startu i końca, aby UI mogło podpisać
 * godziny przechodzące przez północ (np. „dziś 23:00 – jutro 02:00” albo
 * „jutro 00:00–03:00”), zamiast gołego „23:00–02:00”.
 * startDayOffset/endDayOffset: 0 = dziś, 1 = jutro (względem dnia
 * bieżącego; po północy cała reszta nocy ma offset 0).
 */
export interface NightPriceWindow extends PriceWindow {
  startDayOffset: 0 | 1;
  endDayOffset: 0 | 1;
  crossesMidnight: boolean;
}

/**
 * Najtańsze okno nadchodzącej (lub trwającej) nocy 22:00–07:00, liczone
 * na połączonej osi godzin dwóch dni — nigdy z cen minionej nocy.
 *
 * - Bieżąca godzina 07–21: noc zaczyna się dziś o 22:00; godziny po
 *   północy pochodzą z danych na jutro (dziś 22, 23, jutro 0…6).
 * - Bieżąca godzina 22–23: jak wyżej, ale okno nie może startować
 *   przed bieżącą godziną.
 * - Bieżąca godzina 00–06 (po północy): reszta dzisiejszej nocy,
 *   od bieżącej godziny do 07:00; dane jutra nie są potrzebne.
 *
 * Gdy ceny na jutro nie są jeszcze opublikowane (pusta lista), przed
 * północą zakres ogranicza się do dziś 22:00–24:00, więc okna dłuższe
 * niż 2 h zwracają null — UI powinno wtedy pokazać komunikat
 * o oczekiwaniu na publikację cen na jutro.
 */
export function findBestNightWindow(
  todayHourly: HourlyPrice[],
  tomorrowHourly: HourlyPrice[] | null | undefined,
  lengthHours: number,
  currentHour: number,
): NightPriceWindow | null {
  if (
    !Array.isArray(todayHourly) ||
    !Number.isInteger(lengthHours) ||
    lengthHours <= 0 ||
    !Number.isInteger(currentHour) ||
    currentHour < 0 ||
    currentHour > 23
  ) {
    return null;
  }

  // Oś bezwzględna: godzina + 24 * offset dnia. Dzięki temu ciągłość
  // okna przez północ to zwykłe +1, a brakująca godzina (np. brak cen
  // jutra albo luka w danych) przerywa okno.
  const byAbsoluteHour = new Map<
    number,
    { hour: number; dayOffset: 0 | 1; netto: number }
  >();
  const addHours = (
    hourly: HourlyPrice[] | null | undefined,
    dayOffset: 0 | 1,
    include: (hour: number) => boolean,
  ) => {
    if (!Array.isArray(hourly)) return;
    for (const item of hourly) {
      if (
        !item ||
        !Number.isInteger(item.hour) ||
        item.hour < 0 ||
        item.hour > 23 ||
        !include(item.hour) ||
        !Number.isFinite(item.netto_kwh)
      ) {
        continue;
      }
      const absolute = dayOffset * 24 + item.hour;
      if (!byAbsoluteHour.has(absolute)) {
        byAbsoluteHour.set(absolute, {
          hour: item.hour,
          dayOffset,
          netto: item.netto_kwh,
        });
      }
    }
  };

  if (currentHour < 7) {
    // Po północy: reszta dzisiejszej nocy od bieżącej godziny.
    addHours(todayHourly, 0, (hour) => hour >= currentHour && hour < 7);
  } else {
    // Przed północą: dziś od max(22:00, bieżąca godzina) + jutro 00–06.
    const earliestStart = Math.max(22, currentHour);
    addHours(todayHourly, 0, (hour) => hour >= earliestStart);
    addHours(tomorrowHourly, 1, (hour) => hour < 7);
  }

  const ordered = [...byAbsoluteHour.entries()].sort((a, b) => a[0] - b[0]);
  let result: NightPriceWindow | null = null;
  for (let i = 0; i <= ordered.length - lengthHours; i++) {
    let sum = 0;
    let continuous = true;
    for (let j = 0; j < lengthHours; j++) {
      if (j > 0 && ordered[i + j][0] !== ordered[i + j - 1][0] + 1) {
        continuous = false;
        break;
      }
      sum += ordered[i + j][1].netto;
    }
    if (!continuous) continue;
    const avg = sum / lengthHours;
    if (result === null || avg < result.avgNetto) {
      const first = ordered[i][1];
      const lastAbsolute = ordered[i + lengthHours - 1][0];
      const endAbsolute = lastAbsolute + 1;
      const endDayOffset = (endAbsolute >= 24 ? 1 : 0) as 0 | 1;
      result = {
        start: first.hour,
        end: endAbsolute % 24,
        avgNetto: Number(avg.toFixed(4)),
        avgBrutto: Number((avg * 1.23).toFixed(4)),
        startDayOffset: first.dayOffset,
        endDayOffset,
        crossesMidnight: endDayOffset !== first.dayOffset,
      };
    }
  }
  return result;
}

export function estimateBillCheck(input: BillCheckInput): BillCheckOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const monthly = Math.max(0, input.monthlyBillPln);
  const annualBillPln = Math.round(monthly * 12);
  const g11Rate = op.g11EnergyBrutto + op.distFeeBrutto;
  const breakEvenOffPeakPct = computeG12BreakEvenPct(input.operatorId);
  const g12OffRate = 0.48 + op.distFeeBrutto * 0.62;
  const g12PeakRate = 0.76 + op.distFeeBrutto * 1.15;

  // Iteracyjny (zbieżny) szacunek kWh po odjęciu progowych opłat stałych URE 2026.
  const rate = Math.max(g11Rate, 0.1);
  const assumedPhases: 1 | 3 =
    input.profile === 'flat' || input.profile === 'standard' ? 1 : 3;
  let estimatedFixedMonthlyPln = estimateMonthlyFixedFeeBrutto(
    input.operatorId,
    Math.max(0, ((monthly - 25) * 12) / rate),
    assumedPhases,
  );
  let estimatedKwh = 0;
  for (let iter = 0; iter < 3; iter += 1) {
    const varMonthly = Math.max(0, monthly - estimatedFixedMonthlyPln);
    estimatedKwh = Math.round((varMonthly * 12) / rate);
    const nextFixed = estimateMonthlyFixedFeeBrutto(
      input.operatorId,
      estimatedKwh,
      input.profile === 'flat' ? 1 : input.profile === 'standard' ? undefined : 3,
    );
    if (nextFixed === estimatedFixedMonthlyPln) break;
    estimatedFixedMonthlyPln = nextFixed;
  }
  const variableMonthlyPln = Math.max(0, monthly - estimatedFixedMonthlyPln);
  estimatedKwh = Math.round((variableMonthlyPln * 12) / rate);

  const g12SlipLossPln = Math.max(
    0,
    Math.round(estimatedKwh * (0.3 * g12OffRate + 0.7 * g12PeakRate - g11Rate)),
  );
  let weightedAvg = input.rollingAvgBrutto;
  let weightedPeak = input.rollingPeakBrutto;
  if (Array.isArray(input.monthlyProfile) && input.monthlyProfile.length > 0) {
    weightedAvg = 0;
    weightedPeak = 0;
    for (let i = 0; i < 12; i += 1) {
      const m = input.monthlyProfile[i] || input.monthlyProfile[input.monthlyProfile.length - 1];
      const w = POLISH_LOAD_MONTHLY_WEIGHTS[i] ?? 1 / 12;
      weightedAvg += Math.max(0, m.avgBrutto) * w;
      weightedPeak += Math.max(0, m.peakBrutto) * w;
    }
  }
  const passiveDynamicEnergy = 0.7 * weightedAvg + 0.3 * weightedPeak;
  const dynamicPassiveLossPln = Math.max(
    0,
    Math.round(
      estimatedKwh *
        (passiveDynamicEnergy + op.distFeeBrutto + DEFAULT_DYNAMIC_MARGIN_BRUTTO - g11Rate),
    ),
  );
  const g12SlipLabel =
    g12SlipLossPln > 0
      ? `Jeśli odpuścisz pilnowanie (np. 30% tanich godzin), G12/G12w wyjdzie ok. ${g12SlipLossPln.toLocaleString('pl-PL')} zł/rok drożej od G11.`
      : `Przy tak niskim zużyciu różnica między G12/G12w a G11 jest minimalna, ale bez pilnowania godzin zmiana nie da oszczędności.`;
  const dynSlipLabel =
    dynamicPassiveLossPln > 0
      ? `W taryfie dynamicznej bez automatyki (pasywny wieczorny pobór) ryzyko dopłaty to ok. ${dynamicPassiveLossPln.toLocaleString('pl-PL')} zł/rok więcej niż w G11.`
      : `W taryfie dynamicznej bez automatyki wieczorne szczyty zimowe mogą znieść całą oszczędność względem G11.`;

  // Ścieżka spójna z zakładką PV i Magazyn (wspólny silnik calculateSeasonalSavings).
  if (Array.isArray(input.monthlyProfile) && input.monthlyProfile.length > 0) {
    const pvKwp =
      input.profile === 'pv'
        ? Math.min(10, Math.max(3, Math.round(estimatedKwh / 850)))
        : 0;
    const evKmPerYear =
      input.profile === 'heat_ev'
        ? Math.min(20000, Math.max(6000, Math.round((estimatedKwh * 0.35) / 0.18)))
        : 0;
    const houseKwh = Math.max(
      500,
      input.profile === 'heat_ev'
        ? Math.max(2500, Math.round(estimatedKwh * 0.65))
        : input.profile === 'pv'
          ? Math.max(2200, Math.round(estimatedKwh + pvKwp * 950 * 0.35))
          : estimatedKwh,
    );

    const seasonal = calculateSeasonalSavings(
      {
        operatorId: input.operatorId,
        houseKwh,
        pvKwp,
        bessKwh: 0,
        bessCostPln: 0,
        evKmPerYear,
        habitLevel: input.habitLevel,
      },
      input.monthlyProfile,
    );

    const g12wAnnualSavingsPln = Math.round(seasonal.costG11 - seasonal.costG12w);
    const dynamicAnnualSavingsPln = Math.round(
      seasonal.costG11 - seasonal.costDynamicNoBess,
    );
    const g12AnnualSavingsPln = Math.round(seasonal.costG11 - seasonal.costG12);

    if (input.currentTariff && input.currentTariff !== 'G11') {
      const tariffCosts: Record<BillTariffType, number> = {
        G11: seasonal.costG11,
        G12: seasonal.costG12,
        G12w: seasonal.costG12w,
        dynamic: seasonal.costDynamicNoBess,
      };
      const tariffLabels: Record<BillTariffType, string> = {
        G11: 'G11',
        G12: 'G12',
        G12w: 'G12w',
        dynamic: 'dynamicznej',
      };
      const currentTariff = input.currentTariff;
      const currentCost = tariffCosts[currentTariff];
      const allOptions: Array<{ id: BillTariffType; cost: number }> = [
        { id: 'G11', cost: seasonal.costG11 },
        { id: 'G12', cost: seasonal.costG12 },
        { id: 'G12w', cost: seasonal.costG12w },
        { id: 'dynamic', cost: seasonal.costDynamicNoBess },
      ];
      allOptions.sort((a, b) => a.cost - b.cost);
      const cheapest = allOptions[0];
      const savingsVsCurrent = Math.max(
        0,
        Math.round(currentCost - cheapest.cost),
      );
      const worthSwitchingFromCurrent =
        cheapest.id !== currentTariff &&
        savingsVsCurrent >= 150 &&
        estimatedKwh >= 1000;
      const currentName =
        currentTariff === 'dynamic' ? 'dynamiczną' : currentTariff;
      const cheapestName =
        cheapest.id === 'dynamic' ? 'taryfę dynamiczną' : cheapest.id;
      const conservativeSavingsPln = Math.max(
        0,
        Math.round(savingsVsCurrent * 0.65),
      );
      const optimisticSavingsPln = Math.max(
        savingsVsCurrent,
        Math.round(savingsVsCurrent * 1.25),
      );
      const savingsPct =
        annualBillPln > 0
          ? Math.round((savingsVsCurrent / annualBillPln) * 100)
          : 0;
      const freeMonthsEquivalent = Number(
        (savingsVsCurrent / Math.max(monthly, 1)).toFixed(1),
      );

      if (!worthSwitchingFromCurrent) {
        return {
          annualBillPln,
          estimatedKwh,
          estimatedFixedMonthlyPln,
          potentialAnnualSavingsPln: savingsVsCurrent,
          conservativeSavingsPln,
          optimisticSavingsPln,
          freeMonthsEquivalent,
          savingsPct,
          worthSwitching: false,
          recommendedTariff: currentTariff,
          g12wAnnualSavingsPln,
          dynamicAnnualSavingsPln,
          estimatedG11AnnualPln: seasonal.costG11,
          estimatedDynamicAnnualPln: seasonal.costDynamicNoBess,
          breakEvenOffPeakPct,
          slipAnnualLossPln:
            currentTariff === 'dynamic' ? dynamicPassiveLossPln : g12SlipLossPln,
          dynamicPassiveLossPln,
          slipScenarioLabel:
            currentTariff === 'dynamic' ? dynSlipLabel : g12SlipLabel,
          verdictTitle:
            cheapest.id === currentTariff
              ? `Masz już najkorzystniejszą taryfę (${currentName})`
              : `Przy rachunku ${monthly} zł/mies. zostań przy taryfie ${currentName}`,
          verdictNote:
            cheapest.id === currentTariff
              ? `Dla tego profilu zmiana na inną taryfę bez magazynu energii nie obniży rachunku (względem G11 zyskujesz ok. ${Math.max(0, Math.round(seasonal.costG11 - currentCost)).toLocaleString('pl-PL')} zł/rok).`
              : `Przejście z ${tariffLabels[currentTariff]} na ${tariffLabels[cheapest.id]} dałoby poniżej 150 zł/rok różnicy — nie warto zmieniać umowy.`,
        };
      }

      return {
        annualBillPln,
        estimatedKwh,
        estimatedFixedMonthlyPln,
        potentialAnnualSavingsPln: savingsVsCurrent,
        conservativeSavingsPln,
        optimisticSavingsPln,
        freeMonthsEquivalent,
        savingsPct,
        worthSwitching: true,
        recommendedTariff: cheapest.id,
        g12wAnnualSavingsPln,
        dynamicAnnualSavingsPln,
        estimatedG11AnnualPln: seasonal.costG11,
        estimatedDynamicAnnualPln: seasonal.costDynamicNoBess,
        breakEvenOffPeakPct,
        slipAnnualLossPln:
          cheapest.id === 'dynamic' ? dynamicPassiveLossPln : g12SlipLossPln,
        dynamicPassiveLossPln,
        slipScenarioLabel:
          cheapest.id === 'dynamic' ? dynSlipLabel : g12SlipLabel,
        verdictTitle: `Przejście z ${tariffLabels[currentTariff]} na ${cheapestName}: ok. +${savingsVsCurrent.toLocaleString('pl-PL')} zł/rok`,
        verdictNote: `Na podstawie ${input.monthlyProfile.length} mies. danych PSE ${cheapestName} wypada taniej niż obecna taryfa ${tariffLabels[currentTariff]} dla tego profilu zużycia.`,
      };
    }

    let recommendedTariff: Exclude<RecommendedTariff, 'dynamic_bess'> = 'G11';
    let bestSavings = 0;
    const candidates: Array<{
      id: Exclude<RecommendedTariff, 'dynamic_bess'>;
      saving: number;
    }> = [
      { id: 'G12', saving: g12AnnualSavingsPln },
      { id: 'G12w', saving: g12wAnnualSavingsPln },
      { id: 'dynamic', saving: dynamicAnnualSavingsPln },
    ];
    for (const c of candidates) {
      if (c.saving > bestSavings) {
        bestSavings = c.saving;
        recommendedTariff = c.id;
      }
    }

    const worthSwitching = bestSavings >= 150 && estimatedKwh >= 1000;
    if (!worthSwitching) {
      return {
        annualBillPln,
        estimatedKwh,
        estimatedFixedMonthlyPln,
        potentialAnnualSavingsPln: Math.max(0, bestSavings),
        conservativeSavingsPln: Math.max(0, Math.round(bestSavings * 0.65)),
        optimisticSavingsPln: Math.max(0, Math.round(bestSavings * 1.25)),
        freeMonthsEquivalent: Number(
          (Math.max(0, bestSavings) / Math.max(monthly, 1)).toFixed(1),
        ),
        savingsPct:
          annualBillPln > 0
            ? Math.round((Math.max(0, bestSavings) / annualBillPln) * 100)
            : 0,
        worthSwitching: false,
        recommendedTariff: 'G11',
        g12wAnnualSavingsPln,
        dynamicAnnualSavingsPln,
        estimatedG11AnnualPln: seasonal.costG11,
        estimatedDynamicAnnualPln: seasonal.costDynamicNoBess,
        breakEvenOffPeakPct,
        slipAnnualLossPln: g12SlipLossPln,
        dynamicPassiveLossPln,
        slipScenarioLabel: g12SlipLabel,
        verdictTitle:
          input.habitLevel === 'none'
            ? 'Bez pilnowania godzin zostań przy taryfie G11'
            : `Przy rachunku ${monthly} zł/mies. zostań przy taryfie G11`,
        verdictNote:
          input.habitLevel === 'none'
            ? `W G12/G12w każda kWh w drogiej strefie kosztuje ok. +20 gr więcej niż w G11, a taryfa dynamiczna zimą osiąga szczyty powyżej 1,80 zł/kWh brutto. Bez pilnowania godzin G11 jest najbezpieczniejsza.`
            : `W tym ok. ${estimatedFixedMonthlyPln.toFixed(0)} zł/mies. to opłaty stałe niezależne od godziny. Przy zużyciu ~${estimatedKwh.toLocaleString('pl-PL')} kWh/rok różnica względem G12/G12w i dynamicznej jest zbyt mała, by opłacała się zmiana umowy.`,
      };
    }

    const conservativeSavingsPln = Math.max(0, Math.round(bestSavings * 0.65));
    const optimisticSavingsPln = Math.max(
      bestSavings,
      Math.round(bestSavings * 1.25),
    );
    const savingsPct =
      annualBillPln > 0 ? Math.round((bestSavings / annualBillPln) * 100) : 0;
    const freeMonthsEquivalent = Number(
      (bestSavings / Math.max(monthly, 1)).toFixed(1),
    );

    const dynLabel =
      dynamicAnnualSavingsPln > 0
        ? `Taryfa dynamiczna bez magazynu daje szacunkowo ${dynamicAnnualSavingsPln >= 0 ? '+' : ''}${dynamicAnnualSavingsPln.toLocaleString('pl-PL')} zł/rok.`
        : `Taryfa dynamiczna bez magazynu energii wypada obecnie gorzej od G11 (${dynamicAnnualSavingsPln.toLocaleString('pl-PL')} zł/rok).`;

    const verdictTitle =
      recommendedTariff === 'G12w'
        ? `Najbardziej opłaca się G12w: ok. +${bestSavings.toLocaleString('pl-PL')} zł/rok`
        : recommendedTariff === 'G12'
          ? `Najbardziej opłaca się G12: ok. +${bestSavings.toLocaleString('pl-PL')} zł/rok`
          : `Zysk w taryfie dynamicznej: ok. +${bestSavings.toLocaleString('pl-PL')} zł/rok`;

    const verdictNote =
      input.currentTariff === recommendedTariff
        ? `Masz już najkorzystniejszą taryfę (${recommendedTariff}) dla tego profilu. ${dynLabel}`
        : `${dynLabel}`;

    return {
      annualBillPln,
      estimatedKwh,
      estimatedFixedMonthlyPln,
      potentialAnnualSavingsPln: bestSavings,
      conservativeSavingsPln,
      optimisticSavingsPln,
      freeMonthsEquivalent,
      savingsPct,
      worthSwitching: true,
      recommendedTariff,
      g12wAnnualSavingsPln,
      dynamicAnnualSavingsPln,
      estimatedG11AnnualPln: seasonal.costG11,
      estimatedDynamicAnnualPln: seasonal.costDynamicNoBess,
      breakEvenOffPeakPct,
      slipAnnualLossPln:
        recommendedTariff === 'dynamic' ? dynamicPassiveLossPln : g12SlipLossPln,
      dynamicPassiveLossPln,
      slipScenarioLabel:
        recommendedTariff === 'dynamic' ? dynSlipLabel : g12SlipLabel,
      verdictTitle,
      verdictNote,
    };
  }

  // Fallback bez profilu 12-miesięcznego (dla wywołań jednostkowych bez monthlyProfile)
  const variableAnnualPln = Math.round(variableMonthlyPln * 12);
  const dynMargin = DEFAULT_DYNAMIC_MARGIN_BRUTTO;
  const avgFull = Math.max(0.5, input.rollingAvgBrutto + op.distFeeBrutto + dynMargin);
  const spreadFull = Math.max(0, input.rollingPeakBrutto - input.rollingCheapBrutto);
  const spreadFactor = Math.min(1.2, Math.max(0.75, spreadFull / avgFull / 0.32));

  let minPct = 0.08;
  let basePct = 0.1;
  let maxPct = 0.12;
  if (input.profile === 'pv') {
    minPct = 0.12;
    basePct = 0.15;
    maxPct = 0.18;
  } else if (input.profile === 'heat_ev') {
    minPct = 0.16;
    basePct = 0.2;
    maxPct = 0.24;
  }

  const worthSwitching = !(
    (input.profile === 'flat' || input.profile === 'standard') &&
    estimatedKwh < 1500
  );
  const effectivePct = worthSwitching
    ? Math.min(maxPct, Math.max(minPct, basePct * spreadFactor))
    : 0.04;

  const potentialAnnualSavingsPln = Math.round(variableAnnualPln * effectivePct);
  const conservativeSavingsPln = Math.round(potentialAnnualSavingsPln * 0.65);
  const optimisticSavingsPln = Math.round(potentialAnnualSavingsPln * 1.25);
  const freeMonthsEquivalent = Number(
    (potentialAnnualSavingsPln / Math.max(monthly, 1)).toFixed(1),
  );
  const savingsPct =
    annualBillPln > 0 ? Math.round((potentialAnnualSavingsPln / annualBillPln) * 100) : 0;

  if (!worthSwitching) {
    return {
      annualBillPln,
      estimatedKwh,
      estimatedFixedMonthlyPln,
      potentialAnnualSavingsPln,
      conservativeSavingsPln,
      optimisticSavingsPln,
      freeMonthsEquivalent,
      savingsPct,
      worthSwitching: false,
      recommendedTariff: 'G11',
      g12wAnnualSavingsPln: potentialAnnualSavingsPln,
      dynamicAnnualSavingsPln: 0,
      verdictTitle: `Przy rachunku ${monthly} zł/mies. zostań przy taryfie G11`,
      verdictNote:
        'Po odjęciu opłat stałych różnica wyniosłaby tylko kilka–kilkanaście zł miesięcznie. Przy tak niskim zużyciu zmiana taryfy nie zwróci czasu ani wysiłku.',
    };
  }

  return {
    annualBillPln,
    estimatedKwh,
    estimatedFixedMonthlyPln,
    potentialAnnualSavingsPln,
    conservativeSavingsPln,
    optimisticSavingsPln,
    freeMonthsEquivalent,
    savingsPct,
    worthSwitching: true,
    recommendedTariff: input.profile === 'heat_ev' ? 'G12w' : 'G12w',
    g12wAnnualSavingsPln: potentialAnnualSavingsPln,
    dynamicAnnualSavingsPln: 0,
    verdictTitle:
      input.profile === 'heat_ev'
        ? 'W Twoim domu G12w lub taryfa dynamiczna dają duży zysk'
        : `Przy rachunku ${monthly} zł/mies. sprawdź tańszą strefę G12w`,
    verdictNote:
      'Bez magazynu energii taryfa G12w jest zazwyczaj bezpieczniejszą alternatywą dla G11 niż taryfa dynamiczna.',
  };
}

export function findWorstWindow(
  hourly: HourlyPrice[],
  lengthHours: number,
  options?: FindWindowOptions,
): PriceWindow | null {
  return findExtremeWindow(hourly, lengthHours, options, 'worst');
}

export function parseQuarterHours(
  rows: Array<{ period?: string; rce_pln?: number | string }>,
): QuarterHourPrice[] {
  // Najpierw parsujemy i walidujemy wszystkie wiersze. Okres musi być
  // kompletny: „HH:MM” albo „HH:MM - HH:MM” (format PSE) — zakotwiczenie
  // na końcu odrzuca np. „12:00abc”, które wcześniej przechodziło jako 12:00.
  interface ParsedRow {
    period: string;
    hour: number;
    minute: number;
    priceMwh: number;
    periodKey: string;
  }
  const parsed: ParsedRow[] = [];
  for (const row of rows || []) {
    const period = String(row?.period || '').trim();
    // Koniec przedziału („- HH:MM”) jest tylko dopuszczalnym sufiksem —
    // cenę przypisujemy do godziny startowej i nie walidujemy końca
    // (formaty typu „23:45 - 24:00” muszą przechodzić).
    const match = period.match(/^(\d{1,2}):(\d{2})(?:\s*-\s*\d{1,2}:\d{2})?$/);
    if (!match) continue;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    const priceMwh = Number(row.rce_pln);
    if (
      hour < 0 ||
      hour > 23 ||
      // Minuty muszą wskazywać początek kwadransa — odrzucamy np. „12:99”
      // i niepełne przesunięcia w rodzaju „12:07”.
      minute < 0 ||
      minute > 59 ||
      minute % 15 !== 0 ||
      Number.isNaN(priceMwh) ||
      !Number.isFinite(priceMwh)
    ) {
      continue;
    }
    parsed.push({
      period,
      hour,
      minute,
      priceMwh,
      periodKey: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    });
  }

  // Deduplikacja po okresie startowym (HH:MM), pierwszy wiersz wygrywa.
  // Jedyny wyjątek to jesienna zmiana czasu: dobę 25-godzinną uznajemy
  // wyłącznie przy dokładnie 100 wierszach i 96 unikalnych okresach
  // (pełna doba + powtórzona godzina 02:00–02:59). Sama liczba >96 nie
  // wystarcza — duplikat 02:00 w zwykłej dobie (97 wierszy) ma być
  // odrzucony, a nie uśredniany jako piąty kwadrans godziny.
  const uniquePeriods = new Set(parsed.map((row) => row.periodKey)).size;
  const isLongDstDay =
    Array.isArray(rows) && rows.length === 100 && uniquePeriods === 96;
  const seenPeriods = new Map<string, number>();
  const out: QuarterHourPrice[] = [];
  for (const row of parsed) {
    const occurrences = seenPeriods.get(row.periodKey) ?? 0;
    const maxOccurrences = isLongDstDay && row.hour === 2 ? 2 : 1;
    if (occurrences >= maxOccurrences) continue; // duplikat wiersza z API
    seenPeriods.set(row.periodKey, occurrences + 1);
    const nettoKwh = row.priceMwh / 1000;
    const bruttoKwh = nettoKwh * 1.23;
    out.push({
      period: row.period,
      hour: row.hour,
      quarter: row.minute / 15,
      rce_mwh: Number(row.priceMwh.toFixed(2)),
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
      // Niepełna godzina (<4 kwadransów) jest oznaczona, a nie uśredniana
      // po cichu — UI może pokazać przy niej uwagę o niepełnych danych.
      quartersCount: buckets[h].length,
      complete: buckets[h].length >= 4,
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
    stale: false,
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

export function calculateSeasonalSavings(
  input: Omit<SavingsInput, 'avgEnergyBrutto' | 'cheapEnergyBrutto' | 'peakEnergyBrutto'>,
  monthlyProfile: MonthlyPseStats[],
): SeasonalSavingsOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const distFee = op.distFeeBrutto;
  const dynMargin = DEFAULT_DYNAMIC_MARGIN_BRUTTO;
  const rte = 0.86;
  const evAnnualKwh = (input.evKmPerYear / 100) * 18;
  const pvAnnualKwh = Math.max(0, input.pvKwp) * 950;
  const fixedMonthly = estimateMonthlyFixedFeeBrutto(
    input.operatorId,
    input.houseKwh + evAnnualKwh,
  );
  const fixedAnnualPln = Math.round(fixedMonthly * 12);

  const habit = input.habitLevel ?? 'moderate';

  // Rozdzielenie składnika energii czynnej od dystrybucji zmiennej (wymagane przez ustawę o OZE:
  // depozyt prosumencki w net-billingu może pokryć wyłącznie energię czynną, nigdy dystrybucję).
  const g12OffEnergy = 0.48;
  const g12PeakEnergy = 0.76;
  const g12OffDist = distFee * 0.62;
  const g12PeakDist = distFee * 1.15;

  // Taryfa G12 (bez weekendów: tylko noce i 13:00–15:00)
  const g12OffPeakShare =
    habit === 'none'
      ? 0.28
      : habit === 'automated'
        ? input.evKmPerYear > 0
          ? 0.62
          : 0.52
        : input.evKmPerYear > 0
          ? 0.52
          : 0.38;
  const g12EnergyBlended =
    g12OffPeakShare * g12OffEnergy + (1 - g12OffPeakShare) * g12PeakEnergy;
  const g12DistBlended =
    g12OffPeakShare * g12OffDist + (1 - g12OffPeakShare) * g12PeakDist;

  // Taryfa G12w (noce, 13:00–15:00, weekendy i polskie święta ustawowe)
  const g12wOffPeakShare =
    habit === 'none'
      ? 0.42
      : habit === 'automated'
        ? input.evKmPerYear > 0
          ? 0.76
          : 0.68
        : input.evKmPerYear > 0
          ? 0.68
          : 0.55;
  const g12wEnergyBlended =
    g12wOffPeakShare * g12OffEnergy + (1 - g12wOffPeakShare) * g12PeakEnergy;
  const g12wDistBlended =
    g12wOffPeakShare * g12OffDist + (1 - g12wOffPeakShare) * g12PeakDist;

  // Realistyczny udział świadomego przesunięcia zużycia domu w taryfie dynamicznej bez BESS
  const dynShiftShare =
    habit === 'none'
      ? 0
      : habit === 'automated'
        ? input.evKmPerYear > 0
          ? 0.45
          : input.pvKwp > 0
            ? 0.38
            : 0.32
        : input.evKmPerYear > 0
          ? 0.3
          : input.pvKwp > 0
            ? 0.22
            : 0.16;

  let annualEnergyG11 = 0;
  let annualDistG11 = 0;
  let annualEnergyG12 = 0;
  let annualDistG12 = 0;
  let annualEnergyG12w = 0;
  let annualDistG12w = 0;
  let annualEnergyDynNoBess = 0;
  let annualEnergyDynPassive = 0;
  let annualDistDyn = 0;
  let annualDistAfterBess = 0;
  let annualDeposit = 0;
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

    // Bez magazynu energii pasywna autokonsumpcja PV nie może zlikwidować nocnego poboru
    // (fizyczny sufit ~45% miesięcznego zużycia domu oraz ~30% bieżącej produkcji PV).
    const mSelfNoBess = Math.min(mTotalLoad * 0.45, mPvKwh * 0.3);
    const mExportNoBess = Math.max(0, mPvKwh - mSelfNoBess);
    const mImportNoBess = Math.max(0, mTotalLoad - mSelfNoBess);
    const mEvShare = mTotalLoad > 0 ? mEvKwh / mTotalLoad : 0;

    // Depozyt prosumencki w net-billingu (współczynnik korekcyjny 1,23 dla godzinowego RCE).
    const mDeposit = mExportNoBess * mSellNetto * NET_BILLING_DEPOSIT_FACTOR;

    const mEnergyG11 = mImportNoBess * op.g11EnergyBrutto;
    const mDistG11 = mImportNoBess * distFee;
    const mG11 = Math.max(0, mEnergyG11 - mDeposit) + mDistG11;

    const mEnergyG12 = mImportNoBess * g12EnergyBlended;
    const mDistG12 = mImportNoBess * g12DistBlended;

    const mEnergyG12w = mImportNoBess * g12wEnergyBlended;
    const mDistG12w = mImportNoBess * g12wDistBlended;

    const mHouseDynEnergy =
      habit === 'none'
        ? 0.7 * mAvgBuy + 0.3 * mPeakBuy
        : (1 - dynShiftShare) * mAvgBuy + dynShiftShare * mCheapBuy;
    const mEnergyDynNoBess =
      mImportNoBess * (1 - mEvShare) * (mHouseDynEnergy + dynMargin) +
      mImportNoBess * mEvShare * (mCheapBuy + dynMargin);
    const mDistDyn = mImportNoBess * distFee;
    const mDynNoBess = Math.max(0, mEnergyDynNoBess - mDeposit) + mDistDyn;

    // Z magazynem: dodatkowa autokonsumpcja PV + arbitraż z sieci w danym miesiącu
    const mExtraPvCap = input.bessKwh * 18; // ~18 cykli słonecznych mies. średnio w skali roku
    const mExtraPvSelf = Math.min(
      Math.max(0, mTotalLoad - mSelfNoBess),
      mExportNoBess * 0.65,
      mExtraPvCap * (pvWeight * 12),
    );
    const mPvGainPerKwh = Math.max(
      0,
      mAvgBuy + dynMargin + distFee - (mSellNetto * NET_BILLING_DEPOSIT_FACTOR) / rte,
    );
    const mPvBessGain = mExtraPvSelf * mPvGainPerKwh;

    const mRemainingGrid = Math.max(0, mHouseKwh - mSelfNoBess - mExtraPvSelf);
    const mShiftedKwh = Math.min(mRemainingGrid * 0.72, input.bessKwh * 0.8 * 20);
    // Pełny wzór arbitrażu z sieci: uwzględnia stratę energii, dystrybucję oraz marżę od strat RTE.
    const mArbPerKwh = Math.max(
      0,
      mPeakBuy + distFee + dynMargin - (mCheapBuy + distFee + dynMargin) / rte,
    );
    const mBessGain = mShiftedKwh * mArbPerKwh + mPvBessGain;

    const mImportAfterBess = Math.max(0, mImportNoBess - mExtraPvSelf);
    const mDistAfterBess = mImportAfterBess * distFee;
    const mDynWithBess = Math.max(mDistAfterBess, mDynNoBess - mBessGain);

    const mPassiveDynEnergy = 0.7 * mAvgBuy + 0.3 * mPeakBuy;
    const mEnergyDynPassive = mImportNoBess * (mPassiveDynEnergy + dynMargin);

    annualEnergyG11 += mEnergyG11;
    annualDistG11 += mDistG11;
    annualEnergyG12 += mEnergyG12;
    annualDistG12 += mDistG12;
    annualEnergyG12w += mEnergyG12w;
    annualDistG12w += mDistG12w;
    annualEnergyDynNoBess += mEnergyDynNoBess;
    annualEnergyDynPassive += mEnergyDynPassive;
    annualDistDyn += mDistDyn;
    annualDistAfterBess += mDistAfterBess;
    annualDeposit += mDeposit;
    totalBessGain += mBessGain;

    monthlyBreakdown.push({
      month: i + 1,
      label: stats.label,
      savingsPln: Math.round(mG11 - mDynWithBess),
      pvKwh: Math.round(mPvKwh),
    });
  }

  // 12-miesięczne rozliczenie depozytu prosumenckiego: depozyt zeruje max. energię czynną,
  // opłaty dystrybucyjne za pobraną energię zawsze pozostają do zapłaty.
  const costG11 = Math.round(
    Math.max(0, annualEnergyG11 - annualDeposit) + annualDistG11,
  );
  const costG12 = Math.round(
    Math.max(0, annualEnergyG12 - annualDeposit) + annualDistG12,
  );
  const costG12w = Math.round(
    Math.max(0, annualEnergyG12w - annualDeposit) + annualDistG12w,
  );
  const costDynamicNoBess = Math.round(
    Math.max(0, annualEnergyDynNoBess - annualDeposit) + annualDistDyn,
  );
  const costDynamicWithBess = Math.round(
    Math.max(annualDistAfterBess, costDynamicNoBess - totalBessGain),
  );
  const totalDynPassive = Math.max(
    annualDistAfterBess,
    Math.max(0, annualEnergyDynPassive - annualDeposit) +
      annualDistDyn -
      totalBessGain,
  );

  const baseAnnualSavingsPln = costG11 - costDynamicWithBess;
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

  // Wybór najtańszej taryfy (próg 120 zł/rok przeciwko bezsensownej zmianie umowy).
  const options: Array<{ id: RecommendedTariff; cost: number }> = [
    { id: 'G11', cost: costG11 },
    { id: 'G12', cost: costG12 },
    { id: 'G12w', cost: costG12w },
    { id: 'dynamic', cost: costDynamicNoBess },
  ];
  if (input.bessKwh > 0) {
    options.push({ id: 'dynamic_bess', cost: costDynamicWithBess });
  }
  options.sort((a, b) => a.cost - b.cost);
  const best = options[0];
  const recommendedTariff: RecommendedTariff =
    costG11 - best.cost >= 120 ? best.id : 'G11';
  const recommendedAnnualCost =
    recommendedTariff === 'G11' ? costG11 : best.cost;
  const recommendedSavingsVsG11 = costG11 - recommendedAnnualCost;

  const bessPaybackYears =
    input.bessKwh > 0 && totalBessGain > 50
      ? Number((input.bessCostPln / totalBessGain).toFixed(1))
      : null;
  const bessLongPaybackWarning =
    bessPaybackYears !== null && bessPaybackYears > 10;
  const noDisciplineAnnualSavingsPln = Math.round(costG11 - totalDynPassive);

  const avgEvCheap = weightedEvCheapSum / 12;
  const evCostPer100Km = Number(
    (18 * (avgEvCheap + dynMargin + distFee)).toFixed(2),
  );

  return {
    costG11,
    costG12,
    costG12w,
    costDynamicNoBess,
    costDynamicWithBess,
    fixedAnnualPln,
    recommendedTariff,
    recommendedAnnualCost,
    recommendedSavingsVsG11,
    conservativeAnnualSavingsPln,
    baseAnnualSavingsPln,
    optimisticAnnualSavingsPln,
    noDisciplineAnnualSavingsPln,
    annualBessArbitrage: Math.round(totalBessGain),
    bessPaybackYears,
    bessLongPaybackWarning,
    evCostPer100Km,
    monthlyBreakdown,
  };
}

export type BillTariffType = 'G11' | 'G12' | 'G12w' | 'dynamic';

export type BillEntryKind = 'actual' | 'forecast' | 'settlement';

export interface MeterReadingEstimateInput {
  startKwh: number;
  endKwh: number;
  days: number;
  operatorId: OperatorId;
  phases?: 1 | 3;
}

export interface MeterReadingEstimateOutput {
  usedKwh: number;
  dailyKwh: number;
  monthlyKwh: number;
  annualKwh: number;
  estimatedFixedMonthlyPln: number;
  estimatedMonthlyPln: number;
  estimatedAnnualPln: number;
  isShortWindow: boolean;
}

export function computeMeterReadingEstimate(
  input: MeterReadingEstimateInput,
): MeterReadingEstimateOutput {
  const op = OPERATORS[input.operatorId] || OPERATORS.tauron;
  const usedKwh = Math.max(0, Number((input.endKwh - input.startKwh).toFixed(1)));
  const safeDays = Math.max(1, Math.min(366, Math.round(input.days)));
  const dailyKwh = Number((usedKwh / safeDays).toFixed(2));
  const annualKwh = Math.round((usedKwh / safeDays) * 365);
  const monthlyKwh = Math.round(annualKwh / 12);
  const estimatedFixedMonthlyPln = estimateMonthlyFixedFeeBrutto(
    input.operatorId,
    annualKwh,
    input.phases,
  );
  const varRate = op.g11EnergyBrutto + op.distFeeBrutto;
  const estimatedMonthlyPln = Math.round(
    (annualKwh * varRate) / 12 + estimatedFixedMonthlyPln,
  );
  return {
    usedKwh,
    dailyKwh,
    monthlyKwh,
    annualKwh,
    estimatedFixedMonthlyPln,
    estimatedMonthlyPln,
    estimatedAnnualPln: estimatedMonthlyPln * 12,
    isShortWindow: safeDays < 14,
  };
}

export interface UserBillEntry {
  id: string;
  period: string;
  kwh: number;
  amountPln: number;
  tariff: BillTariffType;
  /** Liczba miesięcy objętych fakturą (domyślnie 1; 2 dla dwumiesięcznej, 6 dla półrocznej prognozy). */
  monthsCount?: 1 | 2 | 6 | 12;
  /** Typ faktury: rzeczywisty odczyt, prognoza (zaliczka) lub rozliczenie z wyrównaniem. */
  entryKind?: BillEntryKind;
}

export interface UserBillsAnalysis {
  billCount: number;
  actualBillCount: number;
  nonActualBillCount: number;
  excludedFromRateCount: number;
  hasAnomalyRate: boolean;
  onlyForecasts: boolean;
  totalMonths: number;
  totalKwh: number;
  totalPln: number;
  effectiveRatePerKwh: number;
  /** Stawka zmienna G11 (energia + zmienna dystrybucja, bez opłat stałych). */
  operatorReferenceRate: number;
  diffVsReferencePct: number;
  /** Szacowane opłaty stałe miesięcznie (abonament + sieciowa stała + mocowa URE). */
  estimatedFixedMonthlyPln: number;
  /** Pełna referencyjna stawka G11 uwzględniająca udział opłat stałych na kWh. */
  effectiveReferenceRatePerKwh: number;
  diffVsEffectiveReferencePct: number;
  estimatedVariableRatePerKwh: number;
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
      actualBillCount: 0,
      nonActualBillCount: 0,
      excludedFromRateCount: 0,
      hasAnomalyRate: false,
      onlyForecasts: false,
      totalMonths: 0,
      totalKwh: 0,
      totalPln: 0,
      effectiveRatePerKwh: 0,
      operatorReferenceRate,
      diffVsReferencePct: 0,
      estimatedFixedMonthlyPln: estimateMonthlyFixedFeeBrutto(operatorId, 2000),
      effectiveReferenceRatePerKwh: operatorReferenceRate,
      diffVsEffectiveReferencePct: 0,
      estimatedVariableRatePerKwh: 0,
      projectedAnnualKwh: 0,
      projectedAnnualPln: 0,
      trendPct: null,
      insights: [
        'Dodaj co najmniej jeden rachunek (lub wczytaj przykład), aby zobaczyć realną średnią cenę za kWh, szacowany udział opłat stałych i porównanie z taryfą G11 operatora.',
      ],
    };
  }

  const monthsOf = (entry: UserBillEntry): number =>
    entry.monthsCount && Number.isFinite(entry.monthsCount) && entry.monthsCount > 0
      ? entry.monthsCount
      : 1;

  const actualBills = valid.filter((b) => (b.entryKind ?? 'actual') === 'actual');
  const nonActualBills = valid.filter((b) => (b.entryKind ?? 'actual') !== 'actual');
  const onlyForecasts = actualBills.length === 0 && nonActualBills.length > 0;
  const analyzed = actualBills.length > 0 ? actualBills : valid;
  const excludedFromRateCount = actualBills.length > 0 ? nonActualBills.length : 0;

  const billCount = valid.length;
  const analyzedCount = analyzed.length;
  const totalMonths = analyzed.reduce((acc, item) => acc + monthsOf(item), 0);
  const totalKwh = Number(
    analyzed.reduce((acc, item) => acc + item.kwh, 0).toFixed(1),
  );
  const totalPln = Number(
    analyzed.reduce((acc, item) => acc + item.amountPln, 0).toFixed(2),
  );
  const effectiveRatePerKwh = Number((totalPln / totalKwh).toFixed(2));
  const diffVsReferencePct = Math.round(
    ((effectiveRatePerKwh - operatorReferenceRate) / operatorReferenceRate) * 100,
  );
  const projectedAnnualKwh = Math.round((totalKwh / totalMonths) * 12);
  const projectedAnnualPln = Math.round((totalPln / totalMonths) * 12);

  const estimatedFixedMonthlyPln = estimateMonthlyFixedFeeBrutto(
    operatorId,
    projectedAnnualKwh,
  );
  const totalEstimatedFixed = estimatedFixedMonthlyPln * totalMonths;
  const effectiveReferenceRatePerKwh = Number(
    (operatorReferenceRate + totalEstimatedFixed / totalKwh).toFixed(2),
  );
  const diffVsEffectiveReferencePct = Math.round(
    ((effectiveRatePerKwh - effectiveReferenceRatePerKwh) /
      effectiveReferenceRatePerKwh) *
      100,
  );
  const estimatedVariableRatePerKwh = Number(
    Math.max(0, (totalPln - totalEstimatedFixed) / totalKwh).toFixed(2),
  );

  const hasAnomalyRate =
    effectiveRatePerKwh < 0.7 ||
    effectiveRatePerKwh > 2.2 ||
    analyzed.some((b) => {
      const r = b.amountPln / b.kwh;
      return r < 0.65 || r > 2.3;
    });

  let trendPct: number | null = null;
  if (analyzedCount >= 2) {
    const latest = analyzed[analyzed.length - 1];
    const latestMonthlyKwh = latest.kwh / monthsOf(latest);
    const earlier = analyzed.slice(0, -1);
    const earlierMonths = earlier.reduce((acc, item) => acc + monthsOf(item), 0);
    const earlierKwh = earlier.reduce((acc, item) => acc + item.kwh, 0);
    const earlierMeanMonthlyKwh = earlierKwh / Math.max(earlierMonths, 1);
    if (earlierMeanMonthlyKwh > 0) {
      trendPct = Math.round(
        ((latestMonthlyKwh - earlierMeanMonthlyKwh) / earlierMeanMonthlyKwh) * 100,
      );
    }
  }

  const insights: string[] = [];
  if (onlyForecasts) {
    insights.push(
      'Wszystkie wpisane pozycje to prognozy lub rozliczenia wyrównawcze — nie podejmuj na ich podstawie decyzji o zmianie taryfy. Dodaj fakturę z rzeczywistego odczytu albo policz zużycie z 2 stanów licznika.',
    );
  }
  if (excludedFromRateCount > 0) {
    insights.push(
      `Pominięto ${excludedFromRateCount} ${excludedFromRateCount === 1 ? 'wpis prognozowany/wyrównawczy' : 'wpisy prognozowane/wyrównawcze'} w wyliczeniu średniej stawki zł/kWh — zachowano je w historii.`,
    );
  }

  const fixedNote = `szacowane opłaty stałe (abonament, sieciowa stała, mocowa URE) to ok. ${estimatedFixedMonthlyPln.toFixed(0)} zł/mies.`;
  if (hasAnomalyRate) {
    insights.push(
      `Wyliczona stawka (${effectiveRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) wykracza poza typowy zakres taryf G w Polsce — prawdopodobnie wpis zawiera dopłatę wyrównawczą, nadpłatę albo błędny okres rozliczeniowy. Nie podejmuj na tej podstawie decyzji o taryfie.`,
    );
  } else if (diffVsEffectiveReferencePct > 8) {
    insights.push(
      `Twoja efektywna stawka (${effectiveRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) jest o +${diffVsEffectiveReferencePct}% wyższa niż pełna referencyjna G11 dla ${op.name} (${effectiveReferenceRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh ze stałymi; ${fixedNote}). Warto sprawdzić na fakturze ewentualną opłatę handlową.`,
    );
  } else if (diffVsEffectiveReferencePct < -5) {
    insights.push(
      `Płacisz średnio o ${Math.abs(diffVsEffectiveReferencePct)}% mniej za kWh niż pełna referencyjna G11 w ${op.name} (${effectiveReferenceRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh ze stałymi; ${fixedNote}).`,
    );
  } else {
    insights.push(
      `Twoja średnia cena (${effectiveRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) jest zgodna z pełną taryfą G11 dla ${op.name} (${effectiveReferenceRatePerKwh.toFixed(2).replace('.', ',')} zł/kWh) — ${fixedNote}.`,
    );
  }

  if (trendPct !== null) {
    const latestAnalyzed = analyzed[analyzed.length - 1];
    if (trendPct >= 10) {
      insights.push(
        `Ostatni wpis (${latestAnalyzed.period}) wykazuje zużycie miesięczne wyższe o +${trendPct}% względem średniej z poprzednich okresów — typowe przy sezonie grzewczym lub dodatkowym urządzeniu.`,
      );
    } else if (trendPct <= -10) {
      insights.push(
        `Ostatni wpis (${latestAnalyzed.period}) wykazuje spadek zużycia miesięcznego o ${trendPct}% względem średniej z poprzednich okresów.`,
      );
    } else {
      insights.push(
        `Zużycie miesięczne w ostatnim okresie (${latestAnalyzed.period}) jest stabilne (${trendPct > 0 ? `+${trendPct}%` : `${trendPct}%`} względem wcześniejszej średniej).`,
      );
    }
  }

  if (projectedAnnualKwh >= 4000) {
    insights.push(
      `Przy rocznym zużyciu ok. ${projectedAnnualKwh.toLocaleString('pl-PL')} kWh warto porównać w zakładce PV i Magazyn taryfę G12/G12w oraz dynamiczną.`,
    );
  } else if (totalMonths < 4) {
    insights.push(
      'Uwaga metodologiczna: prognoza roczna jest prostym przeliczeniem średniej z wpisanych miesięcy. Dla lepszej dokładności dodaj co najmniej 4–6 miesięcy (zima i lato).',
    );
  } else {
    insights.push(
      `Przy obecnym profilu (${projectedAnnualKwh.toLocaleString('pl-PL')} kWh/rok, ${totalMonths} mies. danych) prognozowany wydatek roczny wynosi ok. ${projectedAnnualPln.toLocaleString('pl-PL')} zł.`,
    );
  }

  return {
    billCount,
    actualBillCount: actualBills.length,
    nonActualBillCount: nonActualBills.length,
    excludedFromRateCount,
    hasAnomalyRate,
    onlyForecasts,
    totalMonths,
    totalKwh,
    totalPln,
    effectiveRatePerKwh,
    operatorReferenceRate,
    diffVsReferencePct,
    estimatedFixedMonthlyPln,
    effectiveReferenceRatePerKwh,
    diffVsEffectiveReferencePct,
    estimatedVariableRatePerKwh,
    projectedAnnualKwh,
    projectedAnnualPln,
    trendPct,
    insights,
  };
}
