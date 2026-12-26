'use client';

import { useMemo, useRef, useState } from 'react';
import {
  APPLIANCE_CATALOG,
  APPLIANCE_MAP,
  APPLIANCE_ROOM_META,
  APPLIANCE_ROOM_ORDER,
  buildInventoryFromSurvey,
  computeApplianceAnnualKwh,
  formatUsageNumber,
  searchAppliances,
  selectTopRefinementIds,
  type ApplianceAgeTier,
  type ApplianceId,
  type ApplianceRoom,
  type ApplianceUserState,
  type HomeSurveyProfile,
} from '@/lib/appliances';
import { estimateMonthlyFixedFeeBrutto, type OperatorId } from '@/lib/energy';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  SearchIcon,
} from '../../../Icons';
import type { WizardDraftState } from '../../useHomeInventory';
import { ApplianceIcon } from './ApplianceIcon';

interface AuditWizardProps {
  operatorId: OperatorId;
  initialSurvey: HomeSurveyProfile;
  initialItems: ApplianceUserState[];
  initialTargetBill: string;
  draft: WizardDraftState | null;
  onDraftChange: (draft: WizardDraftState) => void;
  billsAverageMonthlyPln: number | null;
  operatorG11VariableBrutto: number;
  fixedMonthlyFeeBrutto?: number;
  canCancel: boolean;
  onCancel: () => void;
  onSkipToExample: () => void;
  onSwitchToSchedule?: () => void;
  onComplete: (
    survey: HomeSurveyProfile,
    items: ApplianceUserState[],
    targetBillInput: string,
  ) => void;
}

const STEP_LABELS = ['Twój lokal', 'Twoje urządzenia', 'Największe koszty'];
const TIERS: readonly ApplianceAgeTier[] = ['new', 'mid', 'old'];

