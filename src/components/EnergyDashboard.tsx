'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  OPERATORS,
  analyzeUserBills,
  calculateEvSession,
  calculateSeasonalSavings,
  detectOperatorByZip,
  estimateBillCheck,
  evaluateBessArbitrageToday,
  findBestNightWindow,
  findBestWindow,
  findBestWindowInRange,
  getPriceStatusTier,
  getSolarWindowStats,
  type BillProfile,
  type BillTariffType,
  type NightPriceWindow,
  type OperatorId,
  type PriceWindow,
  type UserBillEntry,
} from '@/lib/energy';
import pse12mProfile from '@/data/pse-12m-profile.json';
import type { LivePseBundle } from '@/lib/pse';
import { FAQ_ITEMS, type DashboardTab, type SeoPageConfig } from '@/lib/seo';
import {
  BatteryIcon,
  CarIcon,
  ChartIcon,
  DishIcon,
  HomeIcon,
  MapIcon,
  PrinterIcon,
  ReceiptIcon,
  ShareIcon,
  WasherIcon,
} from './Icons';

interface Props {
  page: SeoPageConfig;
  bundle: LivePseBundle;
}

type PriceMode = 'full' | 'rce_brutto' | 'rce_netto';
type PlannerMode = 'day' | 'night';

const BILLS_STORAGE_KEY = 'taniprad_user_bills_v1';
const VALID_BILL_TARIFFS: readonly BillTariffType[] = ['G11', 'G12', 'G12w', 'dynamic'];
const BILL_PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_BILLS_IMPORT_BYTES = 1024 * 1024; // limit pliku kopii JSON: 1 MB
const MAX_BILL_KWH = 1_000_000;
const MAX_BILL_AMOUNT_PLN = 10_000_000;

