'use client';

import { useState } from 'react';
import type {
  ApplianceId,
  ApplianceUserState,
  HomeAuditPresetId,
  HomeAuditResult,
  HomeSurveyProfile,
  PlannerDeviceSavingResult,
} from '@/lib/appliances';
import {
  computeWindowDelayMinutes,
  type PolandClockSnapshot,
} from '@/lib/clock';
import type {
  BillTariffType,
  NightPriceWindow,
  OperatorId,
  OperatorInfo,
  PriceWindow,
} from '@/lib/energy';
import type { LivePseBundle } from '@/lib/pse';
import type { SeoPageConfig } from '@/lib/seo';
import { FaqSection } from '../FaqSection';
import { NextStepBar } from '../NextStepBar';
import type { HomeInventorySnapshot, WizardDraftState } from '../useHomeInventory';
import {
  delayHoursFromBedtime,
  fmtNightWindow,
  fmtPln,
  fmtPolishDateLong,
  fmtWindow,
} from '../formatters';
import type { ApplianceComputed, DeviceId, PlannerMode } from '../types';
import { ApplianceAuditPanel } from './planner/ApplianceAuditPanel';
import { StaticReferenceTable } from './planner/StaticReferenceTable';

interface PlannerViewProps {
  page: SeoPageConfig;
  bundle: LivePseBundle;
  clock: PolandClockSnapshot;
  operatorId: OperatorId;
  operator: OperatorInfo;
  plannerMode: PlannerMode;
  onChangePlannerMode: (mode: PlannerMode) => void;
  allAppliances: ApplianceComputed[];
  selectedDevices: DeviceId[];
  onToggleDevice: (id: DeviceId) => void;
  hasPlannerOverrides: boolean;
  onResetPlannerOverrides: () => void;
  plannerSavingsById: Record<string, PlannerDeviceSavingResult>;
  totalTodayCycleSavings: number;
  currentTariff: BillTariffType;
  onChangeCurrentTariff: (t: BillTariffType) => void;
  flatQuietHours: boolean;
  onToggleQuietHours: (checked: boolean) => void;
  isTodayG12wOffPeak: boolean;
  nightTomorrowMissing: boolean;
  worst3: PriceWindow | null;
  distAndMargin: number;
  totalHouseholdApplianceSavings: number;
  hasAnyPlannerWindow: boolean;
  audit: HomeAuditResult;
  presetId: HomeAuditPresetId;
  survey: HomeSurveyProfile;
  completedWizard: boolean;
  subview: 'audit' | 'schedule';
  onChangeSubview: (next: 'audit' | 'schedule') => void;
  editingWizard: boolean;
  onChangeEditingWizard: (editing: boolean) => void;
  wizardDraft: WizardDraftState | null;
  onSaveWizardDraft: (draft: WizardDraftState | null) => void;
  onOpenToday: () => void;
  migratedFromV1: boolean;
  operatorG11VariableBrutto: number;
  fixedMonthlyFeeBrutto: number;
  onApplyPreset: (id: Exclude<HomeAuditPresetId, 'custom'>) => void;
  onRestoreSnapshot: (
    snapshot: HomeInventorySnapshot,
    prevQuietHours: boolean,
  ) => void;
  onCompleteWizard: (
    survey: HomeSurveyProfile,
    items: ApplianceUserState[],
    targetBillPln: number | null,
  ) => void;
  onSkipToExample: () => void;
  onDismissMigrationNotice: () => void;
  onToggleAppliance: (id: ApplianceId) => void;
  onUpdateAppliance: (
    id: ApplianceId,
    patch: Partial<Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh'>>,
  ) => void;
  onReplaceItems: (items: ApplianceUserState[]) => void;
  targetBillInput: string;
  onChangeTargetBill: (val: string) => void;
  billsAverageMonthlyPln: number | null;
  onTransferToPvBess: () => void;
  onTransferToToday: () => void;
  onOpenBillsCsv: () => void;
}