export function AuditWizard({
  operatorId,
  initialSurvey,
  initialItems,
  initialTargetBill,
  draft,
  onDraftChange,
  billsAverageMonthlyPln,
  operatorG11VariableBrutto,
  canCancel,
  onCancel,
  onSkipToExample,
  onSwitchToSchedule,
  onComplete,
}: AuditWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(draft?.step ?? 1);
  const [survey, setSurvey] = useState<HomeSurveyProfile>(
    draft?.survey ?? initialSurvey,
  );
  const [draftItems, setDraftItems] = useState<ApplianceUserState[]>(
    draft?.items ?? initialItems,
  );
  const [billText, setBillText] = useState(draft?.billText ?? initialTargetBill);
  const [billPeriodMonths, setBillPeriodMonths] = useState<1 | 2>(1);
  const [billOpen, setBillOpen] = useState(
    () => (draft?.billText ?? initialTargetBill).trim() !== '',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [openRooms, setOpenRooms] = useState<Set<ApplianceRoom>>(
    () => new Set<ApplianceRoom>(['kitchen']),
  );
  const [showFlatHouseRoom, setShowFlatHouseRoom] = useState(false);
  const [surveyDirty, setSurveyDirty] = useState(false);

  const wizardTopRef = useRef<HTMLDivElement | null>(null);
  const appliedSurveyRef = useRef<HomeSurveyProfile | null>(
    canCancel || draft ? (draft?.survey ?? initialSurvey) : null,
  );
  const residentsTouchedRef = useRef<boolean>(canCancel || Boolean(draft));
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  const emitDraft = (
    patch: Partial<Pick<WizardDraftState, 'step' | 'survey' | 'items' | 'billText'>>,
    isDirty = true,
  ) => {
    onDraftChange({
      step: patch.step ?? step,
      survey: patch.survey ?? survey,
      items: patch.items ?? draftItems,
      billText: patch.billText ?? billText,
      isDirty,
      editingExisting: canCancel,
    });
  };

  const step1PreviewCount = useMemo(
    () => buildInventoryFromSurvey(survey).filter((i) => i.enabled).length,
    [survey],
  );

  const enabledCount = draftItems.filter((i) => i.enabled).length;
  const minWizardBill = 25 * billPeriodMonths;
  const maxWizardBill = 5000 * billPeriodMonths;
  const parsedWizardBillRaw = Number(billText.replace(',', '.'));
  const wizardBillError =
    billText.trim() !== '' &&
    (!Number.isFinite(parsedWizardBillRaw) ||
      parsedWizardBillRaw < minWizardBill ||
      parsedWizardBillRaw > maxWizardBill)
      ? `Wpisz kwotę od ${minWizardBill.toLocaleString('pl-PL')} do ${maxWizardBill.toLocaleString('pl-PL')} zł.`
      : null;
  const parsedWizardBillMonthly =
    billText.trim() !== '' &&
    !wizardBillError &&
    Number.isFinite(parsedWizardBillRaw)
      ? Math.round(parsedWizardBillRaw / billPeriodMonths)
      : null;
  const estMonthlyTotal = useMemo(() => {
    const annualKwh = draftItems.reduce((sum, item) => {
      if (!item.enabled) return sum;
      return sum + computeApplianceAnnualKwh(APPLIANCE_MAP[item.id], item);
    }, 0);
    const phases: 1 | 3 = survey.housing === 'house' ? 3 : 1;
    const liveFixed = estimateMonthlyFixedFeeBrutto(operatorId, annualKwh, phases);
    return (annualKwh * operatorG11VariableBrutto) / 12 + liveFixed;
  }, [draftItems, operatorG11VariableBrutto, operatorId, survey.housing]);

  const [step3Ids, setStep3Ids] = useState<ApplianceId[]>(() =>
    selectTopRefinementIds(draft?.items ?? initialItems, 3),
  );
  const [openCustomIds, setOpenCustomIds] = useState<Set<ApplianceId>>(
    () => new Set(),
  );

  const searchResults = useMemo(
    () =>
      searchQuery.trim().length >= 2
        ? searchAppliances(searchQuery, survey.housing === 'house')
        : null,
    [searchQuery, survey.housing],
  );

  function goToStep(next: 1 | 2 | 3) {
    if (step === 2 && next === 3 && enabledCount === 0) return;
    let nextItems = draftItems;
    if (
      step === 1 &&
      next === 2 &&
      (surveyDirty || appliedSurveyRef.current === null)
    ) {
      const prevSurvey = appliedSurveyRef.current ?? undefined;
      nextItems = buildInventoryFromSurvey(survey, draftItems, prevSurvey);
      setDraftItems(nextItems);
      appliedSurveyRef.current = survey;
      setSurveyDirty(false);
    }
    if (next === 3) {
      setStep3Ids(selectTopRefinementIds(nextItems, 3));
    }
    setStep(next);
    emitDraft({ step: next, items: nextItems }, true);
    window.requestAnimationFrame(() => {
      const topEl = wizardTopRef.current;
      if (topEl && topEl.getBoundingClientRect().top < 72) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        topEl.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
      headingRef.current?.focus({ preventScroll: true });
    });
  }

  function toggleRoom(roomId: ApplianceRoom) {
    setOpenRooms((prev) => {
      const next = new Set(prev);
      if (next.has(roomId)) next.delete(roomId);
      else next.add(roomId);
      return next;
    });
  }

  function updateSurvey<K extends keyof HomeSurveyProfile>(
    key: K,
    value: HomeSurveyProfile[K],
  ) {
    setSurveyDirty(true);
    if (key === 'residents') residentsTouchedRef.current = true;
    setSurvey((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'housing' && value === 'studio' && !residentsTouchedRef.current) {
        next.residents = 1;
      }
      if (key === 'heating' && value === 'heat_pump') {
        next.waterHeating = 'non_electric';
      }
      emitDraft({ survey: next }, true);
      return next;
    });
  }

  function toggleDraftItem(id: ApplianceId) {
    setDraftItems((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      );
      emitDraft({ items: next }, true);
      return next;
    });
  }

  function updateDraftItem(
    id: ApplianceId,
    patch: Partial<Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh'>>,
  ) {
    const spec = APPLIANCE_MAP[id];
    setDraftItems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== id) return item;
        const nextUsage =
          patch.usage !== undefined
            ? Math.max(spec.minUsage, Math.min(spec.maxUsage, patch.usage))
            : item.usage;
        return {
          ...item,
          tier: patch.tier ?? item.tier,
          usage: nextUsage,
          customAnnualKwh:
            'customAnnualKwh' in patch
              ? patch.customAnnualKwh
              : item.customAnnualKwh,
        };
      });
      emitDraft({ items: next }, true);
      return next;
    });
  }

  function renderTile(id: ApplianceId) {
    const spec = APPLIANCE_MAP[id];
    const state = draftItems.find((i) => i.id === id);
    if (!state) return null;
    const annualKwh = computeApplianceAnnualKwh(spec, state);
    const monthlyPln = (annualKwh * operatorG11VariableBrutto) / 12;

    return (
      <button
        key={spec.id}
        type="button"
        role="checkbox"
        aria-checked={state.enabled}
        className={`wizard-tile ${state.enabled ? 'is-active' : ''}`}
        onClick={() => toggleDraftItem(spec.id)}
      >
        <span className="wizard-tile-top">
          <span className="wizard-tile-icon">
            <ApplianceIcon id={spec.id} size={18} />
          </span>
          <span className="wizard-tile-check" aria-hidden="true">
            {state.enabled && <CheckIcon size={12} />}
          </span>
        </span>
        <span className="wizard-tile-name">{spec.name}</span>
        {state.enabled && (
          <span className="wizard-tile-cost tabular">
            ok. {Math.round(monthlyPln)} zł/mies.
          </span>
        )}
      </button>
    );
  }

  return (
    <div ref={wizardTopRef} className="audit-wizard-ssr" style={{ scrollMarginTop: '5rem' }}>
      {/* Pasek postępu 01 / 03 (Swiss Modernism) */}
      <div className="wizard-progress-wrap">
        <div className="wizard-progress-meta">
          <span className="wizard-progress-label">
            0{step} / 03 · {STEP_LABELS[step - 1]}
          </span>
          {canCancel ? (
            <button type="button" className="text-link-btn" onClick={onCancel}>
              Anuluj i wróć do wyniku
            </button>
          ) : (
            <button
              type="button"
              className="text-link-btn"
              onClick={onSkipToExample}
            >
              Pomiń ankietę — pokaż przykład
              <ArrowRightIcon size={14} />
            </button>
          )}
        </div>
        <div className="wizard-progress-track" aria-hidden="true">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`wizard-progress-seg ${
                idx < step ? 'is-done' : idx === step ? 'is-active' : ''
              }`}
            />
          ))}
        </div>
        <div className="wizard-progress-labels" aria-hidden="true">
          {STEP_LABELS.map((lbl, idx) => (
            <span
              key={lbl}
              className={
                idx + 1 < step
                  ? 'is-done'
                  : idx + 1 === step
                    ? 'is-active'
                    : undefined
              }
            >
              0{idx + 1} {lbl}
            </span>
          ))}
        </div>
      </div>

      {/* Zawartość kroku */}
      <div key={step} className="wizard-step-stage">
        {step === 1 && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="wizard-step-heading">
              Krótko o Twoim mieszkaniu lub domu (ok. 60 s)
            </h2>
            <p className="wizard-step-sub">
              Na tej podstawie od razu dobierzemy listę typowych sprzętów.
            </p>

            <div className="wizard-q-grid">
              <fieldset className="wizard-q-block">
                <legend>1. Gdzie mieszkasz?</legend>
                <div className="wizard-option-row">
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.housing === 'studio' ? 'active' : ''}`}
                    onClick={() => updateSurvey('housing', 'studio')}
                  >
                    Kawalerka (do 35 m²)
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.housing === 'flat' ? 'active' : ''}`}
                    onClick={() => updateSurvey('housing', 'flat')}
                  >
                    Mieszkanie (35–80 m²)
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.housing === 'house' ? 'active' : ''}`}
                    onClick={() => updateSurvey('housing', 'house')}
                  >
                    Dom jednorodzinny
                  </button>
                </div>
              </fieldset>

              <fieldset className="wizard-q-block">
                <legend>2. Ile osób mieszka?</legend>
                <div className="wizard-option-row">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`wizard-opt-btn tabular ${survey.residents === n ? 'active' : ''}`}
                      onClick={() => updateSurvey('residents', n)}
                    >
                      {n === 5 ? '5+' : n}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="wizard-q-block">
                <legend>3. Główne ogrzewanie</legend>
                <div className="wizard-option-row">
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.heating === 'district_gas' ? 'active' : ''}`}
                    onClick={() => updateSurvey('heating', 'district_gas')}
                  >
                    Sieć / gaz / pellet
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.heating === 'heat_pump' ? 'active' : ''}`}
                    onClick={() => updateSurvey('heating', 'heat_pump')}
                  >
                    Pompa ciepła
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.heating === 'electric' ? 'active' : ''}`}
                    onClick={() => updateSurvey('heating', 'electric')}
                  >
                    Ogrzewanie elektryczne
                  </button>
                </div>
              </fieldset>

              <fieldset className="wizard-q-block">
                <legend>4. Jak podgrzewasz wodę do mycia?</legend>
                {survey.heating === 'heat_pump' ? (
                  <p className="wizard-inline-note">
                    Wodę grzeje już Twoja pompa ciepła — nie musisz nic wybierać.
                  </p>
                ) : (
                  <div className="wizard-option-row">
                    <button
                      type="button"
                      className={`wizard-opt-btn ${survey.waterHeating === 'non_electric' ? 'active' : ''}`}
                      onClick={() => updateSurvey('waterHeating', 'non_electric')}
                    >
                      Z sieci / gazu
                    </button>
                    <button
                      type="button"
                      className={`wizard-opt-btn ${survey.waterHeating === 'boiler' ? 'active' : ''}`}
                      onClick={() => updateSurvey('waterHeating', 'boiler')}
                    >
                      Bojler (zbiornik)
                    </button>
                    <button
                      type="button"
                      className={`wizard-opt-btn ${survey.waterHeating === 'instant' ? 'active' : ''}`}
                      onClick={() => updateSurvey('waterHeating', 'instant')}
                    >
                      Podgrzewacz przepływowy
                    </button>
                  </div>
                )}
              </fieldset>

              <fieldset className="wizard-q-block">
                <legend>5. Płyta / kuchenka</legend>
                <div className="wizard-option-row">
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.cooking === 'electric' ? 'active' : ''}`}
                    onClick={() => updateSurvey('cooking', 'electric')}
                  >
                    Indukcja / elektryczna
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${survey.cooking === 'gas' ? 'active' : ''}`}
                    onClick={() => updateSurvey('cooking', 'gas')}
                  >
                    Gazowa (+ piekarnik el.)
                  </button>
                </div>
              </fieldset>

              <fieldset className="wizard-q-block">
                <legend>6. Tryb dnia i gotowanie</legend>
                <div className="wizard-option-row">
                  <button
                    type="button"
                    className={`wizard-opt-btn ${(survey.lifestyle ?? 'standard') === 'light' ? 'active' : ''}`}
                    onClick={() => updateSurvey('lifestyle', 'light')}
                  >
                    Rzadko w domu / proste posiłki
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${(survey.lifestyle ?? 'standard') === 'standard' ? 'active' : ''}`}
                    onClick={() => updateSurvey('lifestyle', 'standard')}
                  >
                    Standardowo
                  </button>
                  <button
                    type="button"
                    className={`wizard-opt-btn ${(survey.lifestyle ?? 'standard') === 'heavy' ? 'active' : ''}`}
                    onClick={() => updateSurvey('lifestyle', 'heavy')}
                  >
                    Praca z domu / dużo gotowania
                  </button>
                </div>
              </fieldset>
            </div>

            <details
              className="wizard-bill-disclosure"
              open={billOpen}
              onToggle={(e) => setBillOpen(e.currentTarget.open)}
            >
              <summary className="wizard-bill-summary">
                Mam fakturę pod ręką — chcę sprawdzić trafność (opcjonalnie)
                <ChevronDownIcon size={14} />
              </summary>
              <div className="wizard-bill-body">
                <div className="audit-bill-period-row">
                  <label htmlFor="wizard-bill" className="calc-inline-label" style={{ marginBottom: 0 }}>
                    {billPeriodMonths === 1
                      ? 'Twój miesięczny rachunek (opcjonalnie)'
                      : 'Kwota na fakturze za 2 mies. (opcjonalnie)'}
                  </label>
                  <div
                    className="seg-group"
                    role="group"
                    aria-label="Okres faktury w ankiecie"
                  >
                    <button
                      type="button"
                      className={`seg-btn ${billPeriodMonths === 1 ? 'active' : ''}`}
                      onClick={() => setBillPeriodMonths(1)}
                    >
                      za 1 mies.
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${billPeriodMonths === 2 ? 'active' : ''}`}
                      onClick={() => setBillPeriodMonths(2)}
                    >
                      za 2 mies.
                    </button>
                  </div>
                </div>
                <div className="wizard-bill-input-row">
                  <input
                    id="wizard-bill"
                    className="bills-input tabular wizard-bill-input"
                    type="number"
                    inputMode="decimal"
                    min={minWizardBill}
                    max={maxWizardBill}
                    placeholder={billPeriodMonths === 1 ? 'np. 320' : 'np. 640'}
                    aria-invalid={Boolean(wizardBillError) || undefined}
                    value={billText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBillText(val);
                      emitDraft({ billText: val }, true);
                    }}
                  />
                  {billsAverageMonthlyPln !== null && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        const val = String(
                          Math.round(billsAverageMonthlyPln * billPeriodMonths),
                        );
                        setBillText(val);
                        emitDraft({ billText: val }, true);
                      }}
                    >
                      Wczytaj{' '}
                      {Math.round(billsAverageMonthlyPln * billPeriodMonths)} zł
                    </button>
                  )}
                </div>
                {billPeriodMonths === 2 &&
                  parsedWizardBillMonthly !== null && (
                    <p className="today-bill-equiv tabular">
                      = ok. {parsedWizardBillMonthly} zł/mies.
                    </p>
                  )}
                {wizardBillError && (
                  <p className="field-error-note" role="alert">
                    {wizardBillError}
                  </p>
                )}
              </div>
            </details>

            <div className="wizard-skip-foot">
              <a href="#tabela-zuzycia" className="footer-link">
                Sprawdzasz jedno urządzenie? Zobacz tabelę wszystkich 30 sprzętów ↓
              </a>
              {onSwitchToSchedule && (
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onSwitchToSchedule}
                >
                  Chcesz tylko sprawdzić godziny włączania? →
                </button>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="wizard-step-heading">
              Zaznacz swoje urządzenia ({enabledCount} z {APPLIANCE_CATALOG.length})
            </h2>
            <p className="wizard-step-sub">
              Podstawowe urządzenia z Kroku 1 są już wybrane. Skorzystaj z
              wyszukiwarki lub rozwiń odpowiednie pomieszczenie.
            </p>

            {/* Pole wyszukiwania z polskimi synonimami */}
            <div className="wizard-search-wrap">
              <span className="wizard-search-icon">
                <SearchIcon size={16} />
              </span>
              <input
                type="search"
                className="wizard-search-input"
                aria-label="Szukaj sprzętu"
                placeholder="Szukaj sprzętu (np. ekspres, podłogówka, farelka, akwarium)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <span className="wizard-search-meta">
                {searchQuery.length > 0 ? (
                  <button
                    type="button"
                    className="wizard-search-clear"
                    aria-label="Wyczyść wyszukiwanie"
                    onClick={() => setSearchQuery('')}
                  >
                    <CloseIcon size={14} />
                  </button>
                ) : (
                  <span>
                    {enabledCount}/{APPLIANCE_CATALOG.length}
                  </span>
                )}
              </span>
            </div>

            {searchResults ? (
              <div>
                <p className="wizard-step-sub" style={{ marginBottom: '0.75rem' }}>
                  Wyniki z całego katalogu ({searchResults.length})
                </p>
                {searchResults.length === 0 ? (
                  <div className="accent-note">
                    Nie znaleziono urządzenia dla „{searchQuery}”. Spróbuj prostszego
                    słowa, np. „pralka”, „kawa” lub „grzejnik”.
                  </div>
                ) : (
                  <div className="wizard-tile-grid">
                    {searchResults.map((spec) => renderTile(spec.id))}
                  </div>
                )}
              </div>
            ) : (
              <div className="room-accordion">
                {APPLIANCE_ROOM_ORDER.map((roomId) => {
                  const meta = APPLIANCE_ROOM_META[roomId];
                  const roomSpecs = APPLIANCE_CATALOG.filter((s) => s.room === roomId);
                  const activeInRoom = roomSpecs.filter(
                    (s) => draftItems.find((i) => i.id === s.id)?.enabled,
                  ).length;
                  const isOpen = openRooms.has(roomId);
                  const isFlatHouseRoom =
                    roomId === 'house_garage' && survey.housing !== 'house';
                  if (isFlatHouseRoom && !showFlatHouseRoom && activeInRoom === 0) {
                    return (
                      <div key={roomId} className="room-section room-section--collapsed-link">
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => {
                            setShowFlatHouseRoom(true);
                            setOpenRooms((prev) => new Set(prev).add('house_garage'));
                          }}
                        >
                          + Pokaż sprzęty dla domu i garażu ({roomSpecs.length})
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div key={roomId} className="room-section">
                      <button
                        type="button"
                        className="room-trigger"
                        aria-expanded={isOpen}
                        onClick={() => toggleRoom(roomId)}
                      >
                        <span>
                          <span className="room-trigger-title">{meta.title}</span>
                          <span className="room-trigger-sub">
                            {isFlatHouseRoom ? 'zwykle tylko w domu' : meta.subtitle}
                          </span>
                        </span>
                        <span
                          className={`room-trigger-right ${activeInRoom > 0 ? 'has-selected' : ''}`}
                        >
                          {activeInRoom} z {roomSpecs.length}
                          <ChevronDownIcon size={14} />
                        </span>
                      </button>
                      {isOpen && (
                        <div className="room-panel">
                          <div className="wizard-tile-grid">
                            {roomSpecs.map((spec) => renderTile(spec.id))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="wizard-step-heading">
              {step3Ids.length === 1
                ? 'Sprawdź 1 najważniejsze urządzenie'
                : step3Ids.length < 5
                  ? `Sprawdź ${step3Ids.length} urządzenia, które kosztują najwięcej`
                  : `Sprawdź ${step3Ids.length} urządzeń, które kosztują najwięcej`}
            </h2>
            <p className="wizard-step-sub">
              Te urządzenia najbardziej wpływają na Twój rachunek. Pozostałe
              przyjęliśmy jako typowe średnie dla {survey.residents}{' '}
              {survey.residents === 1 ? 'osoby' : 'osób'} — możesz je później
              zmienić w wyniku.
            </p>

            <div className="wizard-refine-list">
              {step3Ids.map((id) => {
                const spec = APPLIANCE_MAP[id];
                const state = draftItems.find((i) => i.id === id);
                if (!state) return null;
                const annualKwh = computeApplianceAnnualKwh(spec, state);
                const monthlyPln = (annualKwh * operatorG11VariableBrutto) / 12;

                return (
                  <div
                    key={id}
                    className={`wizard-refine-card ${state.enabled ? '' : 'is-disabled'}`}
                  >
                    <div className="wizard-refine-head">
                      <span className="wizard-refine-title">
                        <ApplianceIcon id={id} size={18} />
                        {spec.name}
                      </span>
                      <div className="wizard-refine-head-right">
                        {state.enabled ? (
                          <span className="wizard-refine-cost tabular">
                            ok. {Math.round(monthlyPln)} zł/mies.
                          </span>
                        ) : (
                          <span className="wizard-refine-cost c-muted">
                            Wyłączono
                          </span>
                        )}
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => toggleDraftItem(id)}
                        >
                          {state.enabled ? 'Nie mam tego' : 'Przywróć'}
                        </button>
                      </div>
                    </div>

                    {state.enabled && (
                      <>
                        <div className="wizard-refine-controls">
                          <div className="audit-drawer-block">
                            <span className="audit-drawer-label">Typ / wariant</span>
                            <div className="seg-group" role="group" aria-label={`Wariant: ${spec.name}`}>
                              {TIERS.map((tier) => (
                                <button
                                  key={tier}
                                  type="button"
                                  className={`seg-btn ${state.tier === tier ? 'active' : ''}`}
                                  onClick={() =>
                                    updateDraftItem(id, {
                                      tier,
                                      customAnnualKwh: undefined,
                                    })
                                  }
                                >
                                  {spec.tierLabels[tier]}
                                </button>
                              ))}
                            </div>
                          </div>

                          {spec.minUsage !== spec.maxUsage ? (
                            <div className="audit-drawer-block">
                              <span className="audit-drawer-label">
                                Użycie: {spec.unitLabel}
                              </span>
                              <div className="audit-stepper">
                                <button
                                  type="button"
                                  className="audit-stepper-btn"
                                  aria-label={`Zmniejsz ${spec.name}`}
                                  disabled={state.usage <= spec.minUsage}
                                  onClick={() =>
                                    updateDraftItem(id, {
                                      usage: state.usage - spec.stepUsage,
                                      customAnnualKwh: undefined,
                                    })
                                  }
                                >
                                  −
                                </button>
                                <span className="audit-stepper-val tabular">
                                  {formatUsageNumber(state.usage)} {spec.unitLabel.split(' ')[0]}
                                </span>
                                <button
                                  type="button"
                                  className="audit-stepper-btn"
                                  aria-label={`Zwiększ ${spec.name}`}
                                  disabled={state.usage >= spec.maxUsage}
                                  onClick={() =>
                                    updateDraftItem(id, {
                                      usage: state.usage + spec.stepUsage,
                                      customAnnualKwh: undefined,
                                    })
                                  }
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="audit-drawer-block">
                              <span className="audit-drawer-label">
                                Skala: {spec.unitLabel}
                              </span>
                              <span className="audit-drawer-hint">
                                Dobierz wariant obok lub podaj dokładne kWh poniżej.
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="audit-drawer-hint">
                          {spec.tierHint[state.tier]}
                        </div>
                        <div className="wizard-custom-kwh-wrap">
                          <button
                            type="button"
                            className="text-link-btn"
                            onClick={() =>
                              setOpenCustomIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(id)) next.delete(id);
                                else next.add(id);
                                return next;
                              })
                            }
                          >
                            {openCustomIds.has(id) || state.customAnnualKwh !== undefined
                              ? 'Ukryj własne kWh/rok'
                              : 'Znam dokładne kWh/rok (z etykiety)'}
                          </button>
                          {(openCustomIds.has(id) || state.customAnnualKwh !== undefined) && (
                            <div className="wizard-custom-kwh-field">
                              <label
                                htmlFor={`wizard-custom-kwh-${id}`}
                                className="audit-drawer-label"
                              >
                                Własne kWh/rok (10–50 000)
                              </label>
                              <input
                                id={`wizard-custom-kwh-${id}`}
                                className="bills-input audit-custom-kwh tabular"
                                type="number"
                                inputMode="numeric"
                                min="10"
                                max="50000"
                                placeholder={String(annualKwh)}
                                value={
                                  state.customAnnualKwh !== undefined
                                    ? String(state.customAnnualKwh)
                                    : ''
                                }
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  if (raw === '') {
                                    updateDraftItem(id, {
                                      customAnnualKwh: undefined,
                                    });
                                    return;
                                  }
                                  const num = Number(raw);
                                  if (
                                    Number.isFinite(num) &&
                                    num >= 10 &&
                                    num <= 50000
                                  ) {
                                    updateDraftItem(id, {
                                      customAnnualKwh: Math.round(num),
                                    });
                                  }
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            {enabledCount > step3Ids.length && (
              <p className="wizard-more-hint">
                Pozostałe {enabledCount - step3Ids.length} urządzeń przyjęliśmy
                jako typowe średnie — każde z nich dostosujesz na kolejnym
                ekranie (wynik).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Kompaktowy 1-linijkowy podgląd szacunku (stała wysokość w Krokach 1–3) */}
      <div className="wizard-live-strip" aria-live="polite">
        {step === 1 ? (
          <>
            <span>
              Na start dobierzemy <strong>ok. {step1PreviewCount} sprzętów</strong>
            </span>
            <span>Wszystko zmienisz w kolejnym kroku</span>
          </>
        ) : (
          <>
            <span>
              Szacowany rachunek: <strong>ok. {Math.round(estMonthlyTotal).toLocaleString('pl-PL')} zł/mies.</strong>
            </span>
            <span>
              {parsedWizardBillMonthly !== null ? (
                (() => {
                  const diff = Math.round(
                    estMonthlyTotal - parsedWizardBillMonthly,
                  );
                  const diffNote =
                    Math.abs(diff) > 10
                      ? ` (${diff > 0 ? '+' : '−'}${Math.abs(diff)} zł różnicy)`
                      : ' (zgodne)';
                  return `Twoja faktura: ${parsedWizardBillMonthly} zł/mies.${diffNote}`;
                })()
              ) : enabledCount === 0 ? (
                'Zaznacz co najmniej 1 sprzęt'
              ) : (
                `${enabledCount} ${enabledCount === 1 ? 'sprzęt' : enabledCount < 5 ? 'sprzęty' : 'sprzętów'} + opłaty stałe`
              )}
            </span>
          </>
        )}
      </div>

      {/* Przyciski nawigacji w normalnym przepływie dokumentu (zero podwójnego sticky) */}
      <div className="wizard-nav-row">
        <div>
          {step > 1 ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => goToStep((step - 1) as 1 | 2)}
            >
              <ArrowLeftIcon size={14} />
              Wstecz
            </button>
          ) : (
            <span />
          )}
        </div>
        <div>
          {step < 3 ? (
            <button
              type="button"
              className="btn-primary"
              disabled={step === 2 && enabledCount === 0}
              onClick={() => goToStep((step + 1) as 2 | 3)}
            >
              Dalej
              <ArrowRightIcon size={14} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              disabled={enabledCount === 0}
              onClick={() =>
                onComplete(
                  survey,
                  draftItems,
                  parsedWizardBillMonthly !== null
                    ? String(parsedWizardBillMonthly)
                    : '',
                )
              }
            >
              Pokaż mój wynik
              <ArrowRightIcon size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