function isValidBillFields(rec: Partial<UserBillEntry>): boolean {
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

interface SanitizedBills {
  bills: UserBillEntry[];
  skipped: number;
  duplicatePeriods: number;
}

/**
 * Walidacja wpisów rachunków z nieufnego źródła (localStorage / import JSON):
 * odrzuca uszkodzone wpisy (zły format okresu, złe typy, NaN, wartości <= 0),
 * przy kolizji id nadaje nowe id. Gdy dedupePeriods, duplikat okresu zastępuje
 * wcześniejszy wpis (ostatni wygrywa).
 */
function sanitizeBillEntries(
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
    const entry: UserBillEntry = {
      id,
      period: rec.period as string,
      kwh,
      amountPln,
      tariff: rec.tariff as BillTariffType,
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

/** Do analizy i prognozy rocznej: jeden wpis na okres, ostatni wygrywa. */
function dedupeBillsByPeriod(bills: UserBillEntry[]): UserBillEntry[] {
  const byPeriod = new Map<string, UserBillEntry>();
  for (const bill of bills) byPeriod.set(bill.period, bill);
  return [...byPeriod.values()];
}

const SAMPLE_BILLS: UserBillEntry[] = [
  { id: 'sample-2026-09', period: '2026-09', kwh: 265, amountPln: 289.5, tariff: 'G11' },
  { id: 'sample-2026-10', period: '2026-10', kwh: 298, amountPln: 332.0, tariff: 'G11' },
  { id: 'sample-2026-11', period: '2026-11', kwh: 342, amountPln: 389.8, tariff: 'G11' },
  { id: 'sample-2026-12', period: '2026-12', kwh: 368, amountPln: 422.4, tariff: 'G11' },
];

const NAV_TABS: Array<{
  id: DashboardTab;
  label: string;
  shortLabel: string;
}> = [
  { id: 'today', label: 'Dzisiaj i Jutro', shortLabel: 'Dziś' },
  { id: 'planner', label: 'Planer domu', shortLabel: 'Planer' },
  { id: 'bess_pv', label: 'PV i Magazyn', shortLabel: 'PV/BESS' },
  { id: 'ev', label: 'Auto EV', shortLabel: 'EV' },
  { id: 'bills', label: 'Moje Rachunki', shortLabel: 'Rachunki' },
  { id: 'map', label: 'Operatorzy i Mapa', shortLabel: 'Mapa' },
];

function fmtPln(v: number): string {
  return `${v.toFixed(2).replace('.', ',')} zł`;
}

function fmtWindow(w: PriceWindow | null): string {
  if (!w) return '—';
  return `${String(w.start).padStart(2, '0')}:00–${String(w.end).padStart(2, '0')}:00`;
}

function delayHoursFromBedtime(targetStartHour: number, bedtimeHour = 22): number {
  return (targetStartHour - bedtimeHour + 24) % 24;
}

/**
 * Etykieta okna nocnego z jawnym dniem, aby było widać przejście przez
 * północ: „dziś 23:00 – jutro 02:00”, „jutro 00:00–03:00”,
 * po północy „dziś 03:00–06:00”.
 */
function fmtNightWindow(w: NightPriceWindow | null): string {
  if (!w) return '—';
  const hh = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  const startDay = w.startDayOffset === 1 ? 'jutro' : 'dziś';
  if (w.crossesMidnight) {
    const endDay = w.endDayOffset === 1 ? 'jutro' : 'dziś';
    return `${startDay} ${hh(w.start)} – ${endDay} ${hh(w.end)}`;
  }
  return `${startDay} ${hh(w.start)}–${hh(w.end)}`;
}

function renderTabIcon(id: DashboardTab) {
  switch (id) {
    case 'today':
      return <ChartIcon />;
    case 'planner':
      return <HomeIcon />;
    case 'bess_pv':
      return <BatteryIcon />;
    case 'ev':
      return <CarIcon />;
    case 'bills':
      return <ReceiptIcon />;
    case 'map':
      return <MapIcon />;
  }
}

export default function EnergyDashboard({ page, bundle }: Props) {
  const [activeTab, setActiveTab] = useState<DashboardTab>(page.defaultTab);
  const [activeDay, setActiveDay] = useState<'today' | 'tomorrow'>('today');
  const [chartResolution, setChartResolution] = useState<'1h' | '15m'>('1h');
  const [priceMode, setPriceMode] = useState<PriceMode>('full');
  const [plannerMode, setPlannerMode] = useState<PlannerMode>('day');
  const [selectedHour, setSelectedHour] = useState<number>(bundle.currentHour);
  const [selectedQuarterIdx, setSelectedQuarterIdx] = useState<number>(
    bundle.currentHour * 4,
  );
  const [operatorId, setOperatorId] = useState<OperatorId>(page.defaultOperator);
  const [zipInput, setZipInput] = useState('');
  const [regionNote, setRegionNote] = useState(
    'Kliknij region na mapie lub wpisz pełny kod pocztowy (XX-XXX), aby dopasować stawki.',
  );

  // Szybki test rachunku na samej górze (Haczyk 0–5 sek.)
  const [monthlyBillPln, setMonthlyBillPln] = useState(350);
  const [billProfile, setBillProfile] = useState<BillProfile>('standard');

  // Kalkulator domu
  const [preset, setPreset] = useState<'flat' | 'house' | 'bess' | 'ev'>('house');
  const [houseKwh, setHouseKwh] = useState(4500);
  const [pvKwp, setPvKwp] = useState(6);
  const [bessKwh, setBessKwh] = useState(10);
  const [bessCostPln, setBessCostPln] = useState(18000);
  const [evKmPerYear, setEvKmPerYear] = useState(0);

  // Planer ładowania EV
  const [evChargerKw, setEvChargerKw] = useState(7.4);
  const [evNeedKwh, setEvNeedKwh] = useState(25);

  // Prywatny dziennik rachunków (Local-First: wyłącznie localStorage)
  const [bills, setBills] = useState<UserBillEntry[]>([]);
  const [billsHydrated, setBillsHydrated] = useState(false);
  const [billPeriod, setBillPeriod] = useState('2026-12');
  const [billKwhInput, setBillKwhInput] = useState('320');
  const [billAmountInput, setBillAmountInput] = useState('365');
  const [billTariff, setBillTariff] = useState<BillTariffType>('G11');
  const [billsNotice, setBillsNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BILLS_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // Odrzucamy uszkodzone wpisy (m.in. zły format okresu YYYY-MM);
          // duplikaty okresów zostają na liście, a analiza liczy ostatni wpis.
          setBills(sanitizeBillEntries(parsed, false).bills);
        }
      }
    } catch {
      // Ignoruj uszkodzony wpis lub zablokowane localStorage
    } finally {
      setBillsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!billsHydrated) return;
    try {
      window.localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
    } catch {
      // Ignoruj brak miejsca lub tryb prywatny
    }
  }, [bills, billsHydrated]);

  const [copied, setCopied] = useState(false);

  const operator = OPERATORS[operatorId];
  const distAndMargin = operator.distFeeBrutto + 0.06;

  function switchTab(tab: DashboardTab) {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function displayPrice(item: { brutto_kwh: number; netto_kwh: number }): number {
    if (priceMode === 'full') return item.brutto_kwh + distAndMargin;
    if (priceMode === 'rce_brutto') return item.brutto_kwh;
    return item.netto_kwh;
  }

  function displayWindowPrice(w: PriceWindow | null): number {
    if (!w) return 0;
    if (priceMode === 'full') return w.avgBrutto + distAndMargin;
    if (priceMode === 'rce_brutto') return w.avgBrutto;
    return w.avgNetto;
  }

  const priceModeLabel =
    priceMode === 'full'
      ? 'pełna cena z przesyłem'
      : priceMode === 'rce_brutto'
        ? 'sama energia RCE brutto'
        : 'RCE netto (sprzedaż PV)';

  const todaySummary = bundle.today.summary;
  // Bez fallbacku na pierwszą godzinę dnia: brak bieżącej godziny to brak danych,
  // a nie cena z 00:00 podpisana jako „Teraz”.
  const currentItem =
    bundle.today.hourly.find((h) => h.hour === bundle.currentHour) ?? null;

  const currentPrice = currentItem ? displayPrice(currentItem) : null;
  const todayAvg = todaySummary
    ? priceMode === 'full'
      ? todaySummary.avg_brutto_kwh + distAndMargin
      : priceMode === 'rce_brutto'
        ? todaySummary.avg_brutto_kwh
        : todaySummary.avg_netto_kwh
    : null;

  const statusTier = getPriceStatusTier(currentPrice, todayAvg);

  const weekDiffPct =
    todaySummary && bundle.rollingAvgBrutto > 0
      ? Math.round(
          ((todaySummary.avg_brutto_kwh - bundle.rollingAvgBrutto) /
            bundle.rollingAvgBrutto) *
            100,
        )
      : 0;

  const dayObj = activeDay === 'today' ? bundle.today : bundle.tomorrow;
  const solarStats = useMemo(
    () => getSolarWindowStats(bundle.today.hourly),
    [bundle.today.hourly],
  );

  const billCheck = useMemo(
    () =>
      estimateBillCheck({
        monthlyBillPln,
        profile: billProfile,
        operatorId,
        rollingAvgBrutto: bundle.rollingAvgBrutto,
        rollingCheapBrutto: bundle.rollingCheapBrutto,
        rollingPeakBrutto: bundle.rollingPeakBrutto,
      }),
    [
      monthlyBillPln,
      billProfile,
      operatorId,
      bundle.rollingAvgBrutto,
      bundle.rollingCheapBrutto,
      bundle.rollingPeakBrutto,
    ],
  );

  // Planer dzienny: tylko okna startujące od bieżącej godziny (bez przeszłości).
  const dayBest2h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 2, 7, 22, {
        minStartHour: bundle.currentHour,
      }),
    [bundle.today.hourly, bundle.currentHour],
  );
  const dayBest3h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 3, 7, 22, {
        minStartHour: bundle.currentHour,
      }),
    [bundle.today.hourly, bundle.currentHour],
  );
  const dayBest4h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 4, 7, 22, {
        minStartHour: bundle.currentHour,
      }),
    [bundle.today.hourly, bundle.currentHour],
  );

  // Planer nocny (22–7) na połączonej osi dwóch dni: przed północą okno
  // budujemy z dziś 22–23 i jutro 00–06 (nigdy z minionej nocy), po
  // północy z reszty dzisiejszej nocy. Bez cen na jutro zakres ogranicza
  // się do dziś 22:00–24:00, a UI pokazuje o tym komunikat.
  const nightBest2h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        2,
        bundle.currentHour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, bundle.currentHour],
  );
  const nightBest3h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        3,
        bundle.currentHour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, bundle.currentHour],
  );
  const nightBest4h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        4,
        bundle.currentHour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, bundle.currentHour],
  );
  // Brak nocnych godzin jutra (przed publikacją cen po 14:30 albo awaria):
  // planer nocny obejmuje wtedy tylko dziś 22:00–24:00.
  const nightTomorrowMissing =
    bundle.currentHour >= 7 &&
    !bundle.tomorrow.hourly.some((h) => h.hour < 7);

  const worst3 = todaySummary?.worst_3h_window ?? null;
  const worst3Price = displayWindowPrice(worst3);
  const dayBest3Price = displayWindowPrice(dayBest3h);
  const peakPremiumPct =
    dayBest3Price > 0 && worst3Price > dayBest3Price
      ? Math.round(((worst3Price - dayBest3Price) / dayBest3Price) * 100)
      : 0;

  const evSessionBase = useMemo(
    () =>
      calculateEvSession({
        chargerKw: evChargerKw,
        needKwh: evNeedKwh,
        window: null,
        operatorId,
      }),
    [evChargerKw, evNeedKwh, operatorId],
  );
  const evWindow = useMemo(
    () =>
      findBestWindow(
        dayObj.hourly,
        evSessionBase.hoursNeeded,
        activeDay === 'today' ? { minStartHour: bundle.currentHour } : undefined,
      ),
    [dayObj.hourly, evSessionBase.hoursNeeded, activeDay, bundle.currentHour],
  );
  const evSession = useMemo(
    () =>
      calculateEvSession({
        chargerKw: evChargerKw,
        needKwh: evNeedKwh,
        window: evWindow,
        operatorId,
      }),
    [evChargerKw, evNeedKwh, evWindow, operatorId],
  );

  const bessTodayCheck = useMemo(() => {
    const cheap =
      todaySummary?.best_3h_window?.avgBrutto ?? bundle.rollingCheapBrutto;
    const peak =
      todaySummary?.worst_3h_window?.avgBrutto ?? bundle.rollingPeakBrutto;
    return evaluateBessArbitrageToday({
      cheapBrutto: cheap,
      peakBrutto: peak,
      bessKwh,
      bessCostPln,
    });
  }, [
    todaySummary,
    bundle.rollingCheapBrutto,
    bundle.rollingPeakBrutto,
    bessKwh,
    bessCostPln,
  ]);

  const savings = useMemo(
    () =>
      calculateSeasonalSavings(
        {
          operatorId,
          houseKwh,
          pvKwp,
          bessKwh,
          bessCostPln,
          evKmPerYear,
        },
        pse12mProfile.months,
      ),
    [operatorId, houseKwh, pvKwp, bessKwh, bessCostPln, evKmPerYear],
  );

  const sortedBills = useMemo(
    () => [...bills].sort((a, b) => a.period.localeCompare(b.period)),
    [bills],
  );

  // Prognoza roczna liczona na unikalnych okresach (ostatni wpis wygrywa),
  // a nie na liczbie wpisów — duplikat okresu nie zawyża liczby miesięcy.
  const uniquePeriodBills = useMemo(() => dedupeBillsByPeriod(bills), [bills]);
  const duplicateBillPeriods = bills.length - uniquePeriodBills.length;
  const hasBillPeriodGaps = useMemo(() => {
    if (uniquePeriodBills.length < 2) return false;
    const monthIdx = uniquePeriodBills
      .map((b) => {
        const [year, month] = b.period.split('-').map(Number);
        return year * 12 + (month - 1);
      })
      .sort((a, b) => a - b);
    return monthIdx[monthIdx.length - 1] - monthIdx[0] + 1 !== monthIdx.length;
  }, [uniquePeriodBills]);

  const billsAnalysis = useMemo(
    () => analyzeUserBills(uniquePeriodBills, operatorId),
    [uniquePeriodBills, operatorId],
  );

  function handleAddBill(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const period = billPeriod.trim();
    const kwh = Number(billKwhInput.replace(',', '.'));
    const amountPln = Number(billAmountInput.replace(',', '.'));

    if (!BILL_PERIOD_RE.test(period)) {
      setBillsNotice('Podaj okres w formacie RRRR-MM (np. 2026-12).');
      return;
    }
    if (
      !Number.isFinite(kwh) ||
      kwh <= 0 ||
      kwh > MAX_BILL_KWH ||
      !Number.isFinite(amountPln) ||
      amountPln <= 0 ||
      amountPln > MAX_BILL_AMOUNT_PLN
    ) {
      setBillsNotice('Zużycie (kWh) i kwota (zł) muszą być dodatnie i w realnym zakresie.');
      return;
    }

    const entry: UserBillEntry = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      period,
      kwh: Number(kwh.toFixed(1)),
      amountPln: Number(amountPln.toFixed(2)),
      tariff: billTariff,
    };
    const periodAlreadyExists = bills.some((item) => item.period === period);
    setBills((prev) => [...prev, entry]);
    setBillsNotice(
      periodAlreadyExists
        ? `Zapisano rachunek za okres ${period}. Uwaga: masz już wpis z tego okresu — do analizy i prognozy liczony jest ostatni wpis.`
        : `Zapisano rachunek za okres ${period} wyłącznie w pamięci tej przeglądarki.`,
    );
  }

  function handleDeleteBill(id: string) {
    setBills((prev) => prev.filter((item) => item.id !== id));
    setBillsNotice('Usunięto wybrany rachunek.');
  }

  function handleLoadSampleBills() {
    setBills(SAMPLE_BILLS);
    setBillsNotice('Wczytano 4 przykładowe rachunki miesięczne (wrzesień–grudzień).');
  }

  function handleClearBills() {
    setBills([]);
    setBillsNotice('Wyczyszczono wszystkie zapisane rachunki z pamięci przeglądarki.');
  }

  function handleExportBills() {
    const payload = JSON.stringify(sortedBills, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taniprad-rachunki-${bundle.today.date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBillsNotice('Wyeksportowano kopię rachunków do pliku JSON.');
  }

  async function handleImportBills(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BILLS_IMPORT_BYTES) {
        setBillsNotice(
          'Plik kopii jest za duży (limit 1 MB). Wybierz plik wyeksportowany z tej strony.',
        );
        return;
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        setBillsNotice('Nieprawidłowy plik kopii (oczekiwano listy rachunków JSON).');
        return;
      }
      // Walidacja typów i zakresów, deduplikacja id (nowe przy kolizji)
      // i okresów (ostatni wpis z okresu wygrywa).
      const {
        bills: imported,
        skipped,
        duplicatePeriods,
      } = sanitizeBillEntries(parsed, true);
      if (imported.length === 0) {
        setBillsNotice('Plik nie zawiera poprawnych wpisów rachunków.');
        return;
      }
      if (
        bills.length > 0 &&
        !window.confirm(
          `Wczytanie kopii zastąpi obecne rachunki (${bills.length}) danymi z pliku (${imported.length}). Kontynuować?`,
        )
      ) {
        setBillsNotice('Anulowano wczytywanie kopii — obecne rachunki bez zmian.');
        return;
      }
      setBills(imported);
      const notes = [`Wczytano ${imported.length} rachunków z kopii zapasowej JSON.`];
      if (duplicatePeriods > 0) {
        notes.push(
          `Duplikaty okresów: ${duplicatePeriods} — zostawiono ostatni wpis z każdego okresu.`,
        );
      }
      if (skipped > 0) {
        notes.push(`Pominięto ${skipped} nieprawidłowych wpisów.`);
      }
      setBillsNotice(notes.join(' '));
    } catch {
      setBillsNotice('Nie udało się odczytać pliku JSON.');
    } finally {
      e.target.value = '';
    }
  }

  function toggleFontSize() {
    document.documentElement.classList.toggle('large-font');
  }

  function handleSelectOperator(op: OperatorId, note?: string) {
    setOperatorId(op);
    if (note) setRegionNote(note);
  }

  function handleZipChange(val: string) {
    setZipInput(val);
    const detected = detectOperatorByZip(val);
    if (detected) {
      setOperatorId(detected);
      setRegionNote(
        `Dopasowano na podstawie kodu pocztowego: ${OPERATORS[detected].region}.`,
      );
    }
  }

  function applyPreset(next: 'flat' | 'house' | 'bess' | 'ev') {
    setPreset(next);
    if (next === 'flat') {
      setHouseKwh(2500);
      setPvKwp(0);
      setBessKwh(0);
      setEvKmPerYear(0);
    } else if (next === 'house') {
      setHouseKwh(4500);
      setPvKwp(6);
      setBessKwh(10);
      setEvKmPerYear(0);
    } else if (next === 'bess') {
      setHouseKwh(6500);
      setPvKwp(8);
      setBessKwh(15);
      setEvKmPerYear(0);
    } else {
      setHouseKwh(5000);
      setPvKwp(6);
      setBessKwh(10);
      setEvKmPerYear(20000);
    }
  }

  async function shareTodayPrices() {
    if (!dayBest3h || !worst3) return;
    const bestFull = dayBest3h.avgBrutto + distAndMargin;
    const worstFull = worst3.avgBrutto + distAndMargin;
    const text = `Ceny prądu dziś (${bundle.today.date}, ${operator.name}): w dzień najtaniej ${fmtWindow(dayBest3h)} (${fmtPln(bestFull)}/kWh z przesyłem), najdroższy szczyt ${fmtWindow(worst3)} (${fmtPln(worstFull)}/kWh). Sprawdź na TaniPrąd.pl`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      window.prompt('Skopiuj wiadomość:', text);
    }
  }

  const active2h = plannerMode === 'day' ? dayBest2h : nightBest2h;
  const active3h = plannerMode === 'day' ? dayBest3h : nightBest3h;
  const active4h = plannerMode === 'day' ? dayBest4h : nightBest4h;

  const appliances = todaySummary
    ? [
        {
          icon: <WasherIcon />,
          name: 'Pralka (4× w tygodniu)',
          kwh: 1.5,
          cyclesPerYear: 208,
          win: active2h,
        },
        {
          icon: <DishIcon />,
          name: 'Zmywarka (5× w tygodniu)',
          kwh: 1.2,
          cyclesPerYear: 260,
          win: active2h,
        },
        {
          icon: <BatteryIcon />,
          name: 'Magazyn energii (10 kWh)',
          kwh: 10,
          cyclesPerYear: 300,
          win: active3h,
        },
        {
          icon: <CarIcon />,
          name: 'Auto EV (+25 kWh, 1×/tydz.)',
          kwh: 25,
          cyclesPerYear: 52,
          win: active4h,
        },
      ]
    : [];

  const totalHouseholdApplianceSavings = appliances.reduce((acc, item) => {
    if (!item.win || !worst3) return acc;
    const diffPerKwh = Math.max(0, worst3.avgBrutto - item.win.avgBrutto);
    return acc + Math.round(item.kwh * item.cyclesPerYear * diffPerKwh);
  }, 0);
  const hasAnyPlannerWindow = appliances.some((item) => item.win !== null);

  const hasQuarters = Boolean(dayObj.quarters && dayObj.quarters.length > 0);
  const effectiveResolution: '1h' | '15m' =
    chartResolution === '15m' && hasQuarters ? '15m' : '1h';

  const chartItems = dayObj.hourly;
  const chartVals =
    effectiveResolution === '15m' && dayObj.quarters
      ? dayObj.quarters.map(displayPrice)
      : chartItems.map(displayPrice);
  const chartMax = Math.max(...chartVals, 0.2) * 1.15;
  const chartAvg =
    chartVals.length > 0
      ? chartVals.reduce((a, b) => a + b, 0) / chartVals.length
      : 0;

  const inspectedQuarter =
    effectiveResolution === '15m' && dayObj.quarters
      ? dayObj.quarters[selectedQuarterIdx] || dayObj.quarters[0] || null
      : null;
  const inspectedItem =
    chartItems.find((h) => h.hour === selectedHour) || chartItems[0] || null;
  const inspectedPrice = inspectedQuarter
    ? displayPrice(inspectedQuarter)
    : inspectedItem
      ? displayPrice(inspectedItem)
      : 0;
  const inspectedLabel = inspectedQuarter
    ? inspectedQuarter.period
    : inspectedItem
      ? `${inspectedItem.label}–${String((inspectedItem.hour + 1) % 24).padStart(2, '0')}:00`
      : '';
  const inspectedRce = inspectedQuarter
    ? inspectedQuarter.rce_mwh
    : inspectedItem
      ? inspectedItem.rce_mwh
      : 0;
  const inspectedDiffPct =
    chartAvg > 0 ? Math.round(((inspectedPrice - chartAvg) / chartAvg) * 100) : 0;

  const maxBill = Math.max(
    savings.costG11,
    savings.costG12w,
    savings.costDynamicNoBess,
    savings.costDynamicWithBess,
    1,
  );

  const tariffNoticeBanner = (
    <div className="tariff-notice">
      <div>
        <strong>Ważne dla domowników:</strong> Godziny na tej stronie obniżają rachunek w{' '}
        <strong>taryfie dynamicznej</strong> oraz przy sprzedaży z{' '}
        <strong>fotowoltaiki (net-billing)</strong>. W tradycyjnej stałej taryfie{' '}
        <strong>G11</strong> płacisz tyle samo przez całą dobę (ok.{' '}
        {fmtPln(operator.g11EnergyBrutto + operator.distFeeBrutto)}/kWh).
      </div>
      <button
        type="button"
        className="text-action-btn"
        onClick={() => switchTab('bess_pv')}
      >
        Pełne porównanie z G11 →
      </button>
    </div>
  );

  const priceChartSection = (
    <section id="wykres" className="panel section-gap">
      <div className="section-head">
        <div>
          <h2>
            Wykres cen godzinowych — {dayObj.date} ({priceModeLabel})
            {dayObj.stale && (
              <span className="trend-chip">dane archiwalne / ostatnie znane</span>
            )}
          </h2>
          <p>
            Najedź lub kliknij dowolny słupek, aby sprawdzić dokładną stawkę. Ceny na jutro pojawiają się po 14:30.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {hasQuarters && (
            <div className="seg-group" role="group" aria-label="Rozdzielczość wykresu">
              <button
                type="button"
                className={`seg-btn ${effectiveResolution === '1h' ? 'active' : ''}`}
                onClick={() => setChartResolution('1h')}
              >
                1h (24)
              </button>
              <button
                type="button"
                className={`seg-btn ${effectiveResolution === '15m' ? 'active' : ''}`}
                onClick={() => setChartResolution('15m')}
              >
                15 min ({dayObj.quarters?.length ?? 96})
              </button>
            </div>
          )}
          <div className="seg-group">
            <button
              type="button"
              className={`seg-btn ${activeDay === 'today' ? 'active' : ''}`}
              onClick={() => setActiveDay('today')}
            >
              Dzisiaj ({bundle.today.date.slice(5)})
            </button>
            <button
              type="button"
              className={`seg-btn ${activeDay === 'tomorrow' ? 'active' : ''}`}
              onClick={() => setActiveDay('tomorrow')}
            >
              Jutro ({bundle.tomorrow.date.slice(5)})
            </button>
          </div>
        </div>
      </div>

      {dayObj.available && chartVals.length > 0 ? (
        <>
          {inspectedLabel && (
            <div className="chart-inspector tabular">
              <span>
                Wybrany przedział: <strong>{inspectedLabel}</strong>
              </span>
              <span>
                Cena ({priceModeLabel}):{' '}
                <strong>{fmtPln(inspectedPrice)}/kWh</strong> (RCE: {inspectedRce}{' '}
                zł/MWh netto)
              </span>
              <span
                className={
                  inspectedDiffPct <= -8
                    ? 'c-green'
                    : inspectedDiffPct >= 8
                      ? 'c-red'
                      : ''
                }
                style={{ fontWeight: 700 }}
              >
                {inspectedDiffPct > 0
                  ? `+${inspectedDiffPct}%`
                  : `${inspectedDiffPct}%`}{' '}
                względem średniej dnia
              </span>
              {effectiveResolution === '1h' &&
                inspectedItem?.complete === false && (
                  <span>
                    godzina niepełna ({inspectedItem.quartersCount ?? 'mniej niż 4'} z
                    4 kwadransów PSE) — cena orientacyjna
                  </span>
                )}
            </div>
          )}

          <div className="svg-chart-wrap">
            <svg
              className="svg-chart"
              viewBox="0 0 960 250"
              role="img"
              aria-label="Wykres cen godzinowych prądu PSE"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 210 - ratio * 180;
                const labelVal = (chartMax * ratio).toFixed(2).replace('.', ',');
                return (
                  <g key={ratio}>
                    <line
                      x1="48"
                      y1={y}
                      x2="948"
                      y2={y}
                      stroke="#e2e8f0"
                      strokeWidth="1"
                    />
                    <text
                      x="40"
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#64748b"
                      className="tabular"
                    >
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              {(() => {
                const avgY = 210 - (Math.max(chartAvg, 0) / chartMax) * 180;
                return (
                  <g>
                    <line
                      x1="48"
                      y1={avgY}
                      x2="948"
                      y2={avgY}
                      stroke="#0c1f3f"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                    />
                    <text
                      x="946"
                      y={avgY - 6}
                      textAnchor="end"
                      fontSize="11"
                      fontWeight="700"
                      fill="#0c1f3f"
                    >
                      Średnia: {fmtPln(chartAvg)}
                    </text>
                  </g>
                );
              })()}

              {effectiveResolution === '15m' && dayObj.quarters
                ? dayObj.quarters.map((q, idx) => {
                    const p = displayPrice(q);
                    const total = dayObj.quarters!.length;
                    const slotW = 892 / Math.max(total, 1);
                    const barW = Math.max(3, slotW - 1.5);
                    const barH = Math.max(4, (Math.max(p, 0) / chartMax) * 180);
                    const x = 56 + idx * slotW;
                    const y = 210 - barH;
                    const color =
                      p <= chartAvg * 0.9
                        ? '#15803d'
                        : p >= chartAvg * 1.1
                          ? '#dc2626'
                          : '#d97706';
                    const isSelected = idx === selectedQuarterIdx;
                    const showHourLabel = q.quarter === 0 && q.hour % 2 === 0;

                    return (
                      <g
                        key={`${q.period}-${idx}`}
                        className="chart-bar"
                        onMouseEnter={() => setSelectedQuarterIdx(idx)}
                        onClick={() => setSelectedQuarterIdx(idx)}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx="1.5"
                          fill={color}
                          opacity={isSelected ? 1 : 0.82}
                          stroke={isSelected ? '#0c1f3f' : 'none'}
                          strokeWidth={isSelected ? 1.5 : 0}
                        />
                        {showHourLabel && (
                          <text
                            x={x + barW / 2}
                            y="230"
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="600"
                            fill="#475569"
                            className="tabular"
                          >
                            {String(q.hour).padStart(2, '0')}
                          </text>
                        )}
                      </g>
                    );
                  })
                : chartItems.map((item, idx) => {
                    const p = displayPrice(item);
                    const barH = Math.max(4, (Math.max(p, 0) / chartMax) * 180);
                    const x = 56 + idx * 37;
                    const y = 210 - barH;
                    const color =
                      p <= chartAvg * 0.9
                        ? '#15803d'
                        : p >= chartAvg * 1.1
                          ? '#dc2626'
                          : '#d97706';
                    const isSelected = item.hour === selectedHour;
                    const isNow =
                      activeDay === 'today' && item.hour === bundle.currentHour;

                    return (
                      <g
                        key={item.hour}
                        className="chart-bar"
                        onMouseEnter={() => setSelectedHour(item.hour)}
                        onClick={() => setSelectedHour(item.hour)}
                      >
                        <rect
                          x={x}
                          y={y}
                          width="26"
                          height={barH}
                          rx="4"
                          fill={color}
                          opacity={
                            isSelected ? 1 : item.complete === false ? 0.45 : 0.82
                          }
                          stroke={isNow ? '#0c1f3f' : isSelected ? '#0052cc' : 'none'}
                          strokeWidth={isNow || isSelected ? 2 : 0}
                        />
                        <text
                          x={x + 13}
                          y="230"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight={isNow || isSelected ? '800' : '600'}
                          fill={isNow ? '#0052cc' : '#475569'}
                          className="tabular"
                        >
                          {String(item.hour).padStart(2, '0')}
                        </text>
                      </g>
                    );
                  })}
            </svg>
          </div>

          <div className="legend">
            <span>
              <span className="dot" style={{ background: '#15803d' }} />
              Tanie godziny
            </span>
            <span>
              <span className="dot" style={{ background: '#d97706' }} />
              Cena średnia
            </span>
            <span>
              <span className="dot" style={{ background: '#dc2626' }} />
              Godziny szczytu
            </span>
            <span>
              <span className="dot" style={{ background: '#0c1f3f' }} />
              Obecna godzina i linia średniej
            </span>
            {chartItems.some((item) => item.complete === false) && (
              <span>
                <span className="dot" style={{ background: '#94a3b8' }} />
                Jaśniejszy słupek: godzina niepełna (mniej niż 4 kwadranse PSE),
                cena orientacyjna
              </span>
            )}
          </div>
        </>
      ) : (
        <div
          style={{
            textAlign: 'center',
            color: 'var(--muted)',
            padding: '60px 10px',
            background: 'var(--bg)',
            borderRadius: 10,
          }}
        >
          Ceny na {dayObj.date} nie zostały jeszcze opublikowane przez PSE (pojawiają się po 14:30).
        </div>
      )}
    </section>
  );

  const faqSection = (
    <section id="faq" className="panel">
      <div className="section-head" style={{ marginBottom: 8 }}>
        <h2>Najczęstsze pytania</h2>
      </div>
      {FAQ_ITEMS.map((item) => (
        <div key={item.q} className="faq-item">
          <h3>{item.q}</h3>
          <p>{item.a}</p>
        </div>
      ))}
    </section>
  );

  return (
    <>
      <div className="utility-bar">
        <div className="utility-inner">
          <span className="live-indicator">
            <span className="live-dot" />
            Oficjalne dane PSE (RCE) • Doba {bundle.today.date}
          </span>
          <span>
            Bez rejestracji i podawania telefonu • Aktywny operator:{' '}
            <strong style={{ color: '#fff' }}>{operator.name}</strong>
          </span>
        </div>
      </div>

      <nav className="topbar" aria-label="Główna nawigacja">
        <div className="topbar-inner">
          <Link href="/" className="logo" onClick={() => setActiveTab('today')}>
            <img src="/logo.svg" alt="TaniPrąd.pl" className="logo-img" />
            <span>
              TaniPrąd<span style={{ color: 'var(--primary)' }}>.pl</span>
            </span>
          </Link>
          <div className="nav-links">
            {NAV_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => switchTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              className="a11y-btn"
              onClick={toggleFontSize}
              title="Powiększ tekst"
            >
              Czcionka A+
            </button>
          </div>
        </div>
      </nav>

      <main className="page-wrap">
        {/* Pasek szybkiego wyboru operatora dostępny na każdym widoku */}
        <section className="top-operator-bar" aria-label="Wybierz swojego operatora prądu">
          <div className="top-op-left">
            <span className="top-op-label">Twój operator:</span>
            {Object.values(OPERATORS).map((op) => (
              <button
                key={op.id}
                type="button"
                className={`op-chip ${operatorId === op.id ? 'active' : ''}`}
                onClick={() => handleSelectOperator(op.id, op.region)}
              >
                {op.name}
              </button>
            ))}
          </div>
          <div className="top-op-right">
            <input
              className="zip-mini tabular"
              type="text"
              maxLength={6}
              aria-label="Kod pocztowy do wyboru operatora"
              title="Operator rozpozna się po wpisaniu pełnego kodu pocztowego (XX-XXX)"
              placeholder="Kod np. 30-001"
              value={zipInput}
              onChange={(e) => handleZipChange(e.target.value)}
            />
            <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
              pełny kod XX-XXX
            </span>
            <button
              type="button"
              className="text-action-btn"
              onClick={() => switchTab('map')}
            >
              Nie wiesz? Mapa
            </button>
          </div>
        </section>

        {/* WIDOK 1: Dzisiaj i Jutro */}
        {activeTab === 'today' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Rynek energii elektrycznej w Polsce</div>
                <h1>{page.h1}</h1>
                <p>{page.subtitle}</p>
              </div>
              <div className="seg-group" role="group" aria-label="Sposób wyświetlania ceny">
                <button
                  type="button"
                  className={`seg-btn ${priceMode === 'full' ? 'active' : ''}`}
                  onClick={() => setPriceMode('full')}
                >
                  Pełna cena (z przesyłem)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${priceMode === 'rce_brutto' ? 'active' : ''}`}
                  onClick={() => setPriceMode('rce_brutto')}
                >
                  Energia RCE brutto
                </button>
                <button
                  type="button"
                  className={`seg-btn ${priceMode === 'rce_netto' ? 'active' : ''}`}
                  onClick={() => setPriceMode('rce_netto')}
                >
                  RCE netto (PV)
                </button>
              </div>
            </header>

            <section className="overview-grid" aria-label="Szybki test rachunku i radar szczytu">
              <div className="panel-elevated">
                <div className="quick-title" style={{ fontSize: 'calc(19px * var(--font-scale))' }}>
                  Sprawdź w 5 sekund, czy przepłacasz za prąd
                </div>
                <div className="quick-sub" style={{ marginBottom: 14 }}>
                  Przesuń jeden suwak i wybierz swój dom — od razu zobaczysz roczną skalę zamiast drobnych groszy.
                </div>

                <div className="field" style={{ marginBottom: 14 }}>
                  <div className="step-label">
                    <span>Ile płacisz miesięcznie za prąd?</span>
                    <span className="val tabular" style={{ fontSize: 16 }}>
                      {monthlyBillPln.toLocaleString('pl-PL')} zł / mies.
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={1500}
                    step={25}
                    value={monthlyBillPln}
                    aria-label="Miesięczny rachunek za prąd w złotych"
                    onChange={(e) => setMonthlyBillPln(Number(e.target.value))}
                  />
                </div>

                <div className="profile-pills" role="group" aria-label="Profil gospodarstwa">
                  <button
                    type="button"
                    className={`profile-pill ${billProfile === 'standard' ? 'active' : ''}`}
                    onClick={() => setBillProfile('standard')}
                  >
                    Zwykły dom
                  </button>
                  <button
                    type="button"
                    className={`profile-pill ${billProfile === 'pv' ? 'active' : ''}`}
                    onClick={() => setBillProfile('pv')}
                  >
                    Mam fotowoltaikę
                  </button>
                  <button
                    type="button"
                    className={`profile-pill ${billProfile === 'heat_ev' ? 'active' : ''}`}
                    onClick={() => setBillProfile('heat_ev')}
                  >
                    Pompa ciepła / Auto EV
                  </button>
                </div>

                <div
                  className={`verdict-box ${
                    billCheck.worthSwitching ? 'verdict-save' : 'verdict-stay'
                  }`}
                >
                  <div className="verdict-top">
                    <span className="verdict-annual tabular">
                      Wydajesz ok. {billCheck.annualBillPln.toLocaleString('pl-PL')} zł / rok
                    </span>
                    <span className="verdict-est tabular">
                      (~{billCheck.estimatedKwh.toLocaleString('pl-PL')} kWh)
                    </span>
                  </div>

                  {billCheck.worthSwitching ? (
                    <div className="verdict-headline tabular">
                      Szacowany przedział: ok.{' '}
                      {billCheck.conservativeSavingsPln.toLocaleString('pl-PL')} –{' '}
                      {billCheck.optimisticSavingsPln.toLocaleString('pl-PL')} zł / rok
                      <span className="verdict-months">
                        bazowo ~{billCheck.potentialAnnualSavingsPln.toLocaleString('pl-PL')} zł ({String(billCheck.freeMonthsEquivalent).replace('.', ',')} mies. prądu) • symulacja na bazie 12 mies. PSE, nie stanowi gwarancji
                      </span>
                    </div>
                  ) : (
                    <div className="verdict-headline">{billCheck.verdictTitle}</div>
                  )}
                  <p className="verdict-note">{billCheck.verdictNote}</p>
                </div>

                <div className="live-inline-strip">
                  <div className="live-inline-left tabular">
                    <span
                      className={`status-pill ${
                        statusTier === 'cheap'
                          ? 'pill-cheap'
                          : statusTier === 'high'
                            ? 'pill-high'
                            : statusTier === 'mid'
                              ? 'pill-mid'
                              : ''
                      }`}
                      style={
                        statusTier === 'unavailable'
                          ? {
                              background: 'var(--surface-subtle)',
                              color: 'var(--navy-muted)',
                            }
                          : undefined
                      }
                    >
                      <span className="status-dot" />
                      {statusTier !== 'unavailable' && currentItem && currentPrice !== null
                        ? `Teraz (${currentItem.label}): ${fmtPln(currentPrice)}/kWh`
                        : 'Brak danych PSE'}
                    </span>
                    {bundle.today.stale && (
                      <span className="trend-chip" style={{ marginLeft: 0 }}>
                        Dane archiwalne — ostatnie znane ceny PSE
                      </span>
                    )}
                    {todaySummary && (
                      <span className="trend-chip tabular" style={{ marginLeft: 0 }}>
                        Dziś {weekDiffPct > 0 ? `+${weekDiffPct}%` : `${weekDiffPct}%`} vs 7 dni
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={shareTodayPrices}
                    disabled={!dayBest3h || !worst3}
                    title={
                      !dayBest3h || !worst3
                        ? 'Brak dzisiejszego okna dziennego do udostępnienia — sprawdź jutro'
                        : undefined
                    }
                    style={
                      !dayBest3h || !worst3
                        ? { opacity: 0.5, cursor: 'not-allowed' }
                        : undefined
                    }
                  >
                    <ShareIcon />
                    {copied ? 'Skopiowano' : 'Udostępnij'}
                  </button>
                </div>
              </div>

              <div className="panel" aria-label="Czerwony Radar godzin szczytu">
                <div className="radar-header">
                  <span className="status-pill pill-high">
                    <span className="status-dot" />
                    Czerwony Radar Szczytu
                  </span>
                  <span className="radar-sub">
                    {operator.name} • {bundle.today.date}
                    {bundle.today.stale ? ' • dane archiwalne / ostatnie znane' : ''}
                  </span>
                </div>

                <h2 className="radar-title">Jakich godzin dziś unikać?</h2>

                <div className="radar-alert">
                  <div className="radar-window-label">Najdroższe 3 godziny dzisiaj</div>
                  <div className="radar-window tabular">{fmtWindow(worst3)}</div>
                  <div className="radar-rate tabular">
                    {worst3 ? `${fmtPln(worst3Price)} / kWh (${priceModeLabel})` : 'Brak danych PSE'}
                    {peakPremiumPct > 0 && (
                      <span className="radar-pct">
                        +{peakPremiumPct}% drożej niż w tanim oknie dnia
                      </span>
                    )}
                  </div>
                  <p className="radar-advice">
                    W tych godzinach nie włączaj suszarki, piekarnika, bojlera ani ładowarki auta. Jedna godzina pracy prądożernych sprzętów w szczycie kosztuje wyraźnie więcej niż w spokojniejszym oknie dnia.
                  </p>
                </div>

                <div className="metric-strip" style={{ marginTop: 18 }}>
                  <div>
                    <div className="metric-item-label">Najtaniej w dzień (07–22)</div>
                    <div className="metric-item-val c-green tabular">
                      {fmtWindow(dayBest3h)}
                    </div>
                    <div className="kpi-sub tabular">
                      {dayBest3h
                        ? `${fmtPln(dayBest3Price)}/kWh`
                        : 'brak okna dziś — sprawdź jutro'}
                    </div>
                  </div>
                  <div>
                    <div className="metric-item-label">Średnia dnia</div>
                    <div className="metric-item-val tabular">
                      {todayAvg !== null ? fmtPln(todayAvg) : '—'}
                    </div>
                    <div className="kpi-sub">Z całego dnia</div>
                  </div>
                  <div>
                    <div className="metric-item-label">Różnica dzień / szczyt</div>
                    <div className="metric-item-val tabular">
                      {dayBest3h && worst3 ? fmtPln(worst3Price - dayBest3Price) : '—'}
                    </div>
                    <div className="kpi-sub">Na każdej kWh</div>
                  </div>
                </div>
              </div>
            </section>

            {tariffNoticeBanner}
            {priceChartSection}
          </>
        )}

        {/* WIDOK 2: Planer domu */}
        {activeTab === 'planner' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Codzienne oszczędności w normalnych godzinach</div>
                <h1>Ludzki Planer Dnia</h1>
                <p>
                  Zamiast wstawania o 4:00 rano dobieramy najtańsze okna w ciągu dnia (07:00–22:00) albo gotowy czas opóźnionego startu na noc.
                </p>
              </div>
            </header>

            <section id="urzadzenia" className="panel section-gap">
              <div className="section-head">
                <div>
                  <h2>Kiedy najlepiej włączyć sprzęty domowe?</h2>
                  <p>
                    {plannerMode === 'day'
                      ? 'Pokazujemy najtańsze godziny w ciągu dnia (07:00–22:00) od bieżącej godziny, kiedy normalnie jesteś w domu.'
                      : bundle.currentHour < 7
                        ? 'Tryb nocny: pokazujemy resztę dzisiejszej nocy od bieżącej godziny do 07:00.'
                        : 'Tryb nocny (dziś 22:00 – jutro 07:00): przed snem ustaw opóźniony start w urządzeniu — nie musisz wstawać w nocy.'}
                  </p>
                  {bundle.today.stale && (
                    <span
                      className="trend-chip"
                      style={{ marginLeft: 0, marginTop: 8 }}
                    >
                      Dane archiwalne — ostatnie znane ceny PSE
                    </span>
                  )}
                </div>
                <div className="seg-group" role="group" aria-label="Tryb planera">
                  <button
                    type="button"
                    className={`seg-btn ${plannerMode === 'day' ? 'active' : ''}`}
                    onClick={() => setPlannerMode('day')}
                  >
                    W ciągu dnia (07:00–22:00)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${plannerMode === 'night' ? 'active' : ''}`}
                    onClick={() => setPlannerMode('night')}
                  >
                    Opóźniony start w nocy (22:00–07:00)
                  </button>
                </div>
              </div>

              {appliances.length === 0 && (
                <div className="alert-box alert-warn">
                  Brak danych PSE na dziś — planer pokaże okna po publikacji cen.
                </div>
              )}

              {plannerMode === 'night' && nightTomorrowMissing && (
                <div className="alert-box alert-warn">
                  Ceny na jutro nie zostały jeszcze opublikowane przez PSE
                  (pojawiają się po 14:30) — planer nocny obejmuje na razie
                  tylko dziś 22:00–24:00, więc dłuższe okna pojawią się po
                  publikacji.
                </div>
              )}

              <div className="appliance-grid-4">
                {appliances.map((item) => {
                  if (!item.win) {
                    return (
                      <div key={item.name} className="planner-card">
                        <div className="quick-row-left" style={{ marginBottom: 10 }}>
                          <span className="icon-badge">{item.icon}</span>
                          <div className="quick-name">{item.name}</div>
                        </div>
                        <div className="window-chip tabular">Brak okna dziś</div>
                        <div className="quick-meta">
                          {plannerMode === 'day'
                            ? 'Nie ma już wolnego okna w ciągu dnia — sprawdź jutro.'
                            : nightTomorrowMissing
                              ? 'Ceny na jutro nie zostały jeszcze opublikowane — na razie dostępne jest tylko okno dziś 22:00–24:00.'
                              : bundle.currentHour < 7
                                ? 'Nie ma już ciągłego okna tej nocy — sprawdź kolejną noc.'
                                : 'Brak ciągłego okna nadchodzącej nocy w danych na dziś i jutro.'}
                        </div>
                      </div>
                    );
                  }
                  const bestRate = item.win.avgBrutto + distAndMargin;
                  const costBest = item.kwh * bestRate;
                  const annualSaved = worst3
                    ? Math.max(
                        0,
                        Math.round(
                          item.kwh *
                            item.cyclesPerYear *
                            (worst3.avgBrutto + distAndMargin - bestRate),
                        ),
                      )
                    : null;
                  const nightWin =
                    plannerMode === 'night'
                      ? (item.win as NightPriceWindow)
                      : null;
                  // Przed 22:00 opóźnienie liczymy od 22:00 (przed snem),
                  // w nocy — od bieżącej godziny.
                  const nightDelayHint = nightWin
                    ? bundle.currentHour >= 7 && bundle.currentHour < 22
                      ? `Przed snem (22:00) ustaw opóźnienie +${delayHoursFromBedtime(nightWin.start, 22)} h`
                      : (() => {
                          const delayFromNow =
                            nightWin.startDayOffset * 24 +
                            nightWin.start -
                            bundle.currentHour;
                          return delayFromNow <= 0
                            ? 'Możesz włączyć już teraz (bieżąca godzina)'
                            : `Start za ok. ${delayFromNow} h od teraz`;
                        })()
                    : null;

                  return (
                    <div key={item.name} className="planner-card">
                      <div className="quick-row-left" style={{ marginBottom: 10 }}>
                        <span className="icon-badge">{item.icon}</span>
                        <div className="quick-name">{item.name}</div>
                      </div>
                      <div className="window-chip tabular">
                        Najlepiej:{' '}
                        {nightWin ? fmtNightWindow(nightWin) : fmtWindow(item.win)}
                      </div>
                      {nightDelayHint && (
                        <div className="delay-hint tabular">{nightDelayHint}</div>
                      )}
                      <div className="planner-annual tabular">
                        {annualSaved !== null ? (
                          <>
                            ok.{' '}
                            <strong>
                              +{annualSaved.toLocaleString('pl-PL')} zł / rok
                            </strong>
                          </>
                        ) : (
                          '—'
                        )}
                      </div>
                      <div className="quick-meta tabular">
                        {annualSaved !== null
                          ? `W skali roku zamiast szczytu • cykl: ${fmtPln(costBest)}`
                          : `Koszt cyklu: ${fmtPln(costBest)}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="planner-footnote tabular">
                {hasAnyPlannerWindow ? (
                  <>
                    Łączny efekt unikania godzin szczytu dla powyższego zestawu przy{' '}
                    {operator.name}:{' '}
                    <strong>
                      ok. +{totalHouseholdApplianceSavings.toLocaleString('pl-PL')} zł /
                      rok
                    </strong>{' '}
                    (na podstawie dzisiejszej różnicy cen w PSE).
                  </>
                ) : (
                  'Brak okna dziś dla wybranego trybu — sprawdź jutro po publikacji cen PSE.'
                )}
              </div>
            </section>

            {tariffNoticeBanner}
            {faqSection}
          </>
        )}

        {/* WIDOK 3: PV i Magazyn energii */}
        {activeTab === 'bess_pv' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Prosument Net-billing i BESS</div>
                <h1>
                  {page.defaultTab === 'bess_pv'
                    ? page.h1
                    : 'Fotowoltaika i kalkulator magazynu energii'}
                </h1>
                <p>
                  Sprawdź dzisiejsze ceny sprzedaży RCE netto (10:00–16:00), alert cen ujemnych i policz opłacalność magazynu energii dla Twojego domu.
                </p>
              </div>
            </header>

            <section className="two-col-grid">
              <div className="panel">
                <div className="quick-title">Dla właścicieli Fotowoltaiki (Net-billing)</div>
                <div className="quick-sub">
                  Realne stawki sprzedaży (RCE netto, z obcięciem cen ujemnych do 0,00 zł zgodnie z ustawą o OZE) w godz. 10:00–16:00.
                </div>
                {solarStats ? (
                  <>
                    <div className="sub-metrics">
                      <div className="sub-tile">
                        <div className="sub-tile-lbl">Średnia sprzedaż net-billing</div>
                        <div className="sub-tile-val tabular">
                          {fmtPln(solarStats.netBillingAvgSellNetto)} / kWh netto
                        </div>
                      </div>
                      <div className="sub-tile">
                        <div className="sub-tile-lbl">Najniższa stawka w południe</div>
                        <div className="sub-tile-val tabular">
                          {fmtPln(solarStats.minNettoKwh)} / kWh netto
                        </div>
                      </div>
                    </div>
                    <div
                      className={`alert-box ${
                        solarStats.hasNegativeOrZero ? 'alert-warn' : 'alert-ok'
                      }`}
                    >
                      {solarStats.hasNegativeOrZero
                        ? `Uwaga — ceny ujemne lub bliskie zera w godz.: ${solarStats.lowPriceHours
                            .map((h) => `${String(h).padStart(2, '0')}:00`)
                            .join(', ')}. Lepiej zużyć prąd na miejscu (bojler / magazyn) niż oddawać do sieci.`
                        : 'Dzisiaj brak godzin z ceną ujemną lub zerową — sprzedaż nadwyżek z PV do sieci jest dodatnia przez całą dobę.'}
                    </div>
                  </>
                ) : (
                  <div className="alert-box alert-ok">Brak danych godzinowych na dzisiaj.</div>
                )}
              </div>

              <div className="panel">
                <div className="quick-title">
                  Próg opłacalności cyklu BESS (LCOS + LFP)
                </div>
                <div className="quick-sub">
                  Sprawdzenie inżynierskie dla magazynu {bessKwh} kWh: sprawność AC–DC–AC ({bessTodayCheck.rtePct}%) oraz koszt degradacji ogniw LFP.
                </div>
                <div
                  className={`verdict-box ${
                    bessTodayCheck.profitableToChargeFromGrid
                      ? 'verdict-save'
                      : 'verdict-stay'
                  }`}
                >
                  <div className="verdict-headline" style={{ fontSize: 18 }}>
                    {bessTodayCheck.verdictTitle}
                  </div>
                  <p className="verdict-note">{bessTodayCheck.verdictNote}</p>
                </div>
                <div className="sub-metrics" style={{ marginTop: 12 }}>
                  <div className="sub-tile">
                    <div className="sub-tile-lbl">Koszt degradacji LFP</div>
                    <div className="sub-tile-val tabular">
                      ~{fmtPln(bessTodayCheck.degradationPerKwh)} / kWh
                    </div>
                  </div>
                  <div className="sub-tile">
                    <div className="sub-tile-lbl">Minimalny próg różnicy</div>
                    <div className="sub-tile-val tabular">
                      min. {fmtPln(bessTodayCheck.breakEvenSpreadPln)} / kWh
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section id="kalkulator" className="panel section-gap">
              <div className="section-head">
                <div>
                  <h2>Kalkulator oszczędności dla Twojego domu</h2>
                  <p>
                    Symulacja na podstawie{' '}
                    <strong>12 miesięcy rzeczywistych danych PSE</strong> ({pse12mProfile.totalSampleDays} dób ze wszystkich 4 pór roku) oraz polskiej sezonowości PV.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => window.print()}
                >
                  <PrinterIcon />
                  Drukuj / Zapisz PDF
                </button>
              </div>

              <div className="preset-grid">
                <button
                  type="button"
                  className={`preset-btn ${preset === 'flat' ? 'active' : ''}`}
                  onClick={() => applyPreset('flat')}
                >
                  <div className="preset-title">Mieszkanie</div>
                  <div className="preset-sub">2 500 kWh, bez PV i magazynu</div>
                </button>
                <button
                  type="button"
                  className={`preset-btn ${preset === 'house' ? 'active' : ''}`}
                  onClick={() => applyPreset('house')}
                >
                  <div className="preset-title">Dom z PV 6 kWp</div>
                  <div className="preset-sub">4 500 kWh + magazyn 10 kWh</div>
                </button>
                <button
                  type="button"
                  className={`preset-btn ${preset === 'bess' ? 'active' : ''}`}
                  onClick={() => applyPreset('bess')}
                >
                  <div className="preset-title">Duży dom + PV 8 kWp</div>
                  <div className="preset-sub">6 500 kWh + magazyn 15 kWh</div>
                </button>
                <button
                  type="button"
                  className={`preset-btn ${preset === 'ev' ? 'active' : ''}`}
                  onClick={() => applyPreset('ev')}
                >
                  <div className="preset-title">Dom + PV + Auto EV</div>
                  <div className="preset-sub">5 000 kWh + 20 000 km EV</div>
                </button>
              </div>

              <div className="calc-grid">
                <div>
                  <div className="field">
                    <div className="step-label">
                      <span>1. Dostawca prądu</span>
                    </div>
                    <select
                      aria-label="Dostawca prądu"
                      value={operatorId}
                      onChange={(e) =>
                        handleSelectOperator(e.target.value as OperatorId)
                      }
                    >
                      {Object.values(OPERATORS).map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name} (dystrybucja ~{fmtPln(op.distFeeBrutto)}/kWh)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <div className="step-label">
                      <span>2. Roczne zużycie prądu domu</span>
                      <span className="val tabular">
                        {houseKwh.toLocaleString('pl-PL')} kWh
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1500}
                      max={15000}
                      step={250}
                      value={houseKwh}
                      onChange={(e) => setHouseKwh(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="step-label">
                      <span>3. Moc instalacji fotowoltaicznej (PV)</span>
                      <span className="val tabular">{pvKwp} kWp</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.5}
                      value={pvKwp}
                      onChange={(e) => setPvKwp(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="step-label">
                      <span>4. Pojemność magazynu energii (BESS)</span>
                      <span className="val tabular">{bessKwh} kWh</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={2.5}
                      value={bessKwh}
                      onChange={(e) => setBessKwh(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="step-label">
                      <span>5. Koszt magazynu (po dotacji Mój Prąd)</span>
                      <span className="val tabular">
                        {bessCostPln.toLocaleString('pl-PL')} zł
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5000}
                      max={50000}
                      step={1000}
                      value={bessCostPln}
                      onChange={(e) => setBessCostPln(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <div className="step-label">
                      <span>6. Auto elektryczne — przebieg roczny</span>
                      <span className="val tabular">
                        {evKmPerYear.toLocaleString('pl-PL')} km
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40000}
                      step={1000}
                      value={evKmPerYear}
                      onChange={(e) => setEvKmPerYear(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div>
                  <div className="scenario-grid" role="group" aria-label="Trzy scenariusze oszczędności rocznej">
                    <div className="scenario-card">
                      <div className="scenario-label">Ostrożny</div>
                      <div className="scenario-sub">bez pilnowania</div>
                      <div className="scenario-val tabular">
                        {savings.conservativeAnnualSavingsPln >= 0 ? '+' : ''}
                        {savings.conservativeAnnualSavingsPln.toLocaleString('pl-PL')} zł
                      </div>
                    </div>
                    <div className="scenario-card scenario-base">
                      <div className="scenario-label">Scenariusz bazowy</div>
                      <div className="scenario-sub">12 mies. PSE</div>
                      <div className="scenario-val tabular">
                        {savings.baseAnnualSavingsPln >= 0 ? '+' : ''}
                        {savings.baseAnnualSavingsPln.toLocaleString('pl-PL')} zł
                      </div>
                    </div>
                    <div className="scenario-card">
                      <div className="scenario-label">Aktywny</div>
                      <div className="scenario-sub">automatyka EMS</div>
                      <div className="scenario-val tabular">
                        {savings.optimisticAnnualSavingsPln >= 0 ? '+' : ''}
                        {savings.optimisticAnnualSavingsPln.toLocaleString('pl-PL')} zł
                      </div>
                    </div>
                  </div>

                  <div className="compare-bars">
                    <div className="compare-row">
                      <div className="compare-row-head tabular">
                        <span>Tradycyjna taryfa G11 (stała)</span>
                        <strong>{savings.costG11.toLocaleString('pl-PL')} zł / rok</strong>
                      </div>
                      <div className="compare-track">
                        <div
                          className="compare-fill"
                          style={{
                            width: `${Math.round((savings.costG11 / maxBill) * 100)}%`,
                            background: '#64748b',
                          }}
                        />
                      </div>
                    </div>

                    <div className="compare-row">
                      <div className="compare-row-head tabular">
                        <span>Taryfa G12w (noce, weekendy i święta)</span>
                        <strong>{savings.costG12w.toLocaleString('pl-PL')} zł / rok</strong>
                      </div>
                      <div className="compare-track">
                        <div
                          className="compare-fill"
                          style={{
                            width: `${Math.round((savings.costG12w / maxBill) * 100)}%`,
                            background: '#475569',
                          }}
                        />
                      </div>
                    </div>

                    <div className="compare-row">
                      <div className="compare-row-head tabular">
                        <span>Taryfa dynamiczna (bez magazynu)</span>
                        <strong>
                          {savings.costDynamicNoBess.toLocaleString('pl-PL')} zł / rok
                        </strong>
                      </div>
                      <div className="compare-track">
                        <div
                          className="compare-fill"
                          style={{
                            width: `${Math.round((savings.costDynamicNoBess / maxBill) * 100)}%`,
                            background: '#0052cc',
                          }}
                        />
                      </div>
                    </div>

                    <div className="compare-row">
                      <div className="compare-row-head tabular">
                        <span>Taryfa dynamiczna + Magazyn energii</span>
                        <strong className="c-green">
                          {savings.costDynamicWithBess.toLocaleString('pl-PL')} zł / rok
                        </strong>
                      </div>
                      <div className="compare-track">
                        <div
                          className="compare-fill"
                          style={{
                            width: `${Math.round((savings.costDynamicWithBess / maxBill) * 100)}%`,
                            background: '#15803d',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="sub-metrics">
                    <div className="sub-tile">
                      <div className="sub-tile-lbl">Zwrot magazynu (PV + arbitraż)</div>
                      <div className="sub-tile-val tabular">
                        {savings.bessPaybackYears !== null
                          ? `ok. ${savings.bessPaybackYears} lat (${savings.annualBessArbitrage.toLocaleString('pl-PL')} zł/rok)`
                          : 'Ustaw magazyn > 0 kWh'}
                      </div>
                    </div>
                    <div className="sub-tile">
                      <div className="sub-tile-lbl">Koszt 100 km autem EV (tanie okno)</div>
                      <div className="sub-tile-val tabular" style={{ color: 'var(--primary)' }}>
                        {fmtPln(savings.evCostPer100Km)} (benzyna ~50 zł)
                      </div>
                    </div>
                  </div>

                  <div className="seasonal-box">
                    <div className="seasonal-head">
                      <span>Rozkład oszczędności w 12 miesiącach (Sty–Gru, scenariusz bazowy)</span>
                      <span className="tabular">Suma: {savings.baseAnnualSavingsPln >= 0 ? '+' : ''}{savings.baseAnnualSavingsPln.toLocaleString('pl-PL')} zł</span>
                    </div>
                    <div className="seasonal-bars">
                      {(() => {
                        const maxAbs = Math.max(
                          ...savings.monthlyBreakdown.map((m) => Math.abs(m.savingsPln)),
                          10,
                        );
                        return savings.monthlyBreakdown.map((m) => {
                          const hPct = Math.max(
                            8,
                            Math.round((Math.abs(m.savingsPln) / maxAbs) * 100),
                          );
                          return (
                            <div
                              key={m.month}
                              className="seasonal-col"
                              title={`${m.label}: ${m.savingsPln >= 0 ? '+' : ''}${m.savingsPln} zł (PV: ${m.pvKwh} kWh)`}
                            >
                              <div className="seasonal-val tabular">
                                {m.savingsPln >= 0 ? `${m.savingsPln}` : m.savingsPln}
                              </div>
                              <div className="seasonal-track">
                                <div
                                  className={`seasonal-fill ${m.savingsPln >= 0 ? 'pos' : 'neg'}`}
                                  style={{ height: `${hPct}%` }}
                                />
                              </div>
                              <div className="seasonal-lbl">{m.label}</div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  <div className="disclaimer-box">
                    <strong>Nota prawno-metodologiczna:</strong> Przedstawione kwoty stanowią wyłącznie symulację historyczną na podstawie 12 miesięcy danych PSE ({pse12mProfile.totalSampleDays} reprezentatywnych dób z 2026 r.) i nie stanowią obietnicy ani gwarancji przyszłych oszczędności. Rzeczywisty wynik zależy od przyszłych cen giełdowych, warunków umowy z operatorem oraz nawyków domowników.
                  </div>

                  <details className="method-details">
                    <summary>Jak to policzyliśmy? (Założenia i metodologia)</summary>
                    <div className="method-body">
                      <div>
                        • <strong>Stawki rynkowe</strong>: 12-miesięczny profil PSE (RCE) obejmujący wszystkie 4 pory roku ({pse12mProfile.totalSampleDays} dób w 2026 r.), powiększony o 23% VAT i typową marżę sprzedawcy 0,06 zł/kWh.
                      </div>
                      <div>
                        • <strong>Dystrybucja i G11</strong>: stawka zmienna dystrybucji dla {operator.name} ({fmtPln(operator.distFeeBrutto)}/kWh) oraz referencyjna cena energii G11 ({fmtPln(operator.g11EnergyBrutto)}/kWh brutto). Opłaty stałe abonamentowe są zbliżone w obu taryfach.
                      </div>
                      <div>
                        • <strong>Fotowoltaika i magazyn (BESS)</strong>: produkcja PV 950 kWh/kWp rocznie, sprawność cyklu AC–DC–AC 86% (z uwzględnieniem strat falownika i degradacji ogniw LFP: 4 500 cykli przy 80% DoD), zwiększenie autokonsumpcji PV oraz arbitraż cenowy.
                      </div>
                      <div>
                        • <strong>Taryfa G12w</strong>: uwzględnia strefę pozaszczytową w nocy, 13:00–15:00, weekendy i polskie święta ustawowe (udział ok. 55% dla domu lub 68% z autem EV).
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            </section>
          </>
        )}

        {/* WIDOK 4: Auto EV */}
        {activeTab === 'ev' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Ładowanie w domu według cen PSE</div>
                <h1>
                  {page.defaultTab === 'ev'
                    ? page.h1
                    : 'Planer ładowania auta elektrycznego'}
                </h1>
                <p>
                  Dobierz moc ładowarki i ilość kWh, aby wyznaczyć najtańsze ciągłe okno ładowania i koszt przejechania 100 km.
                </p>
              </div>
            </header>

            <section id="pv-ev" className="panel section-gap">
              <div className="quick-title">Wyznacz najtańsze okno ładowania EV</div>
              <div className="quick-sub">
                Wybrany dzień: <strong>{activeDay === 'today' ? 'Dzisiaj' : 'Jutro'}</strong> ({dayObj.date}) • operator: <strong>{operator.name}</strong>.
                {dayObj.stale && (
                  <span className="trend-chip">dane archiwalne / ostatnie znane</span>
                )}
              </div>
              <div className="sub-metrics" style={{ marginBottom: 14 }}>
                <div>
                  <div className="step-label">
                    <span>Moc ładowarki</span>
                  </div>
                  <select
                    aria-label="Moc ładowarki EV"
                    value={evChargerKw}
                    onChange={(e) => setEvChargerKw(Number(e.target.value))}
                  >
                    <option value={2.3}>Gniazdko 2,3 kW</option>
                    <option value={3.7}>1-faza 3,7 kW</option>
                    <option value={7.4}>Wallbox 7,4 kW</option>
                    <option value={11}>Wallbox 11 kW</option>
                  </select>
                </div>
                <div>
                  <div className="step-label">
                    <span>Ile doładować?</span>
                    <span className="val tabular">{evNeedKwh} kWh</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={5}
                    value={evNeedKwh}
                    onChange={(e) => setEvNeedKwh(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="savings-banner" style={{ marginBottom: 0 }}>
                {evWindow ? (
                  <>
                    <div>
                      <div className="savings-banner-label">
                        Najlepsze ciągłe okno ({evSession.hoursNeeded} h ładowania)
                      </div>
                      <div className="savings-banner-num tabular">
                        {fmtWindow(evWindow)}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--navy-muted)', marginTop: 4 }} className="tabular">
                        Do baterii: <strong>{evNeedKwh} kWh</strong> • z licznika (straty ładowarki +{evSession.lossPct}%): <strong>{String(evSession.gridKwh).replace('.', ',')} kWh</strong>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="sub-tile-lbl">Pełny koszt ładowania z przesyłem</div>
                      <div className="kpi-value tabular" style={{ fontSize: 22 }}>
                        {fmtPln(evSession.sessionCostPln)}
                      </div>
                      <div className="kpi-sub tabular">
                        ~{fmtPln(evSession.costPer100Km)} za 100 km (benzyna ~50 zł)
                      </div>
                    </div>
                  </>
                ) : (
                  <div style={{ fontWeight: 600 }}>
                    {activeDay === 'today'
                      ? 'Brak okna ładowania dziś — nie ma już ciągłego okna od bieżącej godziny. Sprawdź jutro.'
                      : 'Brak danych godzinowych dla wybranego dnia.'}
                  </div>
                )}
              </div>

              {evSession.highPowerWarning && (
                <div className="alert-box alert-warn">
                  Uwaga techniczna (11 kW): przy typowym zabezpieczeniu przedlicznikowym 25A jednoczesna praca Wallboxa 11 kW, piekarnika lub pompy ciepła może wywołać zadziałanie bezpiecznika. Rozważ ograniczenie mocy ładowania w aplikacji auta do 7,4 kW w godzinach gotowania.
                </div>
              )}
            </section>

            {priceChartSection}
          </>
        )}

        {/* WIDOK 5: Moje Rachunki (Local-First) */}
        {activeTab === 'bills' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Prywatny rejestr bez logowania</div>
                <h1>
                  {page.defaultTab === 'bills'
                    ? page.h1
                    : 'Moje rachunki za prąd — prywatna analiza'}
                </h1>
                <p>
                  Zapisuj swoje faktury za prąd lokalnie w przeglądarce i sprawdź realną średnią stawkę za kWh, trend zużycia oraz odniesienie do taryfy G11 ({operator.name}).
                </p>
              </div>
            </header>

            <div className="privacy-banner" role="status">
              <strong>Prywatność Local-First:</strong> Twoje rachunki są zapisywane wyłącznie w pamięci tej przeglądarki (localStorage). Nie zbieramy danych osobowych i nie wysyłamy ich na żaden serwer.
            </div>

            <section className="panel section-gap" aria-label="Dodaj nowy rachunek za prąd">
              <div className="section-head" style={{ marginBottom: 14 }}>
                <div>
                  <h2>Dodaj rachunek</h2>
                  <p>Wpisz dane zbiorcze z faktury — nie podawaj numeru klienta, adresu ani PPE.</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleLoadSampleBills}
                >
                  Wczytaj 4 przykładowe rachunki
                </button>
              </div>

              <form className="bills-form" onSubmit={handleAddBill}>
                <div>
                  <label htmlFor="bill-period" className="step-label">
                    Okres (RRRR-MM)
                  </label>
                  <input
                    id="bill-period"
                    className="bills-input tabular"
                    type="month"
                    value={billPeriod}
                    onChange={(e) => setBillPeriod(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bill-kwh" className="step-label">
                    Zużycie (kWh)
                  </label>
                  <input
                    id="bill-kwh"
                    className="bills-input tabular"
                    type="number"
                    min="1"
                    step="0.1"
                    placeholder="np. 320"
                    value={billKwhInput}
                    onChange={(e) => setBillKwhInput(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bill-amount" className="step-label">
                    Kwota (zł)
                  </label>
                  <input
                    id="bill-amount"
                    className="bills-input tabular"
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="np. 365.00"
                    value={billAmountInput}
                    onChange={(e) => setBillAmountInput(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bill-tariff" className="step-label">
                    Taryfa
                  </label>
                  <select
                    id="bill-tariff"
                    value={billTariff}
                    onChange={(e) => setBillTariff(e.target.value as BillTariffType)}
                  >
                    <option value="G11">G11</option>
                    <option value="G12">G12</option>
                    <option value="G12w">G12w</option>
                    <option value="dynamic">Taryfa dynamiczna</option>
                  </select>
                </div>
                <button type="submit" className="btn-primary bills-submit-btn">
                  Dodaj rachunek
                </button>
              </form>

              {billsNotice && (
                <div className="alert-box alert-ok" role="status">
                  {billsNotice}
                </div>
              )}
            </section>

            <section className="panel section-gap" aria-label="Podsumowanie analizy rachunków">
              <div className="section-head" style={{ marginBottom: 14 }}>
                <div>
                  <h2>Analiza Twoich kosztów ({operator.name})</h2>
                  <p>
                    Referencyjna stawka G11 dla {operator.name}:{' '}
                    <strong className="tabular">
                      {fmtPln(billsAnalysis.operatorReferenceRate)}/kWh
                    </strong>{' '}
                    (energia + dystrybucja zmienna).
                  </p>
                </div>
              </div>

              <div className="bills-kpi-grid">
                <div className="sub-tile">
                  <div className="sub-tile-lbl">Twoja realna stawka</div>
                  <div className="sub-tile-val tabular" style={{ fontSize: 20 }}>
                    {billsAnalysis.billCount > 0
                      ? `${fmtPln(billsAnalysis.effectiveRatePerKwh)} / kWh`
                      : '—'}
                  </div>
                </div>
                <div className="sub-tile">
                  <div className="sub-tile-lbl">Vs G11 operatora</div>
                  <div
                    className={`sub-tile-val tabular ${
                      billsAnalysis.billCount === 0
                        ? ''
                        : billsAnalysis.diffVsReferencePct <= 0
                          ? 'c-green'
                          : 'c-red'
                    }`}
                    style={{ fontSize: 20 }}
                  >
                    {billsAnalysis.billCount > 0
                      ? `${billsAnalysis.diffVsReferencePct > 0 ? '+' : ''}${billsAnalysis.diffVsReferencePct}%`
                      : '—'}
                  </div>
                </div>
                <div className="sub-tile">
                  <div className="sub-tile-lbl">Prognoza roczna (zł)</div>
                  <div className="sub-tile-val tabular" style={{ fontSize: 20 }}>
                    {billsAnalysis.billCount > 0
                      ? `${billsAnalysis.projectedAnnualPln.toLocaleString('pl-PL')} zł`
                      : '—'}
                  </div>
                </div>
                <div className="sub-tile">
                  <div className="sub-tile-lbl">Prognoza roczna (kWh)</div>
                  <div className="sub-tile-val tabular" style={{ fontSize: 20 }}>
                    {billsAnalysis.billCount > 0
                      ? `${billsAnalysis.projectedAnnualKwh.toLocaleString('pl-PL')} kWh`
                      : '—'}
                  </div>
                </div>
              </div>

              <ul className="insights-list">
                {billsAnalysis.insights.map((text, idx) => (
                  <li key={idx}>{text}</li>
                ))}
                {duplicateBillPeriods > 0 && (
                  <li>
                    Duplikaty okresów ({duplicateBillPeriods}): do analizy i prognozy
                    liczony jest ostatni wpis z każdego okresu, więc prognoza opiera
                    się na {uniquePeriodBills.length} unikalnych miesiącach.
                  </li>
                )}
                {hasBillPeriodGaps && (
                  <li>
                    Prognoza roczna jest szacunkowa: wpisane okresy nie są ciągłe
                    (brakuje miesięcy pomiędzy pierwszym a ostatnim), więc
                    przeliczenie na 12 miesięcy jest orientacyjne.
                  </li>
                )}
              </ul>
            </section>

            {sortedBills.length > 0 && (
              <section className="panel section-gap" aria-label="Historia zapisanych rachunków">
                <div className="section-head" style={{ marginBottom: 14 }}>
                  <div>
                    <h2>Historia rachunków ({sortedBills.length})</h2>
                    <p>Układ chronologiczny na podstawie danych zapisanych w tej przeglądarce.</p>
                  </div>
                  {billsAnalysis.trendPct !== null && (
                    <span className="trend-chip tabular" style={{ marginLeft: 0 }}>
                      Trend ostatniego okresu: {billsAnalysis.trendPct > 0 ? `+${billsAnalysis.trendPct}%` : `${billsAnalysis.trendPct}%`} kWh
                    </span>
                  )}
                </div>

                <div className="bills-chart-wrap" aria-label="Wykres kwot zapisanych rachunków">
                  {(() => {
                    const maxPln = Math.max(...sortedBills.map((b) => b.amountPln), 1);
                    return (
                      <div className="bills-bars">
                        {sortedBills.map((b) => {
                          const hPct = Math.max(10, Math.round((b.amountPln / maxPln) * 100));
                          return (
                            <div
                              key={b.id}
                              className="bills-bar-col"
                              title={`${b.period}: ${fmtPln(b.amountPln)} (${b.kwh} kWh)`}
                            >
                              <div className="bills-bar-val tabular">
                                {Math.round(b.amountPln)} zł
                              </div>
                              <div className="bills-bar-track">
                                <div
                                  className="bills-bar-fill"
                                  style={{ height: `${hPct}%` }}
                                />
                              </div>
                              <div className="bills-bar-lbl tabular">{b.period}</div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                <div className="bills-table-wrap">
                  <table className="bills-table">
                    <thead>
                      <tr>
                        <th>Okres</th>
                        <th>Zużycie</th>
                        <th>Kwota</th>
                        <th>Realna stawka</th>
                        <th>Taryfa</th>
                        <th style={{ textAlign: 'right' }}>Akcja</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedBills.map((b) => {
                        const rate = b.amountPln / b.kwh;
                        return (
                          <tr key={b.id}>
                            <td className="tabular">{b.period}</td>
                            <td className="tabular">{b.kwh.toLocaleString('pl-PL')} kWh</td>
                            <td className="tabular">{fmtPln(b.amountPln)}</td>
                            <td className="tabular">{fmtPln(rate)}/kWh</td>
                            <td>
                              {b.tariff === 'dynamic' ? 'Dynamiczna' : b.tariff}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn-danger-ghost"
                                onClick={() => handleDeleteBill(b.id)}
                              >
                                Usuń
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="panel section-gap" aria-label="Zarządzanie lokalną kopią danych">
              <div className="bills-toolbar">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleExportBills}
                  disabled={sortedBills.length === 0}
                >
                  Eksportuj kopię (JSON)
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => importInputRef.current?.click()}
                >
                  Wczytaj kopię (JSON)
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBills}
                  style={{ display: 'none' }}
                  aria-label="Wczytaj plik kopii rachunków JSON"
                />
                <button
                  type="button"
                  className="btn-danger-ghost"
                  onClick={handleClearBills}
                  disabled={sortedBills.length === 0}
                >
                  Usuń wszystkie rachunki
                </button>
              </div>
            </section>
          </>
        )}

        {/* WIDOK 6: Operatorzy i Mapa */}
        {activeTab === 'map' && (
          <>
            <header className="hero-header">
              <div>
                <div className="hero-eyebrow">Zasięg OSD w całej Polsce</div>
                <h1>Operatorzy energii i mapa regionów</h1>
                <p>
                  Kliknij swój region na mapie Polski lub wpisz kod pocztowy, aby automatycznie ustawić właściwe stawki dystrybucyjne.
                </p>
              </div>
            </header>

            <section id="operatorzy" className="panel section-gap">
              <div className="map-layout">
                <div>
                  <svg
                    className="poland-svg"
                    viewBox="0 0 360 330"
                    role="img"
                    aria-label="Mapa operatorów prądu w Polsce"
                  >
                    <path
                      className={`osd-region ${operatorId === 'energa' ? 'active' : ''}`}
                      d="M95,28 L175,18 L245,35 L252,95 L185,112 L132,96 L90,62 Z"
                      onClick={() =>
                        handleSelectOperator('energa', OPERATORS.energa.region)
                      }
                    />
                    <text
                      x="172"
                      y="68"
                      className={`osd-label ${operatorId === 'energa' ? 'active' : ''}`}
                    >
                      ENERGA
                    </text>

                    <path
                      className={`osd-region ${operatorId === 'enea' ? 'active' : ''}`}
                      d="M32,68 L90,62 L132,96 L142,175 L82,192 L24,152 Z"
                      onClick={() =>
                        handleSelectOperator('enea', OPERATORS.enea.region)
                      }
                    />
                    <text
                      x="84"
                      y="132"
                      className={`osd-label ${operatorId === 'enea' ? 'active' : ''}`}
                    >
                      ENEA
                    </text>

                    <path
                      className={`osd-region ${operatorId === 'pge' ? 'active' : ''}`}
                      d="M185,112 L252,95 L322,72 L338,175 L302,272 L242,265 L212,218 L142,175 L132,96 Z"
                      onClick={() =>
                        handleSelectOperator('pge', OPERATORS.pge.region)
                      }
                    />
                    <text
                      x="258"
                      y="186"
                      className={`osd-label ${operatorId === 'pge' ? 'active' : ''}`}
                    >
                      PGE
                    </text>

                    <path
                      className={`osd-region ${operatorId === 'tauron' ? 'active' : ''}`}
                      d="M24,152 L82,192 L142,175 L212,218 L242,265 L208,308 L125,296 L52,250 Z"
                      onClick={() =>
                        handleSelectOperator('tauron', OPERATORS.tauron.region)
                      }
                    />
                    <text
                      x="132"
                      y="252"
                      className={`osd-label ${operatorId === 'tauron' ? 'active' : ''}`}
                    >
                      TAURON
                    </text>

                    <circle
                      className={`osd-region ${operatorId === 'eon' ? 'active' : ''}`}
                      cx="222"
                      cy="144"
                      r="22"
                      onClick={() =>
                        handleSelectOperator('eon', OPERATORS.eon.region)
                      }
                    />
                    <text
                      x="222"
                      y="148"
                      className={`osd-label ${operatorId === 'eon' ? 'active' : ''}`}
                      style={{ fontSize: 11 }}
                    >
                      E.ON
                    </text>
                  </svg>
                </div>

                <div>
                  <div className="field">
                    <div className="step-label">
                      <span>Kod pocztowy (np. 30-001, 00-120, 80-210):</span>
                    </div>
                    <input
                      className="zip-input tabular"
                      type="text"
                      maxLength={6}
                      placeholder="np. 40-001"
                      value={zipInput}
                      onChange={(e) => handleZipChange(e.target.value)}
                    />
                    <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 6 }}>
                      Operator rozpozna się automatycznie po wpisaniu pełnego kodu
                      pocztowego (XX-XXX).
                    </div>
                    <div className="zip-status">
                      Aktywny operator: <strong>{operator.name}</strong>
                      <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
                        {regionNote}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 13.5, color: 'var(--muted)', fontWeight: 600 }}>
                    Dedykowane strony operatorów i kalkulatorów:
                  </div>
                  <div className="operator-pills">
                    <Link className="op-pill" href="/taryfa-dynamiczna-tauron">
                      Tauron
                    </Link>
                    <Link className="op-pill" href="/taryfa-dynamiczna-pge">
                      PGE
                    </Link>
                    <Link className="op-pill" href="/taryfa-dynamiczna-enea">
                      Enea
                    </Link>
                    <Link className="op-pill" href="/taryfa-dynamiczna-energa">
                      Energa
                    </Link>
                    <Link className="op-pill" href="/taryfa-dynamiczna-eon">
                      E.ON
                    </Link>
                    <Link className="op-pill" href="/kalkulator-magazynu-energii">
                      Magazyn energii
                    </Link>
                    <Link className="op-pill" href="/ladowanie-auta-elektrycznego">
                      Auto EV
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            {faqSection}
          </>
        )}
      </main>

      <nav className="mobile-tabbar" aria-label="Nawigacja mobilna">
        {NAV_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`mobile-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => switchTab(tab.id)}
          >
            {renderTabIcon(tab.id)}
            <span>{tab.shortLabel}</span>
          </button>
        ))}
      </nav>

      <footer>
        <strong>TaniPrąd.pl</strong> — niezależny kalkulator cen energii w Polsce. Źródło danych: Polskie Sieci Elektroenergetyczne (PSE). Strona nie zbiera danych osobowych ani numerów telefonów.
      </footer>
    </>
  );
}
