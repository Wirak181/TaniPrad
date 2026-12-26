'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APPLIANCE_CATALOG,
  HOME_AUDIT_PRESETS,
  computeApplianceAnnualKwh,
  fitInventoryToTargetBill,
  searchAppliances,
  type ApplianceId,
  type ApplianceUserState,
  type HomeAuditPresetId,
  type HomeAuditResult,
  type HomeSurveyProfile,
} from '@/lib/appliances';
import {
  estimateMonthlyFixedFeeBrutto,
  type OperatorId,
} from '@/lib/energy';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  CloseIcon,
  SearchIcon,
  UndoIcon,
} from '../../../Icons';
import type { HomeInventorySnapshot, WizardDraftState } from '../../useHomeInventory';
import { NextStepBar } from '../../NextStepBar';
import { ApplianceRow } from './ApplianceRow';
import { AuditWizard } from './AuditWizard';
import { BillStructureBar } from './BillStructureBar';
import { LoadProfile24hChart } from './LoadProfile24hChart';

interface ApplianceAuditPanelProps {
  operatorId: OperatorId;
  audit: HomeAuditResult;
  presetId: HomeAuditPresetId;
  survey: HomeSurveyProfile;
  completedWizard: boolean;
  editingWizard: boolean;
  onChangeEditingWizard: (editing: boolean) => void;
  wizardDraft: WizardDraftState | null;
  onSaveWizardDraft: (draft: WizardDraftState | null) => void;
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
  flatQuietHours: boolean;
  targetBillInput: string;
  onChangeTargetBill: (val: string) => void;
  billsAverageMonthlyPln: number | null;
  onTransferToPvBess: () => void;
  onTransferToToday: () => void;
  onOpenBillsCsv: () => void;
  onSwitchToSchedule: () => void;
}

function sortStableByPotential(
  a: HomeAuditResult['items'][number],
  b: HomeAuditResult['items'][number],
) {
  return (
    computeApplianceAnnualKwh(b.spec, b.state) -
      computeApplianceAnnualKwh(a.spec, a.state) ||
    a.spec.name.localeCompare(b.spec.name, 'pl')
  );
}

