'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { LiveCountdown, PolandClockSnapshot } from '@/lib/clock';
import type {
  BillCheckOutput,
  BillProfile,
  BillTariffType,
  HabitLevel,
  OperatorInfo,
  PriceWindow,
} from '@/lib/energy';
import type { LivePseBundle } from '@/lib/pse';
import type { SeoPageConfig } from '@/lib/seo';
import { ArrowRightIcon } from '../../Icons';
import { DynamicOffersComparison } from '../DynamicOffersComparison';
import { FaqSection } from '../FaqSection';
import { LiveClockBadge } from '../LiveClockBadge';
import { NextStepBar } from '../NextStepBar';
import { fmtPln, fmtPolishDateLong, fmtWindow, rangeStyle } from '../formatters';
import type { PriceMode } from '../types';

interface TodayViewProps {
  page: SeoPageConfig;
  bundle: LivePseBundle;
  clock: PolandClockSnapshot;
  countdown: LiveCountdown;
  tomorrowJustPublished: boolean;
  onDismissTomorrowNotice: () => void;
  operator: OperatorInfo;
  statusTier: 'cheap' | 'mid' | 'high' | 'unavailable';
  currentPrice: number | null;
  activeDay: 'today' | 'tomorrow';
  activeDayAvg: number | null;
  activeDayBest3h: PriceWindow | null;
  activeDayWorst3h: PriceWindow | null;
  activeDayBest3Price: number;
  activeDayWorst3Price: number;
  activeDayPeakPremiumPct: number;
  priceMode: PriceMode;
  priceModeLabel: string;
  onResetPriceMode: () => void;
  dayBest3h: PriceWindow | null;
  tomorrowDayBest3h: PriceWindow | null;
  dayBest3Price: number;
  worst3: PriceWindow | null;
  worst3Price: number;
  displayWindowPrice: (w: PriceWindow | null) => number;
  copied: boolean;
  onShare: () => void;
  shareFallbackText: string | null;
  onDismissShareFallback: () => void;
  chartNode: ReactNode;
  monthlyBillPln: number;
  onChangeMonthlyBill: (v: number) => void;
  billProfile: BillProfile;
  onChangeBillProfile: (p: BillProfile) => void;
  currentTariff: BillTariffType;
  onChangeCurrentTariff: (t: BillTariffType) => void;
  habitLevel: HabitLevel;
  onChangeHabitLevel: (h: HabitLevel) => void;
  billCheck: BillCheckOutput;
  totalSampleDays: number;
  onOpenCompare: () => void;
  onOpenPlanner: () => void;
  onOpenBills: () => void;
  onOpenBillsCsv: () => void;
  undoBanner?: ReactNode;
}

