'use client';

import type { ReactNode } from 'react';
import {
  OPERATORS,
  type BessArbitrageOutput,
  type HabitLevel,
  type OperatorInfo,
  type OperatorId,
  type SeasonalSavingsOutput,
  type SolarWindowStats,
} from '@/lib/energy';
import type { SeoPageConfig } from '@/lib/seo';
import { PrinterIcon } from '../../Icons';
import { DynamicOffersComparison } from '../DynamicOffersComparison';
import { NextStepBar } from '../NextStepBar';
import { fmtDeltaPln, fmtPln, rangeStyle } from '../formatters';

interface PvBessViewProps {
  page: SeoPageConfig;
  mobileSubtabSwitch: ReactNode;
  operatorId: OperatorId;
  operator: OperatorInfo;
  onSelectOperator: (op: OperatorId, note?: string) => void;
  solarStats: SolarWindowStats | null;
  bessTodayCheck: BessArbitrageOutput;
  preset: 'flat' | 'house' | 'bess' | 'ev' | 'custom';
  onApplyPreset: (next: 'flat' | 'house' | 'bess' | 'ev') => void;
  undoBanner?: ReactNode;
  houseKwh: number;
  onChangeHouseKwh: (v: number) => void;
  pvKwp: number;
  onChangePvKwp: (v: number) => void;
  bessKwh: number;
  onChangeBessKwh: (v: number) => void;
  bessCostPln: number;
  onChangeBessCostPln: (v: number) => void;
  evKmPerYear: number;
  onChangeEvKmPerYear: (v: number) => void;
  habitLevel: HabitLevel;
  onChangeHabitLevel: (h: HabitLevel) => void;
  savings: SeasonalSavingsOutput;
  totalSampleDays: number;
  onOpenEv: () => void;
  onOpenBills: () => void;
}

