'use client';

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import pse12mProfile from '@/data/pse-12m-profile.json';
import {
  calculateHomeAudit,
  computePlannerSavingsSummary,
  mapAuditToPvBessParams,
  mapAuditToTodayBillParams,
} from '@/lib/appliances';
import {
  computeHeroCountdown,
  resolveActiveQuarterIndex,
} from '@/lib/clock';
import {
  OPERATORS,
  calculateEvSession,
  calculateSeasonalSavings,
  estimateBillCheck,
  estimateMonthlyFixedFeeBrutto,
  evaluateBessArbitrageToday,
  findBestNightWindow,
  findBestWindow,
  findBestWindowInRange,
  getPriceStatusTier,
  getSolarWindowStats,
  isG12wOffPeakDay,
  type BillProfile,
  type BillTariffType,
  type HabitLevel,
  type PriceWindow,
} from '@/lib/energy';
import type { MeterCsvProfile } from '@/lib/meterCsv';
import type { LivePseBundle } from '@/lib/pse';
import {
  TAB_TO_PATH,
  resolveTabFromLocation,
  type DashboardTab,
  type SeoPageConfig,
} from '@/lib/seo';
import {
  AcIcon,
  BatteryIcon,
  BoilerIcon,
  CarIcon,
  ChartIcon,
  DishIcon,
  DryerIcon,
  HeatPumpIcon,
  HomeIcon,
  MapIcon,
  ReceiptIcon,
  SolarIcon,
  UndoIcon,
  WasherIcon,
} from './Icons';
import { PsePriceChart } from './dashboard/PsePriceChart';
import { TopBar } from './dashboard/TopBar';
import { fmtPln, fmtWindow } from './dashboard/formatters';
import {
  MOBILE_TABS,
  type ApplianceComputed,
  type DeviceId,
  type PlannerMode,
  type PriceMode,
} from './dashboard/types';
import { useDashboardPrefs } from './dashboard/useDashboardPrefs';
import { useHomeInventory } from './dashboard/useHomeInventory';
import { useLivePolandClock } from './dashboard/useLivePolandClock';
import { useLivePseBundle } from './dashboard/useLivePseBundle';
import { useLocalBills } from './dashboard/useLocalBills';
import { BillsView } from './dashboard/views/BillsView';
import { EvView } from './dashboard/views/EvView';
import { MapView } from './dashboard/views/MapView';
import { PlannerView } from './dashboard/views/PlannerView';
import { PvBessView } from './dashboard/views/PvBessView';
import { TodayView } from './dashboard/views/TodayView';

interface Props {
  page: SeoPageConfig;
  bundle: LivePseBundle;
}

type TransferUndo =
  | {
      target: 'bess_pv';
      label: string;
      prevHouseKwh: number;
      prevPvKwp: number;
      prevBessKwh: number;
      prevBessCostPln?: number;
      prevEvKmPerYear: number;
      prevPreset: 'flat' | 'house' | 'bess' | 'ev' | 'custom';
      returnTab?: DashboardTab;
    }
  | {
      target: 'today';
      label: string;
      prevMonthlyBillPln: number;
      prevBillProfile: BillProfile;
      returnTab?: DashboardTab;
    }
  | null;

const PV_PRESET_LABELS = {
  flat: 'Mieszkanie',
  house: 'Dom z PV 6 kWp',
  bess: 'Duży dom + PV 8 kWp',
  ev: 'Dom + PV + Auto EV',
} as const;

