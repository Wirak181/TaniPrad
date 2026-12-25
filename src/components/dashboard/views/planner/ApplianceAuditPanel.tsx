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
  onSwitchToSchedule: () => void;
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
  const [collapseChartByDefault] = useState(
    () => audit.tariffVerdict.isG11 && audit.flexibilityPct < 20,
  );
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

  const parsedTargetBillInput = Number(targetBillInput.replace(',', '.'));
  const targetBillError =
    targetBillInput.trim() !== '' &&
    (!Number.isFinite(parsedTargetBillInput) ||
      parsedTargetBillInput < 25 ||
      parsedTargetBillInput > 5000)
      ? 'Wpisz kwotę od 25 do 5 000 zł/mies.'
      : null;

  const showWizard = !completedWizard || editingWizard;

  const rawItems = useMemo(
    () => audit.items.map((i) => i.state),
    [audit.items],
  );

  const sortStableByPotential = (
    a: HomeAuditResult['items'][number],
    b: HomeAuditResult['items'][number],
  ) =>
    computeApplianceAnnualKwh(b.spec, b.state) -
      computeApplianceAnnualKwh(a.spec, a.state) ||
    a.spec.name.localeCompare(b.spec.name, 'pl');

  const activeAndTouchedSorted = useMemo(
    () =>
      audit.items
        .filter((i) => i.state.enabled || sessionTouchedIds.has(i.spec.id))
        .sort(sortStableByPotential),
    [audit.items, sessionTouchedIds],
  );

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length >= 2) {
      const ids = new Set(
        searchAppliances(q, survey.housing === 'house').map((s) => s.id),
      );
      return audit.items
        .filter((i) => ids.has(i.spec.id))
        .sort(sortStableByPotential);
    }
    if (showFullCatalog) {
      return [...audit.items].sort(sortStableByPotential);
    }
    return showAllActive
      ? activeAndTouchedSorted
      : activeAndTouchedSorted.slice(0, 5);
  }, [
    audit.items,
    activeAndTouchedSorted,
    searchQuery,
    showAllActive,
    showFullCatalog,
    survey.housing,
  ]);

  const hiddenActiveCount = Math.max(0, activeAndTouchedSorted.length - 5);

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
                <div className="audit-top-item">
                  <span>
                    <span className="mono c-muted audit-top-idx">
                      0{idx + 1}
                    </span>
                    {item.spec.name}
                  </span>
                  <strong className="tabular">
                    ok. {Math.round(item.monthlyPln)} zł/mies.{' '}
                    <span className="audit-top-annual">
                      ({Math.round(item.annualPln).toLocaleString('pl-PL')} zł/rok)
                    </span>
                  </strong>
                </div>
                <div className="top-share-track" aria-hidden="true">
                  <div
                    className="top-share-fill"
                    style={{ width: `${Math.min(100, Math.max(4, item.sharePct))}%` }}
                  />
                </div>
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
            <label htmlFor="audit-target-bill" className="calc-inline-label">
              Twój rachunek (zł/mies.)
            </label>
            <input
              id="audit-target-bill"
              className="bills-input tabular"
              type="number"
              inputMode="decimal"
              min="25"
              max="5000"
              placeholder="np. 320"
              aria-invalid={Boolean(targetBillError) || undefined}
              value={targetBillInput}
              onChange={(e) => onChangeTargetBill(e.target.value)}
            />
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
              onClick={() =>
                onChangeTargetBill(String(Math.round(billsAverageMonthlyPln)))
              }
            >
              Wczytaj średnią ({Math.round(billsAverageMonthlyPln)} zł)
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
                czy w domu nie działa jeszcze:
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
                zł/mies.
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

      {/* Wykres 24h — domyślnie zwinięty dla G11 z niską elastycznością */}
      {collapseChartByDefault ? (
        <details className="method-details audit-chart-disclosure">
          <summary className="method-summary">
            Zobacz, kiedy Twój dom zużywa najwięcej prądu (wykres 24h)
            <ChevronDownIcon size={14} />
          </summary>
          <div className="audit-chart-disclosure-body">
            <LoadProfile24hChart audit={audit} />
          </div>
        </details>
      ) : (
        <LoadProfile24hChart audit={audit} />
      )}

      {/* WARSTWA 3: Lista sprzętów (TOP 5 domyślnie, wyszukiwarka na żądanie) */}
      <div className="audit-group">
        <div className="audit-group-head">
          <div className="audit-group-title">
            Twoje urządzenia ({audit.enabledItems.length} aktywnych)
          </div>
          <div className="audit-group-actions">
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
                : `Pokaż pozostałe aktywne (${hiddenActiveCount})`}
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
        <button
          type="button"
          className="btn-ghost"
          onClick={onTransferToToday}
        >
          Porównaj taryfy dla tego rachunku
          <ArrowRightIcon size={14} />
        </button>
      </div>
    </div>
  );
}