export function ApplianceAuditPanel({
  operatorId,
  audit,
  presetId,
  survey,
  completedWizard,
  editingWizard,
  onChangeEditingWizard,
  wizardDraft,
  onSaveWizardDraft,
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
  flatQuietHours,
  targetBillInput,
  onChangeTargetBill,
  billsAverageMonthlyPln,
  onTransferToPvBess,
  onTransferToToday,
  onOpenBillsCsv,
  onSwitchToSchedule,
}: ApplianceAuditPanelProps) {
  const [expandedIds, setExpandedIds] = useState<Set<ApplianceId>>(
    () => new Set<ApplianceId>(),
  );
  const [sessionTouchedIds, setSessionTouchedIds] = useState<Set<ApplianceId>>(
    () => new Set<ApplianceId>(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllActive, setShowAllActive] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showFullCatalog, setShowFullCatalog] = useState(false);
  const [chartOpen, setChartOpen] = useState(
    () => !(audit.tariffVerdict.isG11 && audit.flexibilityPct < 20),
  );
  const [calPeriodMonths, setCalPeriodMonths] = useState<1 | 2>(1);
  const [calBillText, setCalBillText] = useState(targetBillInput);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [inventoryUndo, setInventoryUndo] = useState<{
    label: string;
    snapshot: HomeInventorySnapshot;
    prevQuietHours: boolean;
  } | null>(null);
  const presetsWrapRef = useRef<HTMLDivElement | null>(null);
  const presetsBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!presetsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!presetsWrapRef.current?.contains(e.target as Node)) {
        setPresetsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPresetsOpen(false);
        presetsBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [presetsOpen]);

  useEffect(() => {
    if (calPeriodMonths === 1) {
      setCalBillText(targetBillInput);
    } else if (targetBillInput.trim() === '') {
      setCalBillText('');
    }
  }, [targetBillInput, calPeriodMonths]);

  const minCalBill = 25 * calPeriodMonths;
  const maxCalBill = 5000 * calPeriodMonths;
  const parsedTargetBillInput = Number(calBillText.replace(',', '.'));
  const targetBillError =
    calBillText.trim() !== '' &&
    (!Number.isFinite(parsedTargetBillInput) ||
      parsedTargetBillInput < minCalBill ||
      parsedTargetBillInput > maxCalBill)
      ? `Wpisz kwotę od ${minCalBill.toLocaleString('pl-PL')} do ${maxCalBill.toLocaleString('pl-PL')} zł.`
      : null;

  const showWizard = !completedWizard || editingWizard;

  const [pinnedOrderIds, setPinnedOrderIds] = useState<ApplianceId[]>(() =>
    [...audit.items].sort(sortStableByPotential).map((i) => i.spec.id),
  );
  const prevShowWizardRef = useRef(showWizard);
  const prevPresetIdRef = useRef(presetId);

  function resyncOrder(itemsList = audit.items) {
    setPinnedOrderIds(
      [...itemsList].sort(sortStableByPotential).map((i) => i.spec.id),
    );
  }

  useEffect(() => {
    const finishedWizard = prevShowWizardRef.current && !showWizard;
    const presetSwitched =
      prevPresetIdRef.current !== presetId && presetId !== 'custom';
    prevShowWizardRef.current = showWizard;
    prevPresetIdRef.current = presetId;
    if (finishedWizard || presetSwitched) {
      setPinnedOrderIds(
        [...audit.items].sort(sortStableByPotential).map((i) => i.spec.id),
      );
    }
  }, [showWizard, presetId, audit.items]);

  const rawItems = useMemo(
    () => audit.items.map((i) => i.state),
    [audit.items],
  );

  const orderIndex = useMemo(
    () => new Map(pinnedOrderIds.map((id, idx) => [id, idx])),
    [pinnedOrderIds],
  );

  const comparePinned = (
    a: HomeAuditResult['items'][number],
    b: HomeAuditResult['items'][number],
  ) =>
    (orderIndex.get(a.spec.id) ?? Number.MAX_SAFE_INTEGER) -
      (orderIndex.get(b.spec.id) ?? Number.MAX_SAFE_INTEGER) ||
    a.spec.name.localeCompare(b.spec.name, 'pl');

  const activeAndTouchedOrdered = useMemo(
    () =>
      audit.items
        .filter((i) => i.state.enabled || sessionTouchedIds.has(i.spec.id))
        .sort(comparePinned),
    [audit.items, sessionTouchedIds, orderIndex],
  );

  const isOrderDrifted = useMemo(() => {
    const activeOnly = activeAndTouchedOrdered.filter((i) => i.state.enabled);
    if (activeOnly.length < 2) return false;
    const byCost = [...activeOnly].sort(sortStableByPotential);
    return activeOnly.some((item, idx) => item.spec.id !== byCost[idx].spec.id);
  }, [activeAndTouchedOrdered]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length >= 2) {
      const ids = new Set(
        searchAppliances(q, survey.housing === 'house').map((s) => s.id),
      );
      return audit.items
        .filter((i) => ids.has(i.spec.id))
        .sort(comparePinned);
    }
    if (showFullCatalog) {
      return [...audit.items].sort(comparePinned);
    }
    if (showAllActive) return activeAndTouchedOrdered;
    const pinnedSet = new Set(
      activeAndTouchedOrdered.slice(0, 5).map((i) => i.spec.id),
    );
    return activeAndTouchedOrdered.filter(
      (i) =>
        pinnedSet.has(i.spec.id) ||
        expandedIds.has(i.spec.id) ||
        sessionTouchedIds.has(i.spec.id),
    );
  }, [
    audit.items,
    activeAndTouchedOrdered,
    searchQuery,
    showAllActive,
    showFullCatalog,
    survey.housing,
    expandedIds,
    sessionTouchedIds,
    orderIndex,
  ]);

  const hiddenActiveCount = showAllActive
    ? Math.max(0, activeAndTouchedOrdered.length - 5)
    : Math.max(0, activeAndTouchedOrdered.length - displayedRows.length);

  function handleToggleAppliance(id: ApplianceId) {
    setSessionTouchedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    onToggleAppliance(id);
  }

  function handleToggleExpanded(id: ApplianceId) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleFocusTopAppliance(id: ApplianceId) {
    setSearchQuery('');
    setShowFullCatalog(true);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    window.requestAnimationFrame(() => {
      const row = document.getElementById(`audit-row-${id}`);
      if (row) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        row.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }
    });
  }

  function handleAutoFitToBill() {
    if (!audit.calibration || audit.calibration.belowFixedFloor) return;
    const target = audit.calibration.targetMonthlyPln;
    const phases: 1 | 3 = survey.housing === 'house' ? 3 : 1;
    const fitted = fitInventoryToTargetBill({
      items: rawItems,
      targetMonthlyBillPln: target,
      operatorG11VariableBrutto,
      fixedFeeForKwh: (kwh) =>
        estimateMonthlyFixedFeeBrutto(operatorId, kwh, phases),
    });

    if (fitted.changedCount === 0) {
      setInventoryUndo({
        label:
          'Wszystkie aktywne sprzęty są już na minimalnym poziomie — wyłącz nieużywane poniżej, aby zejść niżej.',
        snapshot: { presetId, survey, items: rawItems, completedWizard },
        prevQuietHours: flatQuietHours,
      });
      return;
    }

    setInventoryUndo({
      label: fitted.reachedFloor
        ? `Zmniejszono intensywność ${fitted.changedCount} sprzętów do ok. ${Math.round(fitted.resultingMonthlyPln)} zł/mies. Aby zejść do ${Math.round(target)} zł/mies., wyłącz nieużywane pozycje poniżej.`
        : `Dopasowano intensywność ${fitted.changedCount} sprzętów do rachunku ok. ${Math.round(fitted.resultingMonthlyPln)} zł/mies.`,
      snapshot: { presetId, survey, items: rawItems, completedWizard },
      prevQuietHours: flatQuietHours,
    });
    onReplaceItems(fitted.items);
  }

  if (showWizard) {
    return (
      <AuditWizard
        operatorId={operatorId}
        initialSurvey={survey}
        initialItems={rawItems}
        initialTargetBill={targetBillInput}
        draft={wizardDraft}
        onDraftChange={onSaveWizardDraft}
        billsAverageMonthlyPln={billsAverageMonthlyPln}
        operatorG11VariableBrutto={operatorG11VariableBrutto}
        fixedMonthlyFeeBrutto={fixedMonthlyFeeBrutto}
        canCancel={completedWizard}
        onCancel={() => {
          onSaveWizardDraft(null);
          onChangeEditingWizard(false);
        }}
        onSkipToExample={() => {
          onChangeEditingWizard(false);
          onSkipToExample();
        }}
        onSwitchToSchedule={onSwitchToSchedule}
        onComplete={(nextSurvey, nextItems, nextBillText) => {
          const parsed = Number(nextBillText.replace(',', '.'));
          const billVal =
            nextBillText.trim() !== '' && Number.isFinite(parsed) && parsed > 0
              ? parsed
              : null;
          onCompleteWizard(nextSurvey, nextItems, billVal);
          onChangeEditingWizard(false);
        }}
      />
    );
  }

  return (
    <div>
      {migratedFromV1 && (
        <div className="undo-banner" role="status">
          <span>
            Na liście są już nowe sprzęty, m.in. oświetlenie, mikrofalówka i
            praca zdalna — dodasz je poniżej lub w krótkiej ankiecie.
          </span>
          <div className="undo-banner-actions">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onChangeEditingWizard(true)}
            >
              Otwórz ankietę
            </button>
            <button
              type="button"
              className="text-link-btn"
              onClick={onDismissMigrationNotice}
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      {/* WARSTWA 1: Pasek profilu + Hero wyniku (odpowiedź w 5 sekund) */}
      <div className="audit-profile-bar">
        <span className="audit-profile-summary">
          {survey.housing === 'house'
            ? 'Dom jednorodzinny'
            : survey.housing === 'studio'
              ? 'Kawalerka'
              : 'Mieszkanie'}{' '}
          ·{' '}
          {survey.residents}{' '}
          {survey.residents === 1 ? 'osoba' : survey.residents < 5 ? 'osoby' : 'osób'}{' '}
          · {audit.enabledItems.length} z {APPLIANCE_CATALOG.length} sprzętów
        </span>
        <div className="audit-profile-actions">
          <div className="audit-presets-wrap" ref={presetsWrapRef}>
            <button
              ref={presetsBtnRef}
              type="button"
              className="text-link-btn audit-presets-trigger"
              aria-expanded={presetsOpen}
              aria-haspopup="menu"
              onClick={() => setPresetsOpen((v) => !v)}
            >
              Wczytaj przykład
              <ChevronDownIcon size={14} />
            </button>
            {presetsOpen && (
              <div
                className="audit-presets-menu"
                role="menu"
                aria-label="Gotowe profile domu"
              >
                {HOME_AUDIT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="menuitem"
                    className={`audit-presets-item ${presetId === p.id ? 'active' : ''}`}
                    onClick={() => {
                      setInventoryUndo({
                        label: `Wczytano przykład „${p.label}”.`,
                        snapshot: {
                          presetId,
                          survey,
                          items: rawItems,
                          completedWizard,
                        },
                        prevQuietHours: flatQuietHours,
                      });
                      setPresetsOpen(false);
                      onApplyPreset(p.id);
                    }}
                  >
                    <span>{p.label}</span>
                    <span className="mono c-muted">{p.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => onChangeEditingWizard(true)}
          >
            Edytuj odpowiedzi
          </button>
        </div>
      </div>

      {inventoryUndo && (
        <div className="undo-banner" role="status" style={{ marginBottom: '1rem' }}>
          <span>{inventoryUndo.label}</span>
          <div className="undo-banner-actions">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onRestoreSnapshot(
                  inventoryUndo.snapshot,
                  inventoryUndo.prevQuietHours,
                );
                setInventoryUndo(null);
              }}
            >
              <UndoIcon size={14} />
              Cofnij
            </button>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setInventoryUndo(null)}
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      <div className="audit-hero-grid">
        <div>
          <div className="kpi-value tabular">
            ok. {Math.round(audit.totalMonthlyPln).toLocaleString('pl-PL')}
            <span className="kpi-unit">zł/mies.</span>
          </div>
          <p className="kpi-sub mono">
            ok. {audit.totalAnnualKwh.toLocaleString('pl-PL')} kWh/rok · ok.{' '}
            {Math.round(audit.totalAnnualPln).toLocaleString('pl-PL')} zł/rok
          </p>
          <div className="audit-hero-stack">
            <BillStructureBar audit={audit} />
          </div>
        </div>

        <div
          className={`verdict-strip ${
            audit.tariffVerdict.recommendSwitch !== 'stay_g11' ? 'is-save' : ''
          }`}
        >
          <div className="verdict-strip-kicker">
            <span
              className={`status-sq ${
                audit.tariffVerdict.recommendSwitch !== 'stay_g11'
                  ? 'cheap'
                  : 'neutral'
              }`}
              aria-hidden="true"
            />
            Zużycie do przełożenia na inne godziny: {audit.flexibilityPct}%
          </div>
          <div className="verdict-strip-val">
            {audit.tariffVerdict.headline}
          </div>
          <p className="verdict-strip-note">{audit.tariffVerdict.detail}</p>
          {audit.tariffVerdict.recommendSwitch !== 'stay_g11' && (
            <p className="verdict-strip-note">
              <strong>Uwaga przed zmianą:</strong> to potencjał maksymalny przy
              regularnym pilnowaniu godzin (próg opłacalności G12/G12w to ok.
              40% zużycia w tanich godzinach; bezpłatna zmiana taryfy
              przysługuje raz na 12 miesięcy). Najbezpieczniej zweryfikować swój
              obecny nawyk na pliku CSV z licznika w zakładce Rachunki.
            </p>
          )}
          <div className="audit-hero-cta">
            {audit.tariffVerdict.recommendSwitch !== 'stay_g11' ? (
              <button
                type="button"
                className="btn-primary"
                onClick={onSwitchToSchedule}
              >
                Zobacz godziny w Planerze
                <ArrowRightIcon size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="btn-ghost"
                onClick={onTransferToPvBess}
              >
                Policz fotowoltaikę i magazyn
                <ArrowRightIcon size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* WARSTWA 2: TOP 3 koszty + zwięzła kalibracja + opcjonalny wykres 24h */}
      <div className="audit-layer">
        <h3 className="col-heading">TOP 3 koszty w Twoim domu</h3>
        <div className="audit-top-list">
          {audit.topConsumers.length === 0 ? (
            <p className="section-sub">
              Zaznacz co najmniej jedno urządzenie poniżej.
            </p>
          ) : (
            audit.topConsumers.map((item, idx) => (
              <div key={item.spec.id} className="audit-top-item-wrap">
                <button
                  type="button"
                  className="audit-top-btn"
                  onClick={() => handleFocusTopAppliance(item.spec.id)}
                >
                  <div className="audit-top-item">
                    <span>
                      <span className="mono c-muted audit-top-idx">
                        0{idx + 1}
                      </span>
                      {item.spec.name}
                    </span>
                    <strong className="tabular">
                      ok. {Math.round(item.monthlyPln)} zł/mies.{' '}
                      <span className="audit-top-pct">
                        ({item.sharePct}%)
                      </span>{' '}
                      <span className="audit-top-annual">
                        · {Math.round(item.annualPln).toLocaleString('pl-PL')} zł/rok
                      </span>
                    </strong>
                  </div>
                  <div className="top-share-track" aria-hidden="true">
                    <div
                      className="top-share-fill"
                      style={{
                        width: `${Math.min(100, Math.max(4, item.sharePct))}%`,
                      }}
                    />
                  </div>
                </button>
              </div>
            ))
          )}
        </div>
        {audit.ureThresholdNote && (
          <div className="accent-note info audit-ure-note">
            {audit.ureThresholdNote}
          </div>
        )}
      </div>

      {/* Kalibracja do faktury */}
      <div className="audit-calibration-bar">
        <div className="audit-cal-input-group">
          <div className="audit-cal-field">
            <div className="audit-bill-period-row">
              <label
                htmlFor="audit-target-bill"
                className="calc-inline-label"
                style={{ marginBottom: 0 }}
              >
                {calPeriodMonths === 1
                  ? 'Twój rachunek (zł/mies.)'
                  : 'Kwota na fakturze (za 2 mies.)'}
              </label>
              <div
                className="seg-group"
                role="group"
                aria-label="Okres rachunku do kalibracji"
              >
                <button
                  type="button"
                  className={`seg-btn ${calPeriodMonths === 1 ? 'active' : ''}`}
                  onClick={() => {
                    setCalPeriodMonths(1);
                    setCalBillText(targetBillInput);
                  }}
                >
                  za 1 mies.
                </button>
                <button
                  type="button"
                  className={`seg-btn ${calPeriodMonths === 2 ? 'active' : ''}`}
                  onClick={() => {
                    setCalPeriodMonths(2);
                    const n = Number(targetBillInput.replace(',', '.'));
                    setCalBillText(
                      targetBillInput.trim() !== '' && Number.isFinite(n)
                        ? String(Math.round(n * 2))
                        : '',
                    );
                  }}
                >
                  za 2 mies.
                </button>
              </div>
            </div>
            <input
              id="audit-target-bill"
              className="bills-input tabular"
              type="number"
              inputMode="decimal"
              min={minCalBill}
              max={maxCalBill}
              placeholder={calPeriodMonths === 1 ? 'np. 320' : 'np. 640'}
              aria-invalid={Boolean(targetBillError) || undefined}
              value={calBillText}
              onChange={(e) => {
                const raw = e.target.value;
                setCalBillText(raw);
                const trimmed = raw.trim();
                if (trimmed === '') {
                  onChangeTargetBill('');
                  return;
                }
                const num = Number(trimmed.replace(',', '.'));
                if (
                  Number.isFinite(num) &&
                  num >= minCalBill &&
                  num <= maxCalBill
                ) {
                  onChangeTargetBill(String(Math.round(num / calPeriodMonths)));
                }
              }}
            />
            {calPeriodMonths === 2 &&
              calBillText.trim() !== '' &&
              !targetBillError &&
              Number.isFinite(parsedTargetBillInput) && (
                <p className="today-bill-equiv tabular">
                  = ok. {Math.round(parsedTargetBillInput / 2)} zł/mies.
                </p>
              )}
            {targetBillError && (
              <p className="field-error-note" role="alert">
                {targetBillError}
              </p>
            )}
          </div>
          {billsAverageMonthlyPln !== null && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                const monthly = Math.round(billsAverageMonthlyPln);
                onChangeTargetBill(String(monthly));
                setCalBillText(String(monthly * calPeriodMonths));
              }}
            >
              Wczytaj średnią ({Math.round(billsAverageMonthlyPln)} zł/mies.)
            </button>
          )}
        </div>

        <div className="audit-cal-status" aria-live="polite">
          {audit.calibration ? (
            audit.calibration.belowFixedFloor ? (
              <>
                Wpisana kwota ({Math.round(audit.calibration.targetMonthlyPln)}{' '}
                zł/mies.) jest niższa niż same opłaty stałe operatora (ok.{' '}
                {Math.round(audit.fixedMonthlyPln)} zł/mies.) — sprawdź, czy to
                nie korekta, fotowoltaika lub rachunek za część miesiąca.
              </>
            ) : audit.calibration.status === 'matched' ? (
              <>
                Wyliczenie zgadza się z Twoją fakturą (
                <strong className="tabular">
                  {Math.round(audit.totalMonthlyPln)} zł
                </strong>{' '}
                vs{' '}
                <strong className="tabular">
                  {Math.round(audit.calibration.targetMonthlyPln)} zł/mies.
                </strong>
                , w tym ok. {Math.round(audit.fixedMonthlyPln)} zł opłat stałych).
              </>
            ) : audit.calibration.status === 'under' ? (
              <>
                Wyliczenie jest o ok.{' '}
                <strong className="tabular">
                  {Math.abs(audit.calibration.gapPlnMonthly)} zł/mies.
                </strong>{' '}
                niższe niż Twoja faktura ({Math.round(audit.totalMonthlyPln)} zł
                z {Math.round(audit.calibration.targetMonthlyPln)} zł, w tym{' '}
                {Math.round(audit.fixedMonthlyPln)} zł opłat stałych) — sprawdź,
                czy w domu nie działa jeszcze (rozbieżność może też wynikać z
                faktury prognozowanej zamiast rzeczywistego odczytu licznika):
                <div className="audit-culprits-wrap">
                  {audit.calibration.hiddenCulprits.map((c) => (
                    <div key={c.id} className="audit-culprit-btn-row">
                      <span>
                        {c.name}{' '}
                        <span className="mono c-muted">({c.reason})</span>
                      </span>
                      <button
                        type="button"
                        className="audit-adjust-btn"
                        onClick={() => handleToggleAppliance(c.id)}
                      >
                        + Dodaj
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                Wyliczenie jest o ok.{' '}
                <strong className="tabular">
                  {Math.abs(audit.calibration.gapPlnMonthly)} zł/mies.
                </strong>{' '}
                wyższe niż Twoja faktura ({Math.round(audit.totalMonthlyPln)} zł
                zamiast {Math.round(audit.calibration.targetMonthlyPln)} zł). Z
                Twojej faktury ok. {Math.round(audit.fixedMonthlyPln)} zł to
                opłaty stałe, a na sprzęty przypada ok.{' '}
                {Math.max(
                  0,
                  Math.round(
                    audit.calibration.targetMonthlyPln - audit.fixedMonthlyPln,
                  ),
                )}{' '}
                zł/mies. Rozbieżność może też wynikać z faktury prognozowanej
                (zaliczki) zamiast rzeczywistego odczytu licznika.
                <div className="audit-cal-fit-row">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleAutoFitToBill}
                  >
                    Dopasuj użycie do{' '}
                    {Math.round(audit.calibration.targetMonthlyPln)} zł/mies.
                  </button>
                </div>
                {audit.calibration.overageCandidates.length > 0 && (
                  <div className="audit-culprits-wrap">
                    {audit.calibration.overageCandidates.map((c) => (
                      <div
                        key={`${c.id}-${c.action}`}
                        className="audit-culprit-btn-row"
                      >
                        <span>
                          {c.name}{' '}
                          <span className="mono c-muted">({c.reason})</span>
                        </span>
                        <button
                          type="button"
                          className="audit-adjust-btn"
                          onClick={() =>
                            c.action === 'disable'
                              ? handleToggleAppliance(c.id)
                              : c.patch && onUpdateAppliance(c.id, c.patch)
                          }
                        >
                          {c.actionLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )
          ) : (
            <>
              Masz fakturę pod ręką? Wpisz kwotę obok, aby sprawdzić trafność
              wyliczenia.
            </>
          )}
        </div>
      </div>

      {/* Wykres 24h — kontrolowany przycisk (bez zamrożonego <details>) */}
      <div className="audit-chart-disclosure">
        <button
          type="button"
          className="audit-chart-toggle"
          aria-expanded={chartOpen}
          onClick={() => setChartOpen((prev) => !prev)}
        >
          <span>Szacowany profil zużycia 24h (modelowy)</span>
          <ChevronDownIcon size={14} />
        </button>
        {chartOpen && (
          <div className="audit-chart-toggle-body">
            <LoadProfile24hChart audit={audit} />
          </div>
        )}
      </div>

      {/* WARSTWA 3: Lista sprzętów (TOP 5 domyślnie, wyszukiwarka na żądanie) */}
      <div className="audit-group">
        <div className="audit-group-head">
          <div className="audit-group-title">
            Twoje urządzenia ({audit.enabledItems.length} aktywnych)
          </div>
          <div className="audit-group-actions">
            {isOrderDrifted && searchQuery.trim().length < 2 && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => resyncOrder()}
              >
                Ułóż od najdroższych
              </button>
            )}
            <button
              type="button"
              className="text-link-btn"
              onClick={() => {
                setShowSearchBar((v) => {
                  const next = !v;
                  if (!next) {
                    setSearchQuery('');
                    setShowFullCatalog(false);
                  }
                  return next;
                });
              }}
            >
              {showSearchBar ? 'Zamknij wyszukiwarkę' : '+ Dodaj lub szukaj sprzętu'}
            </button>
          </div>
        </div>

        {showSearchBar && (
          <div className="audit-search-panel">
            <div className="wizard-search-wrap audit-search-spaced">
              <span className="wizard-search-icon">
                <SearchIcon size={16} />
              </span>
              <input
                type="search"
                className="wizard-search-input"
                aria-label="Szukaj lub dodaj urządzenie"
                placeholder="Szukaj lub dodaj sprzęt (np. ekspres, podłogówka, farelka)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <span className="wizard-search-meta">
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    className="wizard-search-clear"
                    aria-label="Wyczyść wyszukiwanie"
                    onClick={() => setSearchQuery('')}
                  >
                    <CloseIcon size={14} />
                  </button>
                )}
              </span>
            </div>
            {searchQuery.trim().length < 2 && (
              <div className="audit-catalog-toggle-row">
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setShowFullCatalog((v) => !v)}
                >
                  {showFullCatalog
                    ? 'Pokaż tylko aktywne'
                    : `Pokaż cały katalog (${APPLIANCE_CATALOG.length})`}
                </button>
              </div>
            )}
          </div>
        )}

        {displayedRows.length === 0 ? (
          <div className="accent-note">
            Brak pasujących urządzeń. Wyczyść wyszukiwanie lub kliknij „Edytuj
            odpowiedzi”.
          </div>
        ) : (
          displayedRows.map(({ spec, state, monthlyPln, annualKwh }) => (
            <ApplianceRow
              key={spec.id}
              spec={spec}
              state={state}
              monthlyPln={monthlyPln}
              annualKwh={annualKwh}
              isOpen={expandedIds.has(spec.id)}
              onToggleOpen={() => handleToggleExpanded(spec.id)}
              onToggleEnabled={handleToggleAppliance}
              onUpdate={onUpdateAppliance}
            />
          ))
        )}

        {!showFullCatalog && searchQuery.trim().length < 2 && hiddenActiveCount > 0 && (
          <div className="planner-more-row">
            <button
              type="button"
              className="text-link-btn"
              onClick={() => {
                if (showAllActive) {
                  setShowAllActive(false);
                  setSessionTouchedIds(new Set());
                } else {
                  setShowAllActive(true);
                }
              }}
            >
              {showAllActive
                ? 'Pokaż tylko TOP 5'
                : `Pokaż i dostosuj pozostałe (${hiddenActiveCount})`}
            </button>
          </div>
        )}
      </div>

      {/* Drugorzędne akcje przeniesienia do innych zakładek */}
      <div className="audit-transfer-row">
        <button
          type="button"
          className="btn-ghost"
          onClick={onTransferToPvBess}
        >
          Policz fotowoltaikę i magazyn
          <ArrowRightIcon size={14} />
        </button>
      </div>

      <NextStepBar
        title="Zweryfikuj wynik na prawdziwych danych z licznika"
        description="Plik CSV z portalu operatora pokaże Twój realny udział tanich godzin bez zgadywania."
        primaryLabel="Sprawdź swój nawyk na CSV z licznika"
        onPrimary={onOpenBillsCsv}
        secondaryLabel="Porównaj taryfy dla tego rachunku"
        onSecondary={onTransferToToday}
      />
    </div>
  );
}