function renderMobileTabIcon(id: DashboardTab) {
  switch (id) {
    case 'today':
      return <ChartIcon size={18} />;
    case 'planner':
      return <HomeIcon size={18} />;
    case 'bess_pv':
    case 'ev':
      return <SolarIcon size={18} />;
    case 'bills':
      return <ReceiptIcon size={18} />;
    case 'map':
      return <MapIcon size={18} />;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function EnergyDashboard({ page, bundle: initialBundle }: Props) {
  const clock = useLivePolandClock(initialBundle.today.date, initialBundle.currentHour);
  const {
    bundle,
    tomorrowJustPublished,
    dismissTomorrowNotice,
  } = useLivePseBundle(initialBundle, clock);

  const [activeTab, setActiveTab] = useState<DashboardTab>(page.defaultTab);
  const [plannerSubview, setPlannerSubview] = useState<'audit' | 'schedule'>('audit');
  const [editingWizard, setEditingWizard] = useState(false);
  const [activeDay, setActiveDay] = useState<'today' | 'tomorrow'>('today');
  const [chartResolution, setChartResolution] = useState<'1h' | '15m'>('1h');
  const [showFullQuarters, setShowFullQuarters] = useState(false);
  const [priceMode, setPriceMode] = useState<PriceMode>('full');
  const [plannerMode, setPlannerMode] = useState<PlannerMode>('day');
  const [todaySelectionMode, setTodaySelectionMode] = useState<'auto' | 'manual'>('auto');
  const [todayManualHour, setTodayManualHour] = useState<number>(initialBundle.currentHour);
  const [todayManualQuarterIdx, setTodayManualQuarterIdx] = useState<number>(
    Math.max(
      0,
      resolveActiveQuarterIndex(
        initialBundle.today.quarters ?? [],
        clock,
      ),
    ),
  );
  const [tomorrowManualHour, setTomorrowManualHour] = useState<number>(0);
  const [tomorrowManualQuarterIdx, setTomorrowManualQuarterIdx] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [shareFallbackText, setShareFallbackText] = useState<string | null>(null);

  const prevTodayDateRef = useRef(bundle.today.date);
  useEffect(() => {
    if (prevTodayDateRef.current !== bundle.today.date) {
      prevTodayDateRef.current = bundle.today.date;
      if (activeDay === 'tomorrow') {
        setActiveDay('today');
        setTodaySelectionMode('auto');
      }
    }
  }, [bundle.today.date, activeDay]);

  const effectiveSelectionMode: 'auto' | 'manual' =
    activeDay === 'today' ? todaySelectionMode : 'manual';
  const effectiveSelectedHour =
    activeDay === 'today'
      ? todaySelectionMode === 'auto'
        ? clock.hour
        : todayManualHour
      : tomorrowManualHour;
  const effectiveSelectedQuarterIdx =
    activeDay === 'today'
      ? todaySelectionMode === 'auto'
        ? Math.max(0, resolveActiveQuarterIndex(bundle.today.quarters ?? [], clock))
        : todayManualQuarterIdx
      : tomorrowManualQuarterIdx;

  // Szybki test rachunku (Today)
  const [monthlyBillPln, setMonthlyBillPln] = useState(350);
  const [billProfile, setBillProfile] = useState<BillProfile>('standard');
  const [currentTariff, setCurrentTariff] = useState<BillTariffType>('G11');
  const [habitLevel, setHabitLevel] = useState<HabitLevel>('moderate');
  const [billsSubmode, setBillsSubmode] = useState<'manual' | 'csv'>('manual');
  const [plannerOverrides, setPlannerOverrides] = useState<
    Partial<Record<DeviceId, boolean>>
  >({});

  // Audyt urządzeń (kalibracja do rachunku)
  const [targetBillInput, setTargetBillInput] = useState('');
  const [targetBillSynced, setTargetBillSynced] = useState(false);
  const [transferUndo, setTransferUndo] = useState<TransferUndo>(null);

  // Kalkulator PV + Magazyn (BESS)
  const [preset, setPreset] = useState<'flat' | 'house' | 'bess' | 'ev' | 'custom'>('house');
  const [houseKwh, setHouseKwh] = useState(4500);
  const [pvKwp, setPvKwp] = useState(6);
  const [bessKwh, setBessKwh] = useState(10);
  const [bessCostPln, setBessCostPln] = useState(18000);
  const [evKmPerYear, setEvKmPerYear] = useState(0);

  // Planer EV
  const [evChargerKw, setEvChargerKw] = useState(7.4);
  const [evNeedKwh, setEvNeedKwh] = useState(25);

  const prefs = useDashboardPrefs(page.defaultOperator, page.slug);
  const homeInventory = useHomeInventory();
  const billsState = useLocalBills(prefs.operatorId, bundle.today.date);

  const operator = OPERATORS[prefs.operatorId];
  const distAndMargin = operator.distFeeBrutto + 0.06;
  const g11VariableBrutto = operator.g11EnergyBrutto + operator.distFeeBrutto;

  // Synchronizacja URL i historii przeglądarki (Wstecz / Dalej bez wyrzucania ze strony)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialTab = resolveTabFromLocation(
      window.location.pathname,
      window.location.search,
      page.defaultTab,
    );
    setActiveTab(initialTab);
    window.history.replaceState(
      {
        ...(window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {}),
        tanipradTab: initialTab,
        tanipradSubview: 'audit',
      },
      '',
      window.location.href,
    );

    const handlePopState = (e: PopStateEvent) => {
      const state = e.state as {
        tanipradTab?: DashboardTab;
        tanipradSubview?: 'audit' | 'schedule';
      } | null;
      const nextTab =
        state?.tanipradTab ??
        resolveTabFromLocation(
          window.location.pathname,
          window.location.search,
          page.defaultTab,
        );
      setActiveTab(nextTab);
      if (state?.tanipradSubview === 'audit' || state?.tanipradSubview === 'schedule') {
        setPlannerSubview(state.tanipradSubview);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [page.defaultTab]);

  function switchTab(
    tab: DashboardTab,
    options?: { scroll?: boolean; plannerSubview?: 'audit' | 'schedule' },
  ) {
    const nextSub = options?.plannerSubview ?? plannerSubview;
    setActiveTab(tab);
    if (options?.plannerSubview) setPlannerSubview(options.plannerSubview);
    if (typeof window !== 'undefined') {
      const keepOperatorSlug =
        tab === 'today' &&
        page.slug.startsWith('taryfa-dynamiczna-') &&
        tab === page.defaultTab;
      const nextPath = keepOperatorSlug ? `/${page.slug}` : TAB_TO_PATH[tab];
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== nextPath) {
        window.history.pushState(
          {
            ...(window.history.state && typeof window.history.state === 'object'
              ? window.history.state
              : {}),
            tanipradTab: tab,
            tanipradSubview: nextSub,
          },
          '',
          nextPath,
        );
      }
      if (options?.scroll !== false && window.scrollY > 120) {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    }
  }

  function handleChangePlannerSubview(nextSub: 'audit' | 'schedule') {
    setPlannerSubview(nextSub);
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        {
          ...(window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : {}),
          tanipradTab: 'planner',
          tanipradSubview: nextSub,
        },
        '',
        window.location.href,
      );
    }
  }

  const handleFooterTabLink =
    (tab: DashboardTab) => (e: MouseEvent<HTMLAnchorElement>) => {
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
        e.preventDefault();
        switchTab(tab);
      }
    };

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
  const currentItem =
    bundle.today.hourly.find((h) => h.hour === clock.hour) ?? null;
  const currentPrice = currentItem ? displayPrice(currentItem) : null;
  const todayAvg = todaySummary
    ? priceMode === 'full'
      ? todaySummary.avg_brutto_kwh + distAndMargin
      : priceMode === 'rce_brutto'
        ? todaySummary.avg_brutto_kwh
        : todaySummary.avg_netto_kwh
    : null;
  const statusTier = getPriceStatusTier(currentPrice, todayAvg);

  const dayObj = activeDay === 'today' ? bundle.today : bundle.tomorrow;
  const solarStats = useMemo(
    () => getSolarWindowStats(bundle.today.hourly),
    [bundle.today.hourly],
  );

  // Audyt urządzeń (Koncepcja B)
  const parsedTargetBill = Number(targetBillInput.replace(',', '.'));
  const targetMonthlyBillPln =
    targetBillInput.trim() !== '' &&
    Number.isFinite(parsedTargetBill) &&
    parsedTargetBill > 0
      ? parsedTargetBill
      : null;

  const homeAudit = useMemo(() => {
    const phases: 1 | 3 = homeInventory.survey.housing === 'house' ? 3 : 1;
    const rawPass = calculateHomeAudit({
      items: homeInventory.items,
      operatorG11VariableBrutto: g11VariableBrutto,
      fixedMonthlyFeeBrutto: estimateMonthlyFixedFeeBrutto(
        prefs.operatorId,
        2500,
        phases,
      ),
      distAndMarginBrutto: distAndMargin,
      currentTariff,
      targetMonthlyBillPln,
      hourlyPrices: bundle.today.hourly,
      flatQuietHours: prefs.flatQuietHours,
      housing: homeInventory.survey.housing,
      rollingCheapBrutto: bundle.rollingCheapBrutto,
      rollingPeakBrutto: bundle.rollingPeakBrutto,
    });
    const exactFixed = estimateMonthlyFixedFeeBrutto(
      prefs.operatorId,
      rawPass.totalAnnualKwh,
      phases,
    );
    return calculateHomeAudit({
      items: homeInventory.items,
      operatorG11VariableBrutto: g11VariableBrutto,
      fixedMonthlyFeeBrutto: exactFixed,
      distAndMarginBrutto: distAndMargin,
      currentTariff,
      targetMonthlyBillPln,
      hourlyPrices: bundle.today.hourly,
      flatQuietHours: prefs.flatQuietHours,
      housing: homeInventory.survey.housing,
      rollingCheapBrutto: bundle.rollingCheapBrutto,
      rollingPeakBrutto: bundle.rollingPeakBrutto,
    });
  }, [
    homeInventory.items,
    homeInventory.survey.housing,
    g11VariableBrutto,
    prefs.operatorId,
    distAndMargin,
    currentTariff,
    targetMonthlyBillPln,
    bundle.today.hourly,
    bundle.rollingCheapBrutto,
    bundle.rollingPeakBrutto,
    prefs.flatQuietHours,
  ]);

  useEffect(() => {
    if (!targetBillSynced && homeInventory.hydrated) {
      if (homeInventory.savedTargetBillPln !== null && targetBillInput === '') {
        setTargetBillInput(String(homeInventory.savedTargetBillPln));
      }
      setTargetBillSynced(true);
    }
  }, [
    homeInventory.hydrated,
    homeInventory.savedTargetBillPln,
    targetBillSynced,
    targetBillInput,
  ]);

  function handleChangeTargetBill(val: string) {
    setTargetBillInput(val);
    const parsed = Number(val.replace(',', '.'));
    if (val.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      homeInventory.saveTargetBill(Math.round(parsed));
    } else if (val.trim() === '') {
      homeInventory.saveTargetBill(null);
    }
  }

  const billsAverageMonthlyPln =
    billsState.billsAnalysis.billCount > 0 &&
    billsState.billsAnalysis.projectedAnnualPln > 0
      ? billsState.billsAnalysis.projectedAnnualPln / 12
      : null;

  function handleTransferToPvBess() {
    const mapped = mapAuditToPvBessParams(homeAudit);
    setTransferUndo({
      target: 'bess_pv',
      label: `Przeniesiono z audytu: ${mapped.houseKwh.toLocaleString('pl-PL')} kWh/rok${mapped.evKmPerYear > 0 ? ` + ${mapped.evKmPerYear.toLocaleString('pl-PL')} km EV` : ''}.`,
      prevHouseKwh: houseKwh,
      prevPvKwp: pvKwp,
      prevBessKwh: bessKwh,
      prevEvKmPerYear: evKmPerYear,
      prevPreset: preset,
      returnTab: 'planner',
    });
    setPreset('custom');
    setHouseKwh(mapped.houseKwh);
    setEvKmPerYear(mapped.evKmPerYear);
    switchTab('bess_pv');
  }

  function handleTransferMeterToPvBess(profile: MeterCsvProfile) {
    const nextHouseKwh = Math.min(
      20000,
      Math.max(500, profile.annualizedImportKwh),
    );
    const nextPvKwp = profile.hasPvExport
      ? Math.min(15, Math.max(3, Math.round(profile.annualizedExportKwh / 665)))
      : pvKwp;
    setTransferUndo({
      target: 'bess_pv',
      label: `Przeniesiono z licznika CSV: ok. ${nextHouseKwh.toLocaleString('pl-PL')} kWh/rok${profile.hasPvExport ? ` + PV ok. ${nextPvKwp} kWp` : ''}.`,
      prevHouseKwh: houseKwh,
      prevPvKwp: pvKwp,
      prevBessKwh: bessKwh,
      prevEvKmPerYear: evKmPerYear,
      prevPreset: preset,
      returnTab: 'bills',
    });
    setPreset('custom');
    setHouseKwh(nextHouseKwh);
    if (profile.hasPvExport) {
      setPvKwp(nextPvKwp);
    }
    switchTab('bess_pv');
  }

  function handleOpenCompareFromToday() {
    const estKwh = Math.max(500, billCheck.estimatedKwh);
    const nextPv =
      billProfile === 'pv' ? Math.min(10, Math.max(3, Math.round(estKwh / 850))) : 0;
    const nextBess =
      billProfile === 'flat' || billProfile === 'standard' ? 0 : 10;
    const nextEvKm = billProfile === 'heat_ev' ? 12000 : 0;
    setTransferUndo({
      target: 'bess_pv',
      label: `Przeniesiono z Ceny dziś: rachunek ${monthlyBillPln.toLocaleString('pl-PL')} zł/mies. (ok. ${estKwh.toLocaleString('pl-PL')} kWh/rok).`,
      prevHouseKwh: houseKwh,
      prevPvKwp: pvKwp,
      prevBessKwh: bessKwh,
      prevEvKmPerYear: evKmPerYear,
      prevPreset: preset,
      returnTab: 'today',
    });
    setPreset('custom');
    setHouseKwh(estKwh);
    setPvKwp(nextPv);
    setBessKwh(nextBess);
    setEvKmPerYear(nextEvKm);
    switchTab('bess_pv');
  }

  function handleTransferToToday() {
    const mapped = mapAuditToTodayBillParams(homeAudit);
    setTransferUndo({
      target: 'today',
      label: `Przeniesiono z audytu: ${mapped.monthlyBillPln.toLocaleString('pl-PL')} zł/mies.`,
      prevMonthlyBillPln: monthlyBillPln,
      prevBillProfile: billProfile,
      returnTab: 'planner',
    });
    setMonthlyBillPln(mapped.monthlyBillPln);
    setBillProfile(mapped.billProfile);
    switchTab('today');
  }

  function handleUndoTransfer() {
    if (!transferUndo) return;
    if (transferUndo.target === 'bess_pv') {
      setHouseKwh(transferUndo.prevHouseKwh);
      setPvKwp(transferUndo.prevPvKwp);
      setBessKwh(transferUndo.prevBessKwh);
      if (transferUndo.prevBessCostPln !== undefined) {
        setBessCostPln(transferUndo.prevBessCostPln);
      }
      setEvKmPerYear(transferUndo.prevEvKmPerYear);
      setPreset(transferUndo.prevPreset);
    } else {
      setMonthlyBillPln(transferUndo.prevMonthlyBillPln);
      setBillProfile(transferUndo.prevBillProfile);
    }
    setTransferUndo(null);
  }

  const billCheck = useMemo(
    () =>
      estimateBillCheck({
        monthlyBillPln,
        profile: billProfile,
        operatorId: prefs.operatorId,
        rollingAvgBrutto: bundle.rollingAvgBrutto,
        rollingCheapBrutto: bundle.rollingCheapBrutto,
        rollingPeakBrutto: bundle.rollingPeakBrutto,
        monthlyProfile: pse12mProfile.months,
        currentTariff,
        habitLevel,
      }),
    [
      monthlyBillPln,
      billProfile,
      prefs.operatorId,
      bundle.rollingAvgBrutto,
      bundle.rollingCheapBrutto,
      bundle.rollingPeakBrutto,
      currentTariff,
      habitLevel,
    ],
  );

  const dayBest2h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 2, 7, 22, {
        minStartHour: clock.hour,
      }),
    [bundle.today.hourly, clock.hour],
  );
  const dayBest3h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 3, 7, 22, {
        minStartHour: clock.hour,
      }),
    [bundle.today.hourly, clock.hour],
  );
  const dayBest4h = useMemo(
    () =>
      findBestWindowInRange(bundle.today.hourly, 4, 7, 22, {
        minStartHour: clock.hour,
      }),
    [bundle.today.hourly, clock.hour],
  );

  const tomorrowDayBest2h = useMemo(
    () =>
      bundle.tomorrow.available
        ? findBestWindowInRange(bundle.tomorrow.hourly, 2, 7, 22)
        : null,
    [bundle.tomorrow.available, bundle.tomorrow.hourly],
  );
  const tomorrowDayBest3h = useMemo(
    () =>
      bundle.tomorrow.available
        ? findBestWindowInRange(bundle.tomorrow.hourly, 3, 7, 22)
        : null,
    [bundle.tomorrow.available, bundle.tomorrow.hourly],
  );
  const tomorrowDayBest4h = useMemo(
    () =>
      bundle.tomorrow.available
        ? findBestWindowInRange(bundle.tomorrow.hourly, 4, 7, 22)
        : null,
    [bundle.tomorrow.available, bundle.tomorrow.hourly],
  );

  const nightBest2h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        2,
        clock.hour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, clock.hour],
  );
  const nightBest3h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        3,
        clock.hour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, clock.hour],
  );
  const nightBest4h = useMemo(
    () =>
      findBestNightWindow(
        bundle.today.hourly,
        bundle.tomorrow.hourly,
        4,
        clock.hour,
      ),
    [bundle.today.hourly, bundle.tomorrow.hourly, clock.hour],
  );
  const nightTomorrowMissing =
    clock.hour >= 7 && !bundle.tomorrow.hourly.some((h) => h.hour < 7);

  const worst3 = todaySummary?.worst_3h_window ?? null;
  const worst3Price = displayWindowPrice(worst3);
  const dayBest3Price = displayWindowPrice(dayBest3h);

  const activeDaySummary =
    activeDay === 'today' ? bundle.today.summary : bundle.tomorrow.summary;
  const activeDayAvg = activeDaySummary
    ? priceMode === 'full'
      ? activeDaySummary.avg_brutto_kwh + distAndMargin
      : priceMode === 'rce_brutto'
        ? activeDaySummary.avg_brutto_kwh
        : activeDaySummary.avg_netto_kwh
    : null;
  const activeDayBest3h = activeDay === 'today' ? dayBest3h : tomorrowDayBest3h;
  const activeDayWorst3h = activeDaySummary?.worst_3h_window ?? null;
  const activeDayBest3Price = displayWindowPrice(activeDayBest3h);
  const activeDayWorst3Price = displayWindowPrice(activeDayWorst3h);
  const activeDayPeakPremiumPct =
    activeDayBest3Price > 0 && activeDayWorst3Price > activeDayBest3Price
      ? Math.round(
          ((activeDayWorst3Price - activeDayBest3Price) / activeDayBest3Price) *
            100,
        )
      : 0;

  const heroCountdown = useMemo(
    () =>
      computeHeroCountdown({
        clock,
        statusTier,
        currentPrice,
        dayBest3h,
        tomorrowDayBest3h,
        worst3,
        tomorrowAvailable: bundle.tomorrow.available,
      }),
    [
      clock,
      statusTier,
      currentPrice,
      dayBest3h,
      tomorrowDayBest3h,
      worst3,
      bundle.tomorrow.available,
    ],
  );

  const evSessionBase = useMemo(
    () =>
      calculateEvSession({
        chargerKw: evChargerKw,
        needKwh: evNeedKwh,
        window: null,
        operatorId: prefs.operatorId,
      }),
    [evChargerKw, evNeedKwh, prefs.operatorId],
  );
  const evWindow = useMemo(
    () =>
      findBestWindow(
        dayObj.hourly,
        evSessionBase.hoursNeeded,
        activeDay === 'today' ? { minStartHour: clock.hour } : undefined,
      ),
    [dayObj.hourly, evSessionBase.hoursNeeded, activeDay, clock.hour],
  );
  const evSession = useMemo(
    () =>
      calculateEvSession({
        chargerKw: evChargerKw,
        needKwh: evNeedKwh,
        window: evWindow,
        operatorId: prefs.operatorId,
      }),
    [evChargerKw, evNeedKwh, evWindow, prefs.operatorId],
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
      operatorId: prefs.operatorId,
    });
  }, [
    todaySummary,
    bundle.rollingCheapBrutto,
    bundle.rollingPeakBrutto,
    bessKwh,
    bessCostPln,
    prefs.operatorId,
  ]);

  const savings = useMemo(
    () =>
      calculateSeasonalSavings(
        {
          operatorId: prefs.operatorId,
          houseKwh,
          pvKwp,
          bessKwh,
          bessCostPln,
          evKmPerYear,
          habitLevel,
        },
        pse12mProfile.months,
      ),
    [
      prefs.operatorId,
      houseKwh,
      pvKwp,
      bessKwh,
      bessCostPln,
      evKmPerYear,
      habitLevel,
    ],
  );

  function applyPreset(next: 'flat' | 'house' | 'bess' | 'ev') {
    setTransferUndo({
      target: 'bess_pv',
      label: `Wczytano profil „${PV_PRESET_LABELS[next]}”.`,
      prevHouseKwh: houseKwh,
      prevPvKwp: pvKwp,
      prevBessKwh: bessKwh,
      prevBessCostPln: bessCostPln,
      prevEvKmPerYear: evKmPerYear,
      prevPreset: preset,
    });
    setPreset(next);
    if (next === 'flat') {
      setHouseKwh(1800);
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
    if (!dayBest3h && !tomorrowDayBest3h && !worst3) return;
    const parts: string[] = [];
    if (dayBest3h) {
      parts.push(
        `dziś w dzień najtaniej ${fmtWindow(dayBest3h)} (${fmtPln(dayBest3h.avgBrutto + distAndMargin)}/kWh z przesyłem)`,
      );
    } else if (tomorrowDayBest3h) {
      parts.push(
        `jutro w dzień najtaniej ${fmtWindow(tomorrowDayBest3h)} (${fmtPln(tomorrowDayBest3h.avgBrutto + distAndMargin)}/kWh z przesyłem)`,
      );
    }
    if (worst3) {
      parts.push(
        `najdroższy szczyt dziś ${fmtWindow(worst3)} (${fmtPln(worst3.avgBrutto + distAndMargin)}/kWh)`,
      );
    }
    const text = `Ceny prądu (${bundle.today.date}, ${operator.name}): ${parts.join(', ')}. Sprawdź na TaniPrąd.pl`;
    try {
      await navigator.clipboard.writeText(text);
      setShareFallbackText(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setShareFallbackText(text);
    }
  }

  const active2h = plannerMode === 'day' ? dayBest2h : nightBest2h;
  const active3h = plannerMode === 'day' ? dayBest3h : nightBest3h;
  const active4h = plannerMode === 'day' ? dayBest4h : nightBest4h;
  const isTodayG12wOffPeak = isG12wOffPeakDay(bundle.today.date);

  const getAuditCycle = (
    plannerId: ApplianceComputed['id'],
    fallbackKwh: number,
    fallbackCycles: number,
  ) => {
    const item = homeAudit.items.find((i) => i.spec.plannerDeviceId === plannerId);
    if (!item || !item.state.enabled || item.annualKwh <= 0) {
      return { kwh: fallbackKwh, cyclesPerYear: fallbackCycles };
    }
    const cycles =
      item.spec.model === 'cycles_week'
        ? Math.max(1, Math.round(item.state.usage * 52))
        : fallbackCycles;
    const perCycle = Number(Math.max(0.2, item.annualKwh / cycles).toFixed(1));
    return { kwh: perCycle, cyclesPerYear: cycles };
  };

  const activeBessKwh = bessKwh > 0 ? bessKwh : 10;
  const allAppliances: ApplianceComputed[] = todaySummary
    ? [
        { id: 'washer', icon: <WasherIcon size={18} />, name: 'Pralka', ...getAuditCycle('washer', 1.0, 208), win: active2h, tomorrowWin: tomorrowDayBest2h, loudAtNight: true },
        { id: 'dishwasher', icon: <DishIcon size={18} />, name: 'Zmywarka', ...getAuditCycle('dishwasher', 1.1, 260), win: active2h, tomorrowWin: tomorrowDayBest2h, loudAtNight: false },
        { id: 'dryer', icon: <DryerIcon size={18} />, name: 'Suszarka bębnowa', ...getAuditCycle('dryer', 1.8, 156), win: active2h, tomorrowWin: tomorrowDayBest2h, loudAtNight: true },
        { id: 'boiler', icon: <BoilerIcon size={18} />, name: 'Bojler (ciepła woda)', ...getAuditCycle('boiler', 4.5, 330), win: active3h, tomorrowWin: tomorrowDayBest3h, loudAtNight: false },
        { id: 'ac', icon: <AcIcon size={18} />, name: 'Klimatyzacja (lato)', ...getAuditCycle('ac', 2.6, 90), win: dayBest3h, tomorrowWin: tomorrowDayBest3h, loudAtNight: false, dayOnly: true },
        { id: 'heat_pump', icon: <HeatPumpIcon size={18} />, name: 'Pompa ciepła z buforem', ...getAuditCycle('heat_pump', 12, 180), win: active3h, tomorrowWin: tomorrowDayBest3h, loudAtNight: false },
        { id: 'bess', icon: <BatteryIcon size={18} />, name: `Magazyn energii (${activeBessKwh} kWh)`, kwh: activeBessKwh, cyclesPerYear: 300, win: active3h, tomorrowWin: tomorrowDayBest3h, loudAtNight: false },
        { id: 'ev', icon: <CarIcon size={18} />, name: 'Auto elektryczne', ...getAuditCycle('ev', 25, 52), win: active4h, tomorrowWin: tomorrowDayBest4h, loudAtNight: false },
      ]
    : [];

  // Planer godzin zasila się domyślnie z audytu domu, ale odklikanie działa
  // wyłącznie lokalnie jako plan dnia (zero cichego usuwania sprzętów z audytu).
  const auditDrivenPlannerIds = useMemo(() => {
    const ids = new Set<string>(prefs.selectedDevices.filter((d) => d === 'bess'));
    for (const item of homeAudit.enabledItems) {
      if (item.spec.plannerDeviceId) ids.add(item.spec.plannerDeviceId);
    }
    return [...ids] as DeviceId[];
  }, [homeAudit.enabledItems, prefs.selectedDevices]);

  const effectivePlannerIds = useMemo(() => {
    const set = new Set<DeviceId>(auditDrivenPlannerIds);
    for (const [id, enabled] of Object.entries(plannerOverrides) as Array<
      [DeviceId, boolean | undefined]
    >) {
      if (enabled === true) set.add(id);
      else if (enabled === false) set.delete(id);
    }
    return [...set];
  }, [auditDrivenPlannerIds, plannerOverrides]);

  const hasPlannerOverrides = Object.keys(plannerOverrides).length > 0;

  const selectedAppliances = allAppliances.filter((item) =>
    effectivePlannerIds.includes(item.id),
  );
  const rollingSpreadBrutto = Math.max(
    0,
    bundle.rollingPeakBrutto - bundle.rollingCheapBrutto,
  );
  const plannerSavings = computePlannerSavingsSummary({
    items: selectedAppliances.map((item) => ({
      id: item.id,
      kwh: item.kwh,
      cyclesPerYear: item.cyclesPerYear,
      loudAtNight: Boolean(item.loudAtNight),
      hasWindow: item.win !== null,
      todayWindowAvgBrutto: item.win ? item.win.avgBrutto : null,
    })),
    todayWorst3AvgBrutto: worst3 ? worst3.avgBrutto : null,
    rollingSpreadBrutto,
    plannerMode,
    flatQuietHours: prefs.flatQuietHours,
  });
  const totalHouseholdApplianceSavings = plannerSavings.totalAnnualStableSavingPln;
  const totalTodayCycleSavings = plannerSavings.totalTodayCycleSavingPln;
  const hasAnyPlannerWindow = plannerSavings.hasEligibleWindow;

  // Naprawa z decyzji Principal Data Visualization Specialist:
  // Na wykresie 24h klamra Najtaniej pokazuje faktyczne najtańsze 3h CAŁEJ DOBY 00–24
  // (symetrycznie do Szczyt 3h doby, ZERO fallbacku z jutra na wykres dzisiejszy).
  const chartCheapWindow =
    activeDay === 'today'
      ? bundle.today.summary?.best_3h_window ?? null
      : bundle.tomorrow.summary?.best_3h_window ?? null;
  const chartPeakWindow =
    activeDay === 'today'
      ? worst3
      : bundle.tomorrow.summary?.worst_3h_window ?? null;

  const priceChartSection = (
    <PsePriceChart
      bundle={bundle}
      clock={clock}
      activeDay={activeDay}
      onChangeDay={(nextDay) => {
        setActiveDay(nextDay);
      }}
      priceMode={priceMode}
      onChangePriceMode={setPriceMode}
      priceModeLabel={priceModeLabel}
      chartResolution={chartResolution}
      onChangeResolution={(res) => {
        setChartResolution(res);
        if (res === '1h') setShowFullQuarters(false);
      }}
      showFullQuarters={showFullQuarters}
      onToggleFullQuarters={() => setShowFullQuarters((v) => !v)}
      selectedHour={effectiveSelectedHour}
      onSelectHour={(h) => {
        if (activeDay === 'today') {
          setTodaySelectionMode('manual');
          setTodayManualHour(h);
        } else {
          setTomorrowManualHour(h);
        }
      }}
      selectedQuarterIdx={effectiveSelectedQuarterIdx}
      onSelectQuarterIdx={(idx) => {
        const q = dayObj.quarters?.[idx];
        if (activeDay === 'today') {
          setTodaySelectionMode('manual');
          setTodayManualQuarterIdx(idx);
          if (q) setTodayManualHour(q.hour);
        } else {
          setTomorrowManualQuarterIdx(idx);
          if (q) setTomorrowManualHour(q.hour);
        }
      }}
      selectionMode={effectiveSelectionMode}
      onResetToNow={() => setTodaySelectionMode('auto')}
      displayPrice={displayPrice}
      cheapWindow={chartCheapWindow}
      peakWindow={chartPeakWindow}
    />
  );

  const mobileSubtabSwitch = (
    <div
      className="seg-group mobile-subtab-switch"
      role="group"
      aria-label="Przełącz między PV i EV"
    >
      <button
        type="button"
        className={`seg-btn ${activeTab === 'bess_pv' ? 'active' : ''}`}
        onClick={() => switchTab('bess_pv')}
      >
        PV i Magazyn
      </button>
      <button
        type="button"
        className={`seg-btn ${activeTab === 'ev' ? 'active' : ''}`}
        onClick={() => switchTab('ev')}
      >
        Ładowanie EV
      </button>
    </div>
  );

  const renderUndoBanner = (target: 'bess_pv' | 'today') => {
    if (!transferUndo || transferUndo.target !== target) return undefined;
    const returnLabel =
      transferUndo.returnTab === 'today'
        ? '← Wróć do Ceny dziś'
        : transferUndo.returnTab === 'planner'
          ? '← Wróć do Urządzeń'
          : null;
    return (
      <div className="undo-banner" role="status">
        <span>{transferUndo.label}</span>
        <div className="undo-banner-actions">
          {returnLabel && transferUndo.returnTab && (
            <button
              type="button"
              className="text-link-btn"
              onClick={() => switchTab(transferUndo.returnTab!)}
            >
              {returnLabel}
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={handleUndoTransfer}>
            <UndoIcon size={14} />
            Cofnij
          </button>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => setTransferUndo(null)}
          >
            Zamknij
          </button>
        </div>
      </div>
    );
  };

  function handleTogglePlannerDevice(id: DeviceId) {
    const currentlySelected = effectivePlannerIds.includes(id);
    setPlannerOverrides((prev) => ({ ...prev, [id]: !currentlySelected }));
  }

  function handleResetPlannerOverrides() {
    setPlannerOverrides({});
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Przejdź do treści głównej
      </a>

      <TopBar
        activeTab={activeTab}
        onSwitchTab={switchTab}
        operatorId={prefs.operatorId}
        operatorSavedByUser={prefs.operatorSavedByUser}
        pageSlug={page.slug}
        zipInput={prefs.zipInput}
        zipTone={prefs.zipTone}
        regionNote={prefs.regionNote}
        onSelectOperator={prefs.handleSelectOperator}
        onZipChange={prefs.handleZipChange}
        fontTier={prefs.fontTier}
        fontButtonLabel={prefs.fontButtonLabel}
        fontButtonAria={prefs.fontButtonAria}
        onCycleFontSize={prefs.cycleFontSize}
      />

      <main id="main-content" tabIndex={-1} className="page-wrap">
        {homeInventory.wizardDraft?.isDirty &&
          (activeTab !== 'planner' || plannerSubview === 'schedule') && (
            <div className="undo-banner draft-resume-banner" role="status">
              <span>
                Masz niedokończoną ankietę sprzętów (Krok 0
                {homeInventory.wizardDraft.step} / 04).
              </span>
              <div className="undo-banner-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    if (homeInventory.wizardDraft?.editingExisting) {
                      setEditingWizard(true);
                    }
                    switchTab('planner', { plannerSubview: 'audit' });
                  }}
                >
                  Wróć do ankiety
                </button>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => {
                    homeInventory.clearWizardDraft();
                    setEditingWizard(false);
                  }}
                >
                  Odrzuć szkic
                </button>
              </div>
            </div>
          )}

        {activeTab === 'today' && (
          <TodayView
            page={page}
            bundle={bundle}
            clock={clock}
            countdown={heroCountdown}
            tomorrowJustPublished={tomorrowJustPublished}
            onDismissTomorrowNotice={dismissTomorrowNotice}
            operator={operator}
            statusTier={statusTier}
            currentPrice={currentPrice}
            activeDay={activeDay}
            activeDayAvg={activeDayAvg}
            activeDayBest3h={activeDayBest3h}
            activeDayWorst3h={activeDayWorst3h}
            activeDayBest3Price={activeDayBest3Price}
            activeDayWorst3Price={activeDayWorst3Price}
            activeDayPeakPremiumPct={activeDayPeakPremiumPct}
            priceMode={priceMode}
            priceModeLabel={priceModeLabel}
            onResetPriceMode={() => setPriceMode('full')}
            dayBest3h={dayBest3h}
            tomorrowDayBest3h={tomorrowDayBest3h}
            dayBest3Price={dayBest3Price}
            worst3={worst3}
            worst3Price={worst3Price}
            displayWindowPrice={displayWindowPrice}
            copied={copied}
            onShare={shareTodayPrices}
            shareFallbackText={shareFallbackText}
            onDismissShareFallback={() => setShareFallbackText(null)}
            chartNode={priceChartSection}
            monthlyBillPln={monthlyBillPln}
            onChangeMonthlyBill={setMonthlyBillPln}
            billProfile={billProfile}
            onChangeBillProfile={setBillProfile}
            currentTariff={currentTariff}
            onChangeCurrentTariff={setCurrentTariff}
            habitLevel={habitLevel}
            onChangeHabitLevel={setHabitLevel}
            billCheck={billCheck}
            totalSampleDays={pse12mProfile.totalSampleDays}
            onOpenCompare={handleOpenCompareFromToday}
            onOpenPlanner={() => switchTab('planner', { plannerSubview: 'audit' })}
            onOpenBills={() => switchTab('bills')}
            onOpenBillsCsv={() => {
              setBillsSubmode('csv');
              switchTab('bills');
            }}
            undoBanner={renderUndoBanner('today')}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerView
            page={page}
            bundle={bundle}
            clock={clock}
            operatorId={prefs.operatorId}
            operator={operator}
            plannerMode={plannerMode}
            onChangePlannerMode={setPlannerMode}
            allAppliances={allAppliances}
            selectedDevices={effectivePlannerIds}
            onToggleDevice={handleTogglePlannerDevice}
            hasPlannerOverrides={hasPlannerOverrides}
            onResetPlannerOverrides={handleResetPlannerOverrides}
            plannerSavingsById={plannerSavings.byId}
            totalTodayCycleSavings={totalTodayCycleSavings}
            currentTariff={currentTariff}
            onChangeCurrentTariff={setCurrentTariff}
            flatQuietHours={prefs.flatQuietHours}
            onToggleQuietHours={prefs.toggleQuietHours}
            isTodayG12wOffPeak={isTodayG12wOffPeak}
            nightTomorrowMissing={nightTomorrowMissing}
            worst3={worst3}
            distAndMargin={distAndMargin}
            totalHouseholdApplianceSavings={totalHouseholdApplianceSavings}
            hasAnyPlannerWindow={hasAnyPlannerWindow}
            audit={homeAudit}
            presetId={homeInventory.presetId}
            survey={homeInventory.survey}
            completedWizard={homeInventory.completedWizard}
            subview={plannerSubview}
            onChangeSubview={handleChangePlannerSubview}
            editingWizard={editingWizard}
            onChangeEditingWizard={setEditingWizard}
            wizardDraft={homeInventory.wizardDraft}
            onSaveWizardDraft={homeInventory.saveWizardDraft}
            onOpenToday={() => switchTab('today')}
            migratedFromV1={homeInventory.migratedFromV1}
            operatorG11VariableBrutto={g11VariableBrutto}
            fixedMonthlyFeeBrutto={homeAudit.fixedMonthlyPln}
            onApplyPreset={(next) => {
              homeInventory.applyPreset(next);
              prefs.toggleQuietHours(!next.startsWith('house'));
            }}
            onRestoreSnapshot={(snapshot, prevQuietHours) => {
              homeInventory.restoreSnapshot(snapshot);
              prefs.toggleQuietHours(prevQuietHours);
            }}
            onCompleteWizard={(nextSurvey, nextItems, nextTargetBill) => {
              homeInventory.completeWizard(nextSurvey, nextItems, nextTargetBill);
              prefs.toggleQuietHours(nextSurvey.housing !== 'house');
              setTargetBillInput(
                nextTargetBill !== null ? String(Math.round(nextTargetBill)) : '',
              );
            }}
            onSkipToExample={() => {
              homeInventory.skipToExample('flat_family');
              prefs.toggleQuietHours(true);
            }}
            onDismissMigrationNotice={homeInventory.dismissMigrationNotice}
            onToggleAppliance={homeInventory.toggleAppliance}
            onUpdateAppliance={homeInventory.updateAppliance}
            onReplaceItems={homeInventory.replaceItems}
            targetBillInput={targetBillInput}
            onChangeTargetBill={handleChangeTargetBill}
            billsAverageMonthlyPln={billsAverageMonthlyPln}
            onTransferToPvBess={handleTransferToPvBess}
            onTransferToToday={handleTransferToToday}
            onOpenBillsCsv={() => {
              setBillsSubmode('csv');
              switchTab('bills');
            }}
          />
        )}

        {activeTab === 'bess_pv' && (
          <PvBessView
            page={page}
            mobileSubtabSwitch={mobileSubtabSwitch}
            operatorId={prefs.operatorId}
            operator={operator}
            onSelectOperator={prefs.handleSelectOperator}
            solarStats={solarStats}
            bessTodayCheck={bessTodayCheck}
            preset={preset}
            onApplyPreset={applyPreset}
            undoBanner={renderUndoBanner('bess_pv')}
            houseKwh={houseKwh}
            onChangeHouseKwh={(v) => {
              setPreset('custom');
              setHouseKwh(v);
            }}
            pvKwp={pvKwp}
            onChangePvKwp={(v) => {
              setPreset('custom');
              setPvKwp(v);
            }}
            bessKwh={bessKwh}
            onChangeBessKwh={(v) => {
              setPreset('custom');
              setBessKwh(v);
            }}
            bessCostPln={bessCostPln}
            onChangeBessCostPln={(v) => {
              setPreset('custom');
              setBessCostPln(v);
            }}
            evKmPerYear={evKmPerYear}
            onChangeEvKmPerYear={(v) => {
              setPreset('custom');
              setEvKmPerYear(v);
            }}
            habitLevel={habitLevel}
            onChangeHabitLevel={setHabitLevel}
            savings={savings}
            totalSampleDays={pse12mProfile.totalSampleDays}
            onOpenEv={() => switchTab('ev')}
            onOpenBills={() => switchTab('bills')}
          />
        )}

        {activeTab === 'ev' && (
          <EvView
            page={page}
            clock={clock}
            mobileSubtabSwitch={mobileSubtabSwitch}
            activeDay={activeDay}
            todayDate={bundle.today.date}
            tomorrowDate={bundle.tomorrow.date}
            tomorrowAvailable={bundle.tomorrow.available}
            onChangeDay={setActiveDay}
            dayDate={dayObj.date}
            operator={operator}
            evChargerKw={evChargerKw}
            onChangeChargerKw={setEvChargerKw}
            evNeedKwh={evNeedKwh}
            onChangeNeedKwh={setEvNeedKwh}
            evWindow={evWindow}
            evSession={evSession}
            chartNode={priceChartSection}
            onOpenPvBess={() => switchTab('bess_pv')}
            onOpenToday={() => switchTab('today')}
          />
        )}

        {activeTab === 'bills' && (
          <BillsView
            page={page}
            operator={operator}
            sortedBills={billsState.sortedBills}
            duplicateBillPeriods={billsState.duplicateBillPeriods}
            hasBillPeriodGaps={billsState.hasBillPeriodGaps}
            billsAnalysis={billsState.billsAnalysis}
            billsChartPoints={billsState.billsChartPoints}
            billsRefVal={billsState.billsRefVal}
            maxBillChartVal={billsState.maxBillChartVal}
            billPeriod={billsState.billPeriod}
            onChangeBillPeriod={billsState.setBillPeriod}
            billKwhInput={billsState.billKwhInput}
            onChangeBillKwh={billsState.setBillKwhInput}
            billAmountInput={billsState.billAmountInput}
            onChangeBillAmount={billsState.setBillAmountInput}
            billTariff={billsState.billTariff}
            onChangeBillTariff={billsState.setBillTariff}
            billMonthsCount={billsState.billMonthsCount}
            onChangeBillMonths={billsState.setBillMonthsCount}
            billEntryKind={billsState.billEntryKind}
            onChangeBillEntryKind={billsState.setBillEntryKind}
            billsChartMode={billsState.billsChartMode}
            onChangeBillsChartMode={billsState.setBillsChartMode}
            billsNotice={billsState.billsNotice}
            billsUndo={billsState.billsUndo}
            pendingImport={billsState.pendingImport}
            importInputRef={billsState.importInputRef}
            onAddBill={billsState.handleAddBill}
            onAddDirectBill={billsState.addDirectBill}
            onDeleteBill={billsState.handleDeleteBill}
            onLoadSampleBills={billsState.handleLoadSampleBills}
            onClearBills={billsState.handleClearBills}
            onUndoBills={billsState.handleUndoBills}
            onDismissBillsUndo={billsState.dismissBillsUndo}
            onExportBills={billsState.handleExportBills}
            onImportBills={billsState.handleImportBills}
            onConfirmImport={billsState.handleConfirmImport}
            onCancelImport={billsState.handleCancelImport}
            billsSubmode={billsSubmode}
            onChangeBillsSubmode={setBillsSubmode}
            onOpenPlanner={() => switchTab('planner', { plannerSubview: 'audit' })}
            onOpenToday={() => switchTab('today')}
            onTransferMeterToPvBess={handleTransferMeterToPvBess}
          />
        )}

        {activeTab === 'map' && (
          <MapView
            operatorId={prefs.operatorId}
            operator={operator}
            zipInput={prefs.zipInput}
            zipTone={prefs.zipTone}
            regionNote={prefs.regionNote}
            onSelectOperator={prefs.handleSelectOperator}
            onZipChange={prefs.handleZipChange}
            onNavigateTab={(tab) => switchTab(tab)}
          />
        )}
      </main>

      <nav className="mobile-tabbar" aria-label="Nawigacja mobilna">
        {MOBILE_TABS.map((tab) => {
          const isCurrent = tab.match.includes(activeTab);
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-tab-btn ${isCurrent ? 'active' : ''}`}
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => switchTab(tab.id)}
            >
              {renderMobileTabIcon(tab.id)}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <p className="privacy-foot-note">
        Prywatność: nie używamy cookies śledzących, nie zbieramy danych osobowych
        ani numerów telefonów. Twój operator, ustawienia i rachunki pozostają
        wyłącznie lokalnie w przeglądarce (localStorage).
      </p>

      <footer className="site-footer">
        <nav className="footer-links" aria-label="Kalkulatory i operatorzy">
          <Link
            className="footer-link"
            href="/kalkulator-zuzycia-pradu"
            onClick={handleFooterTabLink('planner')}
          >
            Kalkulator zużycia prądu
          </Link>
          <Link
            className="footer-link"
            href="/kalkulator-magazynu-energii"
            onClick={handleFooterTabLink('bess_pv')}
          >
            Magazyn energii
          </Link>
          <Link
            className="footer-link"
            href="/ladowanie-auta-elektrycznego"
            onClick={handleFooterTabLink('ev')}
          >
            Ładowanie EV
          </Link>
          <Link
            className="footer-link"
            href="/moje-rachunki"
            onClick={handleFooterTabLink('bills')}
          >
            Moje rachunki
          </Link>
          <Link className="footer-link" href="/taryfa-dynamiczna-tauron">
            Tauron
          </Link>
          <Link className="footer-link" href="/taryfa-dynamiczna-pge">
            PGE
          </Link>
          <Link className="footer-link" href="/taryfa-dynamiczna-enea">
            Enea
          </Link>
          <Link className="footer-link" href="/taryfa-dynamiczna-energa">
            Energa
          </Link>
          <Link className="footer-link" href="/taryfa-dynamiczna-eon">
            E.ON
          </Link>
          <Link className="footer-link" href="/porownanie-taryf-dynamicznych">
            Porównanie taryf dynamicznych
          </Link>
          <Link className="footer-link" href="/metodologia">
            Metodologia
          </Link>
          <Link className="footer-link" href="/polityka-prywatnosci">
            Polityka prywatności
          </Link>
          <Link className="footer-link" href="/regulamin">
            Regulamin
          </Link>
        </nav>
        <strong>TaniPrąd.pl</strong> — niezależny kalkulator cen energii w
        Polsce. Źródło danych: Polskie Sieci Elektroenergetyczne (PSE). Strona
        nie zbiera danych osobowych ani numerów telefonów.
      </footer>
    </>
  );
}