export function PvBessView({
  page,
  mobileSubtabSwitch,
  operatorId,
  operator,
  onSelectOperator,
  solarStats,
  bessTodayCheck,
  preset,
  onApplyPreset,
  undoBanner,
  houseKwh,
  onChangeHouseKwh,
  pvKwp,
  onChangePvKwp,
  bessKwh,
  onChangeBessKwh,
  bessCostPln,
  onChangeBessCostPln,
  evKmPerYear,
  onChangeEvKmPerYear,
  habitLevel,
  onChangeHabitLevel,
  savings,
  totalSampleDays,
  onOpenEv,
  onOpenBills,
}: PvBessViewProps) {
  const compareRows = [
    { id: 'G11', label: 'Tradycyjna taryfa G11 (stała)', cost: savings.costG11, isBaseline: true },
    { id: 'G12', label: 'Taryfa G12 (noce i 13:00–15:00)', cost: savings.costG12, isBaseline: false },
    { id: 'G12w', label: 'Taryfa G12w (noce, weekendy i święta)', cost: savings.costG12w, isBaseline: false },
    { id: 'dynamic', label: 'Taryfa dynamiczna (bez magazynu)', cost: savings.costDynamicNoBess, isBaseline: false },
    { id: 'dynamic_bess', label: 'Taryfa dynamiczna + Magazyn energii', cost: savings.costDynamicWithBess, isBaseline: false },
  ];
  const minCompareCost = Math.min(...compareRows.map((r) => r.cost));
  const maxBill = Math.max(...compareRows.map((r) => r.cost), 1);
  const maxAbsSeasonal = Math.max(
    ...savings.monthlyBreakdown.map((m) => Math.abs(m.savingsPln)),
    10,
  );

  return (
    <>
      {mobileSubtabSwitch}
      <header className="hero-header">
        <div className="hero-eyebrow">
          FOTOWOLTAIKA I MAGAZYN ENERGII · {operator.name}
        </div>
        <h1>
          {page.defaultTab === 'bess_pv'
            ? page.h1
            : 'Fotowoltaika i kalkulator magazynu energii'}
        </h1>
        <p className="hero-subtitle">
          Ile dziś płacą za prąd ze słońca (10:00–16:00), czy opłaca się ładować
          magazyn z sieci i porównanie roczne taryf.
        </p>
      </header>

      <section className="section-rule">
        <div className="split-grid">
          <div className="split-col-left">
            <h2 className="col-heading">
              Fotowoltaika — sprzedaż nadwyżek (net-billing)
            </h2>
            <p className="section-sub">
              Stawki godzinowe RCE netto w godz. 10:00–16:00 (ceny ujemne są
              obcinane do 0,00 zł zgodnie z ustawą; depozyt prosumencki ×1,23).
            </p>
            {solarStats ? (
              <>
                <div className="sub-metrics-grid">
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Średnia sprzedaż</div>
                    <div className="sub-metric-val tabular">
                      {fmtPln(solarStats.netBillingAvgSellNetto)} / kWh
                    </div>
                  </div>
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Minimum w południe</div>
                    <div className="sub-metric-val tabular">
                      {fmtPln(solarStats.minNettoKwh)} / kWh
                    </div>
                  </div>
                </div>
                <div
                  className={`accent-note ${solarStats.hasNegativeOrZero ? 'warn' : 'ok'}`}
                  style={{ marginTop: '1.25rem' }}
                >
                  {solarStats.hasNegativeOrZero
                    ? `Ceny ujemne lub bliskie zera w godz.: ${solarStats.lowPriceHours
                        .map((h) => `${String(h).padStart(2, '0')}:00`)
                        .join(', ')}. Lepiej zużyć prąd na miejscu.`
                    : 'Dzisiaj brak godzin z ceną ujemną lub zerową — sprzedaż nadwyżek z PV jest dodatnia.'}
                </div>
              </>
            ) : (
              <div className="accent-note" style={{ marginTop: '1rem' }}>
                Brak danych godzinowych na dzisiaj.
              </div>
            )}

            <div className="accent-note warn" style={{ marginTop: '1rem' }}>
              <strong>Masz fotowoltaikę sprzed 1 kwietnia 2022 r.?</strong> W
              starym systemie opustów (net-metering 0,8/0,7) nie przechodź na
              taryfę dynamiczną ani net-billing bez osobnej analizy — zmiana
              jest nieodwracalna i w większości domów powoduje trwałą stratę.
            </div>
          </div>

          <div className="split-col-right">
            <h2 className="col-heading">
              Czy dziś ładować magazyn z sieci? (arbitraż BESS)
            </h2>
            {bessKwh <= 0 ? (
              <div className="accent-note" style={{ marginTop: '1rem' }}>
                Ustaw pojemność magazynu powyżej 0 kWh w kalkulatorze poniżej,
                aby sprawdzić dzisiejszy próg opłacalności cyklu z sieci.
              </div>
            ) : (
              <>
                <p className="section-sub">
                  Dla magazynu {bessKwh} kWh: sprawność oddawania prądu (
                  {bessTodayCheck.rtePct}% AC–DC–AC), przesył od strat (~
                  {fmtPln(bessTodayCheck.gridLossCostPerKwh)}/kWh) i zużywanie
                  baterii (LFP).
                </p>
                <div
                  className={`verdict-strip ${bessTodayCheck.profitableToChargeFromGrid ? 'is-save' : ''}`}
                  style={{ marginTop: '1.25rem' }}
                >
                  <div className="verdict-strip-val">
                    {bessTodayCheck.verdictTitle}
                  </div>
                  <p className="verdict-strip-note">{bessTodayCheck.verdictNote}</p>
                </div>
                <div className="sub-metrics-grid">
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Zużywanie baterii (LFP)</div>
                    <div className="sub-metric-val tabular">
                      ~{fmtPln(bessTodayCheck.degradationPerKwh)} / kWh
                    </div>
                  </div>
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Potrzebna różnica cen</div>
                    <div className="sub-metric-val tabular">
                      min. {fmtPln(bessTodayCheck.breakEvenSpreadPln)} / kWh
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section id="kalkulator" className="section-rule">
        {undoBanner}
        <div className="section-head-row">
          <div>
            <h2 className="section-heading">
              Kalkulator oszczędności dla Twojego domu
            </h2>
            <p className="section-sub">
              Symulacja na podstawie {totalSampleDays} dób z 12 mies. PSE oraz
              polskiej sezonowości PV.
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => window.print()}
          >
            <PrinterIcon size={15} />
            Drukuj / PDF
          </button>
        </div>

        <div className="preset-grid">
          <button
            type="button"
            className={`preset-btn ${preset === 'flat' ? 'active' : ''}`}
            onClick={() => onApplyPreset('flat')}
          >
            <div className="preset-title">Mieszkanie</div>
            <div className="preset-sub">1 800 kWh, bez PV</div>
          </button>
          <button
            type="button"
            className={`preset-btn ${preset === 'house' ? 'active' : ''}`}
            onClick={() => onApplyPreset('house')}
          >
            <div className="preset-title">Dom z PV 6 kWp</div>
            <div className="preset-sub">4 500 kWh + 10 kWh</div>
          </button>
          <button
            type="button"
            className={`preset-btn ${preset === 'bess' ? 'active' : ''}`}
            onClick={() => onApplyPreset('bess')}
          >
            <div className="preset-title">Duży dom + PV 8 kWp</div>
            <div className="preset-sub">6 500 kWh + 15 kWh</div>
          </button>
          <button
            type="button"
            className={`preset-btn ${preset === 'ev' ? 'active' : ''}`}
            onClick={() => onApplyPreset('ev')}
          >
            <div className="preset-title">Dom + PV + Auto EV</div>
            <div className="preset-sub">5 000 kWh + 20 tys. km</div>
          </button>
        </div>

        <div className="split-grid">
          <div className="split-col-left">
            <h3 className="calc-group-title">I. Twój dom i zużycie</h3>

            <div className="field">
              <label htmlFor="calc-operator" className="step-label">
                <span>1. Operator sieci (OSD)</span>
              </label>
              <select
                id="calc-operator"
                value={operatorId}
                onChange={(e) => onSelectOperator(e.target.value as OperatorId)}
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
                <label htmlFor="calc-kwh">2. Roczne zużycie domu</label>
                <span className="val tabular">
                  {houseKwh.toLocaleString('pl-PL')} kWh
                </span>
              </div>
              <input
                id="calc-kwh"
                type="range"
                min={500}
                max={15000}
                step={100}
                value={houseKwh}
                style={rangeStyle(houseKwh, 500, 15000)}
                onChange={(e) => onChangeHouseKwh(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <div className="step-label">
                <label htmlFor="calc-ev">3. Auto EV — przebieg roczny</label>
                <span className="val tabular">
                  {evKmPerYear.toLocaleString('pl-PL')} km
                </span>
              </div>
              <input
                id="calc-ev"
                type="range"
                min={0}
                max={40000}
                step={1000}
                value={evKmPerYear}
                style={rangeStyle(evKmPerYear, 0, 40000)}
                onChange={(e) => onChangeEvKmPerYear(Number(e.target.value))}
              />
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

            <h3 className="calc-group-title calc-group-spaced">
              II. Fotowoltaika i magazyn energii
            </h3>

            <div className="field">
              <div className="step-label">
                <label htmlFor="calc-pv">4. Moc fotowoltaiki (kWp)</label>
                <span className="val tabular">{pvKwp} kWp</span>
              </div>
              <input
                id="calc-pv"
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={pvKwp}
                style={rangeStyle(pvKwp, 0, 15)}
                onChange={(e) => onChangePvKwp(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <div className="step-label">
                <label htmlFor="calc-bess">
                  5. Pojemność magazynu energii (kWh)
                </label>
                <span className="val tabular">{bessKwh} kWh</span>
              </div>
              <input
                id="calc-bess"
                type="range"
                min={0}
                max={30}
                step={2.5}
                value={bessKwh}
                style={rangeStyle(bessKwh, 0, 30)}
                onChange={(e) => onChangeBessKwh(Number(e.target.value))}
              />
            </div>

            {bessKwh > 0 ? (
              <div className="field">
                <div className="step-label">
                  <label htmlFor="calc-bess-cost">
                    6. Koszt magazynu (po dotacji)
                  </label>
                  <span className="val tabular">
                    {bessCostPln.toLocaleString('pl-PL')} zł
                  </span>
                </div>
                <input
                  id="calc-bess-cost"
                  type="range"
                  min={5000}
                  max={50000}
                  step={1000}
                  value={bessCostPln}
                  style={rangeStyle(bessCostPln, 5000, 50000)}
                  onChange={(e) => onChangeBessCostPln(Number(e.target.value))}
                />
              </div>
            ) : (
              <p className="section-sub">
                Magazyn wyłączony (0 kWh) — zwiększ pojemność powyżej, aby
                podać koszt i policzyć zwrot.
              </p>
            )}
          </div>

          <div className="split-col-right">
            <div className="scenario-grid" role="group" aria-label="Scenariusze oszczędności">
              <div className="scenario-item">
                <div className="scenario-label">Bez pilnowania</div>
                <div className="scenario-sub">ryzyko vs G11</div>
                <div
                  className={`scenario-val tabular ${
                    savings.noDisciplineAnnualSavingsPln < 0 ? 'c-red' : 'c-green'
                  }`}
                >
                  {savings.noDisciplineAnnualSavingsPln > 0
                    ? `+${savings.noDisciplineAnnualSavingsPln.toLocaleString('pl-PL')} zł`
                    : savings.noDisciplineAnnualSavingsPln < 0
                      ? `−${Math.abs(savings.noDisciplineAnnualSavingsPln).toLocaleString('pl-PL')} zł`
                      : '0 zł'}
                </div>
              </div>
              <div className="scenario-item is-base">
                <div className="scenario-label">Bazowy</div>
                <div className="scenario-sub">{totalSampleDays} dób PSE</div>
                <div className="scenario-val tabular">
                  {savings.baseAnnualSavingsPln >= 0 ? '+' : ''}
                  {savings.baseAnnualSavingsPln.toLocaleString('pl-PL')} zł
                </div>
              </div>
              <div className="scenario-item">
                <div className="scenario-label">Aktywny</div>
                <div className="scenario-sub">automatyczne sterowanie (EMS)</div>
                <div className="scenario-val tabular">
                  {savings.optimisticAnnualSavingsPln >= 0 ? '+' : ''}
                  {savings.optimisticAnnualSavingsPln.toLocaleString('pl-PL')} zł
                </div>
              </div>
            </div>

            <div className="compare-bars">
              {compareRows.map((row) => {
                const isWinner = row.cost === minCompareCost;
                const delta = row.cost - savings.costG11;
                const fillClass = isWinner
                  ? 'compare-fill--best'
                  : row.isBaseline
                    ? 'compare-fill--baseline'
                    : row.id === 'dynamic'
                      ? 'compare-fill--primary'
                      : 'compare-fill--neutral';
                return (
                  <div key={row.id}>
                    <div className="compare-row-head tabular">
                      <span className="compare-row-label">
                        <span>{row.label}</span>
                        {isWinner && <span className="winner-tag">Najtańsza</span>}
                      </span>
                      <span className="compare-row-values">
                        <span className="compare-delta">{fmtDeltaPln(delta)}</span>
                        <strong className={isWinner ? 'c-green' : ''}>
                          {row.cost.toLocaleString('pl-PL')} zł/rok
                        </strong>
                      </span>
                    </div>
                    <div className="compare-track">
                      <div
                        className={`compare-fill ${fillClass}`}
                        style={{
                          width: `${Math.round((row.cost / maxBill) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="sub-metrics-grid">
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">
                  Zwrot magazynu (własny prąd PV + tanie ładowanie)
                </div>
                <div className="sub-metric-val tabular">
                  {savings.bessPaybackYears !== null
                    ? `ok. ${savings.bessPaybackYears} lat (${savings.annualBessArbitrage.toLocaleString('pl-PL')} zł/rok)`
                    : 'Ustaw magazyn > 0 kWh'}
                </div>
              </div>
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">
                  Koszt 100 km autem EV (tanie okno)
                </div>
                <div className="sub-metric-val tabular c-primary">
                  {fmtPln(savings.evCostPer100Km)} (benzyna ~50 zł)
                </div>
              </div>
            </div>

            {savings.bessLongPaybackWarning && (
              <div className="accent-note warn" style={{ marginTop: '1rem' }}>
                <strong>Długi okres zwrotu ({savings.bessPaybackYears} lat):</strong>{' '}
                zwrot powyżej 10 lat zbliża się do typowej gwarancji ogniw lub
                falownika. Przed inwestycją sprawdź wariant mniejszego magazynu
                lub dopłaty.
              </div>
            )}

            <div className="seasonal-box">
              <div className="seasonal-head">
                <span>Rozkład oszczędności w 12 miesiącach</span>
                <span className="mono">
                  {savings.baseAnnualSavingsPln >= 0 ? '+' : ''}
                  {savings.baseAnnualSavingsPln.toLocaleString('pl-PL')} zł
                </span>
              </div>

              <div className="seasonal-bars">
                {savings.monthlyBreakdown.map((m) => {
                  const hPct = Math.max(
                    6,
                    Math.round((Math.abs(m.savingsPln) / maxAbsSeasonal) * 100),
                  );
                  const pos = m.savingsPln >= 0;
                  return (
                    <div
                      key={m.month}
                      className="seasonal-col"
                      title={`${m.label}: ${pos ? '+' : ''}${m.savingsPln} zł (PV: ${m.pvKwh} kWh)`}
                    >
                      <div className={`seasonal-val-top ${pos ? 'c-green' : ''}`}>
                        {pos ? `+${m.savingsPln}` : ''}
                      </div>
                      <div className="seasonal-diverging">
                        <div className="seasonal-pos-zone">
                          {pos && (
                            <div
                              className="seasonal-fill pos"
                              style={{ height: `${hPct}%` }}
                            />
                          )}
                        </div>
                        <div className="seasonal-neg-zone">
                          {!pos && (
                            <div
                              className="seasonal-fill neg"
                              style={{ height: `${hPct}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <div className={`seasonal-val-bot ${!pos ? 'c-red' : ''}`}>
                        {!pos ? `−${Math.abs(m.savingsPln)}` : ''}
                      </div>
                      <div className="seasonal-lbl">{m.label}</div>
                    </div>
                  );
                })}
              </div>

              <div className="seasonal-list-mobile">
                {savings.monthlyBreakdown.map((m) => {
                  const wPct = Math.max(
                    4,
                    Math.round((Math.abs(m.savingsPln) / maxAbsSeasonal) * 100),
                  );
                  const pos = m.savingsPln >= 0;
                  return (
                    <div key={m.month} className="seasonal-row tabular">
                      <span className="seasonal-row-lbl">{m.label}</span>
                      <div className="seasonal-row-track">
                        <div className="seasonal-row-neg">
                          {!pos && (
                            <div
                              className="seasonal-row-fill-neg"
                              style={{ width: `${wPct}%` }}
                            />
                          )}
                        </div>
                        <div className="seasonal-row-pos">
                          {pos && (
                            <div
                              className="seasonal-row-fill-pos"
                              style={{ width: `${wPct}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <span
                        className={`seasonal-row-val ${pos ? 'c-green' : 'c-red'}`}
                      >
                        {pos ? `+${m.savingsPln}` : `−${Math.abs(m.savingsPln)}`} zł
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="accent-note" style={{ marginTop: '1.5rem' }}>
              <strong>Nota metodologiczna:</strong> Przedstawione kwoty stanowią
              symulację historyczną na podstawie {totalSampleDays} dób z 12 mies.
              PSE i nie stanowią gwarancji przyszłych oszczędności.
            </div>

            <details className="method-details">
              <summary>Jak to policzyliśmy? (Założenia i metodologia)</summary>
              <div className="method-body">
                <div>
                  • <strong>Stawki rynkowe:</strong> {totalSampleDays} dób PSE
                  (RCE jako publiczne przybliżenie giełdy TGE RDN Fixing I),
                  +23% VAT i rynkowa marża sprzedawcy 0,10 zł/kWh brutto.
                </div>
                <div>
                  • <strong>Dystrybucja i opłaty stałe:</strong> {operator.name}{' '}
                  ({fmtPln(operator.distFeeBrutto)}/kWh), baza G11 (
                  {fmtPln(operator.g11EnergyBrutto)}/kWh), opłaty stałe ok.{' '}
                  {Math.round(savings.fixedAnnualPln / 12)} zł/mies.
                </div>
                <div>
                  • <strong>Fotowoltaika i magazyn (PV / BESS):</strong> 950
                  kWh/kWp rocznie, depozyt prosumencki ×1,23 rozliczający
                  wyłącznie energię czynną (bez dystrybucji), sprawność
                  oddawania prądu 86% AC–DC–AC, koszt przesyłu od strat oraz
                  zużywanie ogniw LFP (4 500 cykli przy 80% DoD).
                </div>
                <div>
                  • <strong>G12 i G12w:</strong> G12 obejmuje noce i dolinę
                  dzienną (zwykle 13:00–15:00 w dni robocze — dokładne godziny
                  zależą od oddziału OSD); G12w dodaje weekendy i święta
                  ustawowe.
                </div>
              </div>
            </details>
          </div>
        </div>
      </section>

      <DynamicOffersComparison
        annualGridKwh={Math.max(
          500,
          Math.round(houseKwh + (evKmPerYear / 100) * 18 - pvKwp * 950 * 0.3),
        )}
        operatorId={operatorId}
        operatorName={operator.name}
        scope="local"
        title={`Opcje taryfy dynamicznej w sieci ${operator.name}`}
        baselineDynamicAnnualPln={
          bessKwh > 0 ? savings.costDynamicWithBess : savings.costDynamicNoBess
        }
        baselineG11AnnualPln={savings.costG11}
        collapsible={true}
        defaultExpanded={
          savings.recommendedTariff === 'dynamic' ||
          savings.recommendedTariff === 'dynamic_bess'
        }
        showDedicatedPageLink={true}
      />

      <NextStepBar
        title="Masz lub planujesz auto elektryczne?"
        description="Wyznacz najtańsze godziny ładowania na dziś lub porównaj obliczenia z własnymi fakturami."
        primaryLabel="Sprawdź ładowanie EV"
        onPrimary={onOpenEv}
        secondaryLabel="Zapisz swoje rachunki"
        onSecondary={onOpenBills}
      />
    </>
  );
}