export function PlannerView({
  page,
  bundle,
  clock,
  operatorId,
  operator,
  plannerMode,
  onChangePlannerMode,
  allAppliances,
  selectedDevices,
  onToggleDevice,
  hasPlannerOverrides,
  onResetPlannerOverrides,
  plannerSavingsById,
  totalTodayCycleSavings,
  currentTariff,
  onChangeCurrentTariff,
  flatQuietHours,
  onToggleQuietHours,
  isTodayG12wOffPeak,
  nightTomorrowMissing,
  worst3,
  distAndMargin,
  totalHouseholdApplianceSavings,
  hasAnyPlannerWindow,
  audit,
  presetId,
  survey,
  completedWizard,
  subview,
  onChangeSubview,
  editingWizard,
  onChangeEditingWizard,
  wizardDraft,
  onSaveWizardDraft,
  onOpenToday,
  migratedFromV1,
  operatorG11VariableBrutto,
  fixedMonthlyFeeBrutto,
  onApplyPreset,
  onRestoreSnapshot,
  onCompleteWizard,
  onSkipToExample,
  onDismissMigrationNotice,
  onToggleAppliance,
  onUpdateAppliance,
  onReplaceItems,
  targetBillInput,
  onChangeTargetBill,
  billsAverageMonthlyPln,
  onTransferToPvBess,
  onTransferToToday,
  onOpenBillsCsv,
}: PlannerViewProps) {
  const [showOtherDevices, setShowOtherDevices] = useState(false);
  const [sessionTouchedDevices, setSessionTouchedDevices] = useState<Set<DeviceId>>(
    () => new Set<DeviceId>(),
  );

  function handleToggleDevice(id: DeviceId) {
    setSessionTouchedDevices((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    onToggleDevice(id);
  }

  const isWizardActive = subview === 'audit' && (!completedWizard || editingWizard);

  const heading =
    page.defaultTab === 'planner'
      ? page.h1
      : subview === 'audit'
        ? 'Ile prądu zużywają Twoje sprzęty'
        : 'Kiedy włączyć urządzenia domowe';
  const subtitle =
    page.defaultTab === 'planner'
      ? page.subtitle
      : subview === 'audit'
        ? 'Sprawdź, które sprzęty kosztują najwięcej i czy zmiana taryfy się opłaca.'
        : plannerMode === 'day'
          ? 'Najtańsze okna w ciągu dnia (07:00–22:00) od bieżącej godziny.'
          : plannerMode === 'g12w'
            ? 'Stałe tańsze strefy w taryfach G12 i G12w (niezależne od cen PSE).'
            : clock.hour < 7
              ? 'Reszta dzisiejszej nocy od bieżącej godziny do 07:00.'
              : 'Noc (dziś 22:00 – jutro 07:00) — ustaw opóźniony start przed snem.';

  const pinnedAppliances = allAppliances.filter(
    (item) =>
      selectedDevices.includes(item.id) || sessionTouchedDevices.has(item.id),
  );
  const otherAppliances = allAppliances.filter(
    (item) =>
      !selectedDevices.includes(item.id) && !sessionTouchedDevices.has(item.id),
  );
  const visibleAppliances = showOtherDevices ? allAppliances : pinnedAppliances;

  return (
    <>
      <header className="hero-header hero-header--compact">
        <div className="hero-eyebrow">
          ZUŻYCIE PRĄDU W DOMU · {fmtPolishDateLong(bundle.today.date)}
          {bundle.today.stale ? ' · DANE Z POPRZEDNIEGO DNIA' : ''}
        </div>
        <h1>{heading}</h1>
        {!isWizardActive && <p className="hero-subtitle">{subtitle}</p>}
        <div className="planner-tariff-bar">
          <label htmlFor="planner-tariff-select">Twoja obecna taryfa</label>
          <select
            id="planner-tariff-select"
            value={currentTariff}
            onChange={(e) =>
              onChangeCurrentTariff(e.target.value as BillTariffType)
            }
          >
            <option value="G11">G11 (stała cena całą dobę)</option>
            <option value="G12">G12 (taniej w nocy i 13–15)</option>
            <option value="G12w">G12w (taniej w nocy, 13–15 i weekendy)</option>
            <option value="dynamic">Dynamiczna (ceny co godzinę)</option>
          </select>
        </div>
      </header>

      <section id="urzadzenia" className="section-rule-tight">
        <div className="planner-toolbar">
          <div
            className="tab-underline-group"
            role="group"
            aria-label="Podwidok zakładki Urządzenia"
          >
            <button
              type="button"
              className={`tab-underline-btn ${subview === 'audit' ? 'active' : ''}`}
              aria-pressed={subview === 'audit'}
              onClick={() => onChangeSubview('audit')}
            >
              1. Zużycie w domu
            </button>
            <button
              type="button"
              className={`tab-underline-btn ${subview === 'schedule' ? 'active' : ''}`}
              aria-pressed={subview === 'schedule'}
              onClick={() => onChangeSubview('schedule')}
            >
              2. Kiedy włączać
            </button>
          </div>
        </div>

        {subview === 'audit' ? (
          <ApplianceAuditPanel
            operatorId={operatorId}
            audit={audit}
            presetId={presetId}
            survey={survey}
            completedWizard={completedWizard}
            editingWizard={editingWizard}
            onChangeEditingWizard={onChangeEditingWizard}
            wizardDraft={wizardDraft}
            onSaveWizardDraft={onSaveWizardDraft}
            migratedFromV1={migratedFromV1}
            operatorG11VariableBrutto={operatorG11VariableBrutto}
            fixedMonthlyFeeBrutto={fixedMonthlyFeeBrutto}
            onApplyPreset={onApplyPreset}
            onRestoreSnapshot={onRestoreSnapshot}
            onCompleteWizard={onCompleteWizard}
            onSkipToExample={onSkipToExample}
            onDismissMigrationNotice={onDismissMigrationNotice}
            onToggleAppliance={onToggleAppliance}
            onUpdateAppliance={onUpdateAppliance}
            onReplaceItems={onReplaceItems}
            flatQuietHours={flatQuietHours}
            targetBillInput={targetBillInput}
            onChangeTargetBill={onChangeTargetBill}
            billsAverageMonthlyPln={billsAverageMonthlyPln}
            onTransferToPvBess={onTransferToPvBess}
            onTransferToToday={onTransferToToday}
            onOpenBillsCsv={onOpenBillsCsv}
            onSwitchToSchedule={() => onChangeSubview('schedule')}
          />
        ) : (
          <>
            <div className="planner-toolbar">
              <div className="seg-group" role="group" aria-label="Tryb planera">
                <button
                  type="button"
                  className={`seg-btn ${plannerMode === 'day' ? 'active' : ''}`}
                  onClick={() => onChangePlannerMode('day')}
                >
                  W dzień (07–22)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${plannerMode === 'night' ? 'active' : ''}`}
                  onClick={() => onChangePlannerMode('night')}
                >
                  Noc (22–07)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${plannerMode === 'g12w' ? 'active' : ''}`}
                  onClick={() => onChangePlannerMode('g12w')}
                >
                  Strefy G12 / G12w
                </button>
              </div>

              <label className="quiet-toggle">
                <input
                  type="checkbox"
                  checked={flatQuietHours}
                  onChange={(e) => onToggleQuietHours(e.target.checked)}
                />
                Mieszkam w bloku (cisza nocna 22:00–06:00)
              </label>
            </div>

            {plannerMode !== 'g12w' && (
              <div className="accent-note info planner-g11-banner">
                <span>
                  Wskazane godziny i kwoty dotyczą wyłącznie taryfy dynamicznej
                  (różnica między najtańszym oknem a najdroższym szczytem dnia).
                  W zwykłej taryfie G11 oszczędność z przesunięcia godziny
                  wynosi 0 zł.
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onChangePlannerMode('g12w')}
                >
                  Sprawdź strefy G12 / G12w
                </button>
              </div>
            )}

            {hasPlannerOverrides && (
              <div className="planner-override-bar" role="status">
                <span>
                  Lista dotyczy tylko dzisiejszego planu — nie zmienia sprzętów w
                  audycie domu.
                </span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onResetPlannerOverrides}
                >
                  Przywróć listę z audytu
                </button>
              </div>
            )}

            {plannerMode === 'g12w' && (
              <div className="accent-note info" style={{ marginBottom: '1.25rem' }}>
                {isTodayG12wOffPeak
                  ? `Dziś (${bundle.today.date}) jest weekend lub święto ustawowe — w taryfie G12w cała doba jest w tańszej strefie.`
                  : `Dzień roboczy (${bundle.today.date}): tańsze stałe okna to 13:00–15:00 w dzień oraz 22:00–06:00 w nocy (w G12 i G12w).`}
              </div>
            )}

            {plannerMode === 'night' && nightTomorrowMissing && (
              <div className="accent-note warn" style={{ marginBottom: '1.25rem' }}>
                Ceny na jutro pojawią się po 14:30 — planer nocny obejmuje na razie
                tylko dziś 22:00–24:00.
              </div>
            )}

            {allAppliances.length === 0 ? (
              <div className="accent-note warn">
                Brak danych PSE na dziś — planer pokaże okna po publikacji cen.
              </div>
            ) : !showOtherDevices && pinnedAppliances.length === 0 ? (
              <div className="accent-note planner-empty-note">
                <span>Nie masz zaznaczonych urządzeń w planerze.</span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setShowOtherDevices(true)}
                >
                  Pokaż wszystkie urządzenia ({allAppliances.length})
                </button>
              </div>
            ) : (
              <div className="planner-table" role="list" aria-label="Lista urządzeń domowych">
                {visibleAppliances.map((item) => {
                  const checked = selectedDevices.includes(item.id);

                  let windowText = '—';
                  let windowDot = 'neutral';
                  let windowHint = '';
                  let quietBlockWarnRow = false;
                  let savingLabel = '—';
                  let savingMeta = '';

                  if (plannerMode === 'g12w') {
                    const quietWarn =
                      flatQuietHours && item.loudAtNight && !isTodayG12wOffPeak;
                    windowDot = 'cheap';
                    windowText = isTodayG12wOffPeak
                      ? 'Cała doba (G12w)'
                      : quietWarn || item.dayOnly
                        ? '13:00–15:00'
                        : '13:00–15:00 / 22:00–06:00';
                    windowHint = quietWarn
                      ? 'Cisza nocna w bloku — używaj okna dziennego lub weekendów.'
                      : `Stała tańsza strefa w ${operator.name}.`;
                    savingLabel = 'Tańsza strefa';
                    savingMeta = `${item.kwh} kWh / cykl`;
                  } else if (!item.win) {
                    const fallbackTomorrowWin =
                      plannerMode === 'day' ? item.tomorrowWin : null;
                    if (fallbackTomorrowWin) {
                      const tomRate = fallbackTomorrowWin.avgBrutto + distAndMargin;
                      const tomCost = item.kwh * tomRate;
                      windowText = `Jutro ${fmtWindow(fallbackTomorrowWin)}`;
                      windowHint = 'Dzisiejsze okna już minęły.';
                      savingMeta = `Cykl jutro: ${fmtPln(tomCost)} (${fmtPln(tomRate)}/kWh)`;
                    } else {
                      windowText =
                        plannerMode === 'night' && nightTomorrowMissing
                          ? 'Po 14:30'
                          : 'Brak okna dziś';
                      windowHint =
                        plannerMode === 'day'
                          ? 'Brak wolnego okna w dzień — sprawdź jutro po 14:30.'
                          : nightTomorrowMissing
                            ? 'PSE publikuje stawki na jutro między 13:30 a 14:30.'
                            : 'Brak ciągłego okna w dostępnych danych.';
                    }
                  } else {
                    const quietBlockWarn =
                      plannerMode === 'night' && flatQuietHours && item.loudAtNight;
                    quietBlockWarnRow = quietBlockWarn;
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
                      plannerMode === 'night' && !item.dayOnly
                        ? (item.win as NightPriceWindow)
                        : null;
                    const delayInfo = nightWin
                      ? clock.hour >= 7 && clock.hour < 22
                        ? {
                            hint: `Przed snem (22:00) ustaw +${delayHoursFromBedtime(nightWin.start, 22)} h`,
                          }
                        : computeWindowDelayMinutes(
                            clock,
                            nightWin,
                            nightWin.startDayOffset,
                          )
                      : computeWindowDelayMinutes(clock, item.win, 0);

                    windowDot = quietBlockWarn ? 'mid' : 'cheap';
                    windowText = quietBlockWarn
                      ? 'Lepiej w dzień (cisza nocna)'
                      : nightWin
                        ? fmtNightWindow(nightWin)
                        : fmtWindow(item.win);
                    windowHint = quietBlockWarn
                      ? 'Głośne urządzenie w bloku — przełącz na tryb dzienny.'
                      : delayInfo.hint;
                    if (quietBlockWarn) {
                      savingLabel = 'Pominięto (cisza nocna)';
                      savingMeta = 'nie wliczane do sumy nocnej';
                    } else {
                      const rowSaving = plannerSavingsById[item.id];
                      if (rowSaving && worst3) {
                        savingLabel =
                          rowSaving.todayCycleSavingPln > 0
                            ? `−${fmtPln(rowSaving.todayCycleSavingPln)} / cykl`
                            : '0,00 zł / cykl';
                        savingMeta = `cykl ${fmtPln(costBest)} · ok. ${rowSaving.annualStableSavingPln.toLocaleString('pl-PL')} zł/rok`;
                      } else if (annualSaved !== null) {
                        savingLabel = `ok. +${annualSaved.toLocaleString('pl-PL')} zł/rok`;
                        savingMeta = `cykl ${fmtPln(costBest)}`;
                      } else {
                        savingMeta = `cykl ${fmtPln(costBest)}`;
                      }
                    }
                  }

                  return (
                    <div
                      key={item.id}
                      role="listitem"
                      className={`planner-row ${checked ? '' : 'is-unchecked'}`}
                    >
                      <label className="planner-device-cell">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleDevice(item.id)}
                        />
                        <span className="planner-device-icon">{item.icon}</span>
                        <span className="planner-device-name">{item.name}</span>
                      </label>

                      <div className="planner-window-cell">
                        <span className="planner-window-val">
                          <span className={`status-sq ${windowDot}`} aria-hidden="true" />
                          {windowText}
                        </span>
                        {windowHint && (
                          <span className="planner-window-hint">{windowHint}</span>
                        )}
                        {quietBlockWarnRow && (
                          <button
                            type="button"
                            className="text-link-btn planner-inline-switch"
                            onClick={() => onChangePlannerMode('day')}
                          >
                            Przełącz na dzień →
                          </button>
                        )}
                      </div>

                      <div className="planner-saving-cell tabular">
                        <span className="planner-saving-val">{savingLabel}</span>
                        {savingMeta && (
                          <span className="planner-saving-meta">{savingMeta}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {otherAppliances.length > 0 &&
              (pinnedAppliances.length > 0 || showOtherDevices) && (
                <div className="planner-more-row">
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => {
                      if (showOtherDevices) {
                        setShowOtherDevices(false);
                        setSessionTouchedDevices(new Set());
                      } else {
                        setShowOtherDevices(true);
                      }
                    }}
                  >
                    {showOtherDevices
                      ? 'Pokaż tylko moje urządzenia'
                      : `+ Pokaż pozostałe urządzenia (${otherAppliances.length})`}
                  </button>
                </div>
              )}

            <p className="planner-footnote tabular">
              {selectedDevices.length === 0 ? (
                'Zaznacz co najmniej jedno urządzenie powyżej, aby policzyć łączny szacunek.'
              ) : hasAnyPlannerWindow && plannerMode !== 'g12w' ? (
                <>
                  Dziś za wybrane cykle różnica względem szczytu to ok.{' '}
                  <strong>−{fmtPln(totalTodayCycleSavings)}</strong>, a przy
                  uśrednionym spreadzie PSE rocznie ok.{' '}
                  <strong>
                    {totalHouseholdApplianceSavings.toLocaleString('pl-PL')} zł/rok
                  </strong>{' '}
                  ({operator.name}) — pod warunkiem regularnego pilnowania
                  godzin w taryfie dynamicznej (w G11 = 0 zł).
                </>
              ) : plannerMode === 'g12w' ? (
                'W taryfie G12/G12w oszczędzasz zawsze, gdy przenosisz zużycie na stałe okna 13:00–15:00, 22:00–06:00 oraz weekendy.'
              ) : (
                'Brak okna dziś dla wybranego trybu — sprawdź jutro po publikacji cen PSE.'
              )}
            </p>

            <NextStepBar
              title="Chcesz sprawdzić koszt wszystkich sprzętów lub taryfę?"
              description="Wróć do podsumowania zużycia w domu albo zobacz dzisiejsze ceny godzina po godzinie."
              primaryLabel="Zobacz ceny na dziś"
              onPrimary={onOpenToday}
              secondaryLabel="Wróć do zużycia w domu"
              onSecondary={() => onChangeSubview('audit')}
            />
          </>
        )}
      </section>

      <StaticReferenceTable operator={operator} />

      <FaqSection />
    </>
  );
}