export function TodayView({
  page,
  bundle,
  clock,
  countdown,
  tomorrowJustPublished,
  onDismissTomorrowNotice,
  operator,
  statusTier,
  currentPrice,
  activeDay,
  activeDayAvg,
  activeDayBest3h,
  activeDayWorst3h,
  activeDayBest3Price,
  activeDayWorst3Price,
  activeDayPeakPremiumPct,
  priceMode,
  priceModeLabel,
  onResetPriceMode,
  dayBest3h,
  tomorrowDayBest3h,
  dayBest3Price,
  worst3,
  worst3Price,
  displayWindowPrice,
  copied,
  onShare,
  shareFallbackText,
  onDismissShareFallback,
  chartNode,
  monthlyBillPln,
  onChangeMonthlyBill,
  billProfile,
  onChangeBillProfile,
  currentTariff,
  onChangeCurrentTariff,
  habitLevel,
  onChangeHabitLevel,
  billCheck,
  totalSampleDays,
  onOpenCompare,
  onOpenPlanner,
  onOpenBills,
  onOpenBillsCsv,
  undoBanner,
}: TodayViewProps) {
  const [billPeriodMonths, setBillPeriodMonths] = useState<1 | 2>(1);
  const [billInputText, setBillInputText] = useState(String(monthlyBillPln));

  useEffect(() => {
    setBillInputText(String(monthlyBillPln * billPeriodMonths));
  }, [monthlyBillPln, billPeriodMonths]);

  const minInput = 50 * billPeriodMonths;
  const maxInput = 5000 * billPeriodMonths;
  const sliderMin = 50 * billPeriodMonths;
  const sliderMax = 1500 * billPeriodMonths;
  const sliderStep = 10 * billPeriodMonths;
  const displayedBillVal = monthlyBillPln * billPeriodMonths;
  const sliderClampedVal = Math.min(sliderMax, Math.max(sliderMin, displayedBillVal));

  const parsedBillInput = Number(billInputText);
  const billInputError =
    billInputText.trim() !== '' &&
    (!Number.isFinite(parsedBillInput) ||
      parsedBillInput < minInput ||
      parsedBillInput > maxInput)
      ? `Wpisz kwotę od ${minInput} do ${maxInput.toLocaleString('pl-PL')} zł.`
      : null;

  const fixedSharePct = Math.min(
    100,
    Math.round(
      (billCheck.estimatedFixedMonthlyPln / Math.max(1, monthlyBillPln)) * 100,
    ),
  );
  const variablePartMonthlyPln = Math.max(
    0,
    Math.round(monthlyBillPln - billCheck.estimatedFixedMonthlyPln),
  );

  const verdictSquareClass =
    statusTier === 'cheap'
      ? 'cheap'
      : statusTier === 'high'
        ? 'peak'
        : statusTier === 'mid'
          ? 'mid'
          : 'neutral';

  const verdictSentence =
    statusTier === 'cheap'
      ? 'Teraz jest tanio — dobry moment na pralkę, zmywarkę i piekarnik (dotyczy taryfy dynamicznej i PV; w stałej G11 godzina nie zmienia ceny).'
      : statusTier === 'high'
        ? 'Teraz jest drogo — w taryfie dynamicznej odłóż pralkę, suszarkę i piekarnik (w stałej G11 godzina nie zmienia ceny).'
        : statusTier === 'mid'
          ? 'Cena zbliżona do średniej dnia — bez pośpiechu ze sprzętami (w stałej G11 godzina nie zmienia ceny).'
          : 'Brak aktualnych danych godzinowych z PSE.';

  const cheapWindowDisplay = dayBest3h
    ? fmtWindow(dayBest3h)
    : tomorrowDayBest3h
      ? `Jutro ${fmtWindow(tomorrowDayBest3h)}`
      : 'po 14:30';
  const cheapPriceDisplay = dayBest3h
    ? fmtPln(dayBest3Price)
    : tomorrowDayBest3h
      ? fmtPln(displayWindowPrice(tomorrowDayBest3h))
      : '—';

  return (
    <>
      <header className="hero-header hero-header--compact">
        <div className="hero-eyebrow">
          GIEŁDA PSE · {fmtPolishDateLong(bundle.today.date)}
          {bundle.today.stale ? ' · DANE Z POPRZEDNIEGO DNIA' : ''}
        </div>
        <h1>{page.defaultTab === 'today' ? page.h1 : 'Ceny prądu na dziś i jutro'}</h1>

        <div className="today-hero-grid">
          <div>
            <div className="kpi-value">
              {currentPrice !== null ? (
                <>
                  {fmtPln(currentPrice)}
                  <span className="kpi-unit">/kWh</span>
                </>
              ) : (
                'Brak danych'
              )}
            </div>
            <LiveClockBadge
              clock={clock}
              countdown={countdown}
              statusClass={verdictSquareClass}
            />
            {priceMode !== 'full' && (
              <div className="hero-price-mode-bar" role="status">
                <span>Tryb wykresu: {priceModeLabel}</span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onResetPriceMode}
                >
                  Pokaż pełną cenę
                </button>
              </div>
            )}
            <p className="today-kpi-verdict">
              <span>{verdictSentence}</span>
            </p>
            {tomorrowJustPublished && (
              <div className="undo-banner" role="status">
                <span>Pojawiły się ceny PSE na jutro.</span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onDismissTomorrowNotice}
                >
                  Zamknij
                </button>
              </div>
            )}
          </div>

          <div>
            <div className="today-windows-table">
              <div className="today-window-row">
                <span className="today-window-label">Najtaniej w dzień (07–22)</span>
                <span className="today-window-time">{cheapWindowDisplay}</span>
                <span className="today-window-price c-green tabular">
                  {cheapPriceDisplay}
                </span>
              </div>
              <div className="today-window-row">
                <span className="today-window-label">Najdrożej (unikaj)</span>
                <span className="today-window-time">{fmtWindow(worst3)}</span>
                <span className="today-window-price c-red tabular">
                  {worst3 ? fmtPln(worst3Price) : '—'}
                </span>
              </div>
            </div>
            <div className="today-windows-foot">
              <button
                type="button"
                className="text-link-btn"
                onClick={onShare}
                disabled={!dayBest3h && !tomorrowDayBest3h && !worst3}
              >
                {copied ? 'Skopiowano' : 'Udostępnij'}
                {!copied && <ArrowRightIcon size={14} />}
              </button>
            </div>
            {shareFallbackText && (
              <div className="share-fallback-box" role="status">
                <span className="share-fallback-label">
                  Schowek niedostępny — zaznacz i skopiuj tekst:
                </span>
                <input
                  type="text"
                  readOnly
                  className="text-input mono share-fallback-input"
                  aria-label="Tekst z cenami prądu do skopiowania"
                  value={shareFallbackText}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <div className="share-fallback-foot">
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={onDismissShareFallback}
                  >
                    Zamknij
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {undoBanner}

      {chartNode}

      <div className="chart-summary-strip tabular" aria-label="Podsumowanie dnia">
        <span>
          Średnia dnia ({activeDay === 'today' ? 'dziś' : 'jutro'}):{' '}
          <strong>
            {activeDayAvg !== null ? `${fmtPln(activeDayAvg)}/kWh` : '—'}
          </strong>
        </span>
        <span>
          Rozpiętość (dzień → szczyt):{' '}
          <strong>
            {activeDayBest3h && activeDayWorst3h
              ? `${fmtPln(activeDayWorst3Price - activeDayBest3Price)}/kWh`
              : '—'}
          </strong>
          {activeDayPeakPremiumPct > 0 ? ` (+${activeDayPeakPremiumPct}%)` : ''}
        </span>
      </div>
      <p className="calc-forecast-hint">
        Źródło: notowania 15-min PSE (RCE — publiczne przybliżenie cen giełdy
        TGE RDN dla umów dynamicznych). W trybie „Pełna cena” doliczamy przesył{' '}
        {operator.name}.
      </p>

      <section className="section-rule-tight" aria-label="Kalkulator oszczędności i warunki zmiany taryfy">
        <div className="split-grid">
          <div className="split-col-left">
            <h2 className="col-heading">
              Czy zmiana taryfy się u Ciebie opłaca?
            </h2>
            <p className="today-g11-note">
              {currentTariff === 'G11'
                ? `W zwykłej taryfie G11 godzina włączenia sprzętu nie zmienia rachunku (${operator.name}).`
                : `Porównujemy Twoją obecną taryfę (${currentTariff === 'dynamic' ? 'dynamiczną' : currentTariff}) z pozostałymi taryfami w ${operator.name}.`}
            </p>

            <div className="field">
              <div className="today-bill-head">
                <label htmlFor="bill-range" className="field-label" style={{ marginBottom: 0 }}>
                  {billPeriodMonths === 1
                    ? 'Ile płacisz miesięcznie?'
                    : 'Ile płacisz na fakturze (za 2 mies.)?'}
                </label>
                <div className="today-bill-controls">
                  <div
                    className="seg-group today-period-seg"
                    role="group"
                    aria-label="Okres rachunku"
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
                  <div className="bill-inline-input-wrap">
                    <input
                      id="bill-number"
                      className="bills-input bill-inline-number tabular"
                      type="number"
                      inputMode="numeric"
                      min={minInput}
                      max={maxInput}
                      step={sliderStep}
                      aria-label={
                        billPeriodMonths === 1
                          ? 'Miesięczny rachunek w złotych'
                          : 'Rachunek za 2 miesiące w złotych'
                      }
                      aria-invalid={Boolean(billInputError) || undefined}
                      value={billInputText}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setBillInputText(raw);
                        const num = Number(raw);
                        if (
                          raw.trim() !== '' &&
                          Number.isFinite(num) &&
                          num >= minInput &&
                          num <= maxInput
                        ) {
                          onChangeMonthlyBill(Math.round(num / billPeriodMonths));
                        }
                      }}
                      onBlur={() => {
                        const num = Number(billInputText);
                        if (
                          !Number.isFinite(num) ||
                          num < minInput ||
                          num > maxInput
                        ) {
                          setBillInputText(String(displayedBillVal));
                        }
                      }}
                    />
                    <span className="bill-inline-unit">
                      {billPeriodMonths === 1 ? 'zł/mies.' : 'zł / 2 m.'}
                    </span>
                  </div>
                </div>
              </div>
              <input
                id="bill-range"
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={sliderStep}
                value={sliderClampedVal}
                style={rangeStyle(sliderClampedVal, sliderMin, sliderMax)}
                onChange={(e) =>
                  onChangeMonthlyBill(
                    Math.round(Number(e.target.value) / billPeriodMonths),
                  )
                }
              />
              {billPeriodMonths === 2 && !billInputError && (
                <p className="today-bill-equiv tabular">
                  = ok. {monthlyBillPln.toLocaleString('pl-PL')} zł/mies.
                </p>
              )}
              {billInputError && (
                <p className="field-error-note" role="alert">
                  {billInputError}
                </p>
              )}
              <p className="calc-forecast-hint">
                Masz faktury prognozowane? Wpisz średnią z rozliczenia rocznego
                albo sprawdź realne kWh z licznika w zakładce Rachunki.
              </p>
            </div>

            <div className="calc-field-row">
              <span className="calc-inline-label">Rodzaj lokalu</span>
              <div
                className="seg-group seg-group-4"
                role="group"
                aria-label="Rodzaj lokalu"
              >
                <button
                  type="button"
                  className={`seg-btn ${billProfile === 'flat' ? 'active' : ''}`}
                  onClick={() => onChangeBillProfile('flat')}
                >
                  Mieszkanie
                </button>
                <button
                  type="button"
                  className={`seg-btn ${billProfile === 'standard' ? 'active' : ''}`}
                  onClick={() => onChangeBillProfile('standard')}
                >
                  Dom
                </button>
                <button
                  type="button"
                  className={`seg-btn ${billProfile === 'pv' ? 'active' : ''}`}
                  onClick={() => onChangeBillProfile('pv')}
                >
                  Dom z PV
                </button>
                <button
                  type="button"
                  className={`seg-btn ${billProfile === 'heat_ev' ? 'active' : ''}`}
                  onClick={() => onChangeBillProfile('heat_ev')}
                >
                  Pompa / auto
                </button>
              </div>
            </div>

            <div className="calc-field-row">
              <label htmlFor="today-tariff-select" className="calc-inline-label">
                Obecna taryfa
              </label>
              <select
                id="today-tariff-select"
                value={currentTariff}
                onChange={(e) =>
                  onChangeCurrentTariff(e.target.value as BillTariffType)
                }
              >
                <option value="G11">G11 — stała cena całą dobę</option>
                <option value="G12">G12 — taniej w nocy i 13–15</option>
                <option value="G12w">
                  G12w — taniej w nocy, 13–15 i w weekendy
                </option>
                <option value="dynamic">
                  Dynamiczna — ceny co godzinę
                </option>
              </select>
            </div>

            <div className="habit-field">
              <span className="calc-inline-label">
                Jak bardzo będziesz pilnować godzin?
              </span>
              <div
                className="seg-group"
                role="group"
                aria-label="Dyscyplina korzystania z tańszych godzin"
              >
                <button
                  type="button"
                  className={`seg-btn ${habitLevel === 'none' ? 'active' : ''}`}
                  onClick={() => onChangeHabitLevel('none')}
                >
                  Nie pilnuję
                </button>
                <button
                  type="button"
                  className={`seg-btn ${habitLevel === 'moderate' ? 'active' : ''}`}
                  onClick={() => onChangeHabitLevel('moderate')}
                >
                  Weekendy i timer
                </button>
                <button
                  type="button"
                  className={`seg-btn ${habitLevel === 'automated' ? 'active' : ''}`}
                  onClick={() => onChangeHabitLevel('automated')}
                >
                  Automatyka / EV
                </button>
              </div>
            </div>

            <div
              className={`verdict-strip ${billCheck.worthSwitching ? 'is-save' : ''}`}
            >
              <div className="verdict-strip-head">
                <span className="verdict-strip-kicker">
                  <span
                    className={`status-sq ${billCheck.worthSwitching ? 'cheap' : 'neutral'}`}
                    aria-hidden="true"
                  />
                  {billCheck.worthSwitching
                    ? 'Szacowane oszczędności'
                    : 'Werdykt wstępny'}
                </span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onOpenCompare}
                >
                  Porównaj z G11
                  <ArrowRightIcon size={14} />
                </button>
              </div>

              <div className="verdict-strip-val tabular">
                {billCheck.worthSwitching ? (
                  <>
                    {billCheck.verdictTitle}
                    <div className="verdict-strip-range">
                      Widełki: {billCheck.conservativeSavingsPln.toLocaleString('pl-PL')}–
                      {billCheck.optimisticSavingsPln.toLocaleString('pl-PL')} zł/rok
                    </div>
                  </>
                ) : (
                  billCheck.verdictTitle
                )}
              </div>

              <p className="verdict-strip-note">
                {monthlyBillPln <= 100 ? (
                  <>
                    Z rachunku {monthlyBillPln} zł/mies. ok.{' '}
                    {Math.round(billCheck.estimatedFixedMonthlyPln)} zł (
                    {fixedSharePct}%) to stałe opłaty za licznik i sieć — zmiana
                    taryfy działa tylko na pozostałe ok. {variablePartMonthlyPln}{' '}
                    zł (ok. {billCheck.estimatedKwh.toLocaleString('pl-PL')}{' '}
                    kWh/rok). {billCheck.verdictNote}
                  </>
                ) : (
                  <>
                    {billCheck.verdictNote} Szacunek dla ok.{' '}
                    {billCheck.estimatedKwh.toLocaleString('pl-PL')} kWh/rok po
                    odjęciu ok.{' '}
                    {billCheck.estimatedFixedMonthlyPln.toFixed(0)} zł/mies.
                    opłat stałych (dane z {totalSampleDays} dni).
                  </>
                )}
              </p>

              {billCheck.slipScenarioLabel && (
                <div className="risk-stress-row">
                  <div className="risk-stress-head">
                    <span className="risk-stress-title">
                      A co jeśli odpuścisz pilnowanie godzin?
                    </span>
                    {billCheck.breakEvenOffPeakPct !== undefined && (
                      <span className="tabular">
                        Próg zera G12/G12w:{' '}
                        {billCheck.breakEvenOffPeakPct
                          .toFixed(1)
                          .replace('.', ',')}
                        % tanich godz.
                      </span>
                    )}
                  </div>
                  <div className="tabular">
                    {billCheck.slipScenarioLabel}
                  </div>
                  <div className="risk-stress-foot">
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={onOpenBillsCsv}
                    >
                      Sprawdź swój realny nawyk na CSV z licznika
                      <ArrowRightIcon size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="split-col-right">
            <h2 className="col-heading">
              Zanim zmienisz taryfę — sprawdź 3 rzeczy
            </h2>

            <div className="qualify-stack">
              <div className="qualify-item">
                <span className="qualify-num">01</span>
                <strong>Licznik zdalnego odczytu (LZO)</strong>
                Potrzebny do taryfy dynamicznej — sprawdzisz to na obudowie
                licznika lub na koncie u sprzedawcy (eBOK). Bez niego możesz
                wybrać G12 lub G12w.
              </div>
              <div className="qualify-item">
                <span className="qualify-num">02</span>
                <strong>Zmiana raz na 12 miesięcy</strong>
                Bezpłatna zmiana grupy taryfowej przysługuje raz na rok —
                decyzję oprzyj na całym roku zużycia, a nie jednym rachunku.
              </div>
              <div className="qualify-item">
                <span className="qualify-num">03</span>
                <strong>Wynajem mieszkania</strong>
                Przy najmie zmiana taryfy lub wymiana licznika wymaga zgody
                właściciela albo przepisania umowy na Ciebie.
              </div>
              <div className="qualify-item">
                <span className="qualify-num">04</span>
                <strong>Ryzyko straty przy braku dyscypliny</strong>
                W G12/G12w każda kWh w drogiej strefie kosztuje ok. +20 gr
                więcej niż w G11, a taryfa dynamiczna zimą osiąga wysokie
                szczyty wieczorne. Jeśli nie masz pewności, że utrzymasz
                nawyk przez cały rok — zostań przy G11.
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicOffersComparison
        annualGridKwh={Math.max(500, billCheck.estimatedKwh)}
        operatorId={operator.id}
        operatorName={operator.name}
        scope="local"
        title={`Opcje taryfy dynamicznej w sieci ${operator.name}`}
        baselineDynamicAnnualPln={billCheck.estimatedDynamicAnnualPln}
        baselineG11AnnualPln={billCheck.estimatedG11AnnualPln}
        collapsible={true}
        defaultExpanded={false}
        showDedicatedPageLink={true}
      />

      <NextStepBar
        title="Nie wiesz, które sprzęty nabijają Twój rachunek?"
        description="Krótka, 3-krokowa ankieta rozbije rachunek na urządzenia i podpowie, kiedy je włączać."
        primaryLabel="Sprawdź swoje urządzenia (60 s)"
        onPrimary={onOpenPlanner}
        secondaryLabel="Wpisz swoje faktury"
        onSecondary={onOpenBills}
      />

      <FaqSection />
    </>
  );
}
