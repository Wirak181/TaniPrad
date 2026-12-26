'use client';

import type { ReactNode } from 'react';
import {
  computeWindowDelayMinutes,
  type PolandClockSnapshot,
} from '@/lib/clock';
import type {
  EvSessionOutput,
  OperatorInfo,
  PriceWindow,
} from '@/lib/energy';
import type { SeoPageConfig } from '@/lib/seo';
import { NextStepBar } from '../NextStepBar';
import {
  fmtPln,
  fmtPolishDateLong,
  fmtShortDayMonth,
  fmtWindow,
  rangeStyle,
} from '../formatters';

interface EvViewProps {
  page: SeoPageConfig;
  clock: PolandClockSnapshot;
  mobileSubtabSwitch: ReactNode;
  activeDay: 'today' | 'tomorrow';
  todayDate: string;
  tomorrowDate: string;
  tomorrowAvailable: boolean;
  onChangeDay: (day: 'today' | 'tomorrow') => void;
  dayDate: string;
  operator: OperatorInfo;
  evChargerKw: number;
  onChangeChargerKw: (kw: number) => void;
  evNeedKwh: number;
  onChangeNeedKwh: (kwh: number) => void;
  evWindow: PriceWindow | null;
  evSession: EvSessionOutput;
  chartNode: ReactNode;
  onOpenPvBess: () => void;
  onOpenToday: () => void;
}

export function EvView({
  page,
  clock,
  mobileSubtabSwitch,
  activeDay,
  todayDate,
  tomorrowDate,
  tomorrowAvailable,
  onChangeDay,
  dayDate,
  operator,
  evChargerKw,
  onChangeChargerKw,
  evNeedKwh,
  onChangeNeedKwh,
  evWindow,
  evSession,
  chartNode,
  onOpenPvBess,
  onOpenToday,
}: EvViewProps) {
  return (
    <>
      {mobileSubtabSwitch}
      <header className="hero-header">
        <div className="hero-eyebrow">
          ŁADOWANIE EV · {activeDay === 'today' ? 'DZISIAJ' : 'JUTRO'} (
          {fmtPolishDateLong(dayDate)}) · {operator.name}
        </div>
        <h1>
          {page.defaultTab === 'ev'
            ? page.h1
            : 'Planer ładowania auta elektrycznego'}
        </h1>
        <p className="hero-subtitle">
          Dobierz moc ładowarki i energię, aby wyznaczyć najtańsze ciągłe okno i
          koszt 100 km.
        </p>
      </header>

      <section id="pv-ev" className="section-rule">
        <div className="ev-day-switch-row">
          <div className="tab-underline-group" role="group" aria-label="Wybór dnia ładowania">
            <button
              type="button"
              className={`tab-underline-btn ${activeDay === 'today' ? 'active' : ''}`}
              aria-pressed={activeDay === 'today'}
              onClick={() => onChangeDay('today')}
            >
              Dzisiaj ({fmtShortDayMonth(todayDate)})
            </button>
            <button
              type="button"
              className={`tab-underline-btn ${activeDay === 'tomorrow' ? 'active' : ''}`}
              aria-pressed={activeDay === 'tomorrow'}
              onClick={() => onChangeDay('tomorrow')}
            >
              Jutro ({fmtShortDayMonth(tomorrowDate)})
              {!tomorrowAvailable ? ' · po 14:30' : ''}
            </button>
          </div>
        </div>

        <div className="split-grid">
          <div className="split-col-left">
            <h2 className="col-heading">Parametry ładowania</h2>

            <div className="field">
              <label htmlFor="ev-charger" className="step-label">
                <span>Moc ładowarki</span>
              </label>
              <select
                id="ev-charger"
                value={evChargerKw}
                onChange={(e) => onChangeChargerKw(Number(e.target.value))}
              >
                <option value={2.3}>Gniazdko 2,3 kW</option>
                <option value={3.7}>1-faza 3,7 kW</option>
                <option value={7.4}>Wallbox 7,4 kW</option>
                <option value={11}>Wallbox 11 kW</option>
              </select>
            </div>

            <div className="field">
              <div className="step-label">
                <label htmlFor="ev-kwh">Ile doładować?</label>
                <span className="val tabular">{evNeedKwh} kWh</span>
              </div>
              <input
                id="ev-kwh"
                type="range"
                min={10}
                max={60}
                step={5}
                value={evNeedKwh}
                style={rangeStyle(evNeedKwh, 10, 60)}
                onChange={(e) => onChangeNeedKwh(Number(e.target.value))}
              />
            </div>

            {evSession.highPowerWarning && evSession.chargerWarningText && (
              <div className="accent-note warn">
                <strong>
                  {evSession.chargerWarningKind === 'single_phase_32a'
                    ? 'Uwaga (7,4 kW · 1-faza, 32 A):'
                    : 'Uwaga (11 kW · 3-fazy, 3×16 A):'}
                </strong>{' '}
                {evSession.chargerWarningText}
              </div>
            )}
          </div>

          <div className="split-col-right">
            <h2 className="col-heading">Rekomendowane okno</h2>

            {evSession.hoursNeeded > 24 ? (
              <div className="accent-note warn">
                Przy mocy {String(evChargerKw).replace('.', ',')} kW doładowanie{' '}
                {evNeedKwh} kWh zajmie ok. {evSession.hoursNeeded} h (więcej niż 1
                doba). Zmniejsz energię lub wybierz szybszą ładowarkę, aby
                wyznaczyć jedno ciągłe okno.
              </div>
            ) : evWindow ? (
              <div
                className={`verdict-strip ${evSession.savingVsG11Pln > 0 ? 'is-save' : ''}`}
              >
                <div className="verdict-strip-kicker">
                  <span
                    className={`status-sq ${evSession.savingVsG11Pln > 0 ? 'cheap' : 'neutral'}`}
                    aria-hidden="true"
                  />
                  Najlepsze ciągłe okno ({evSession.hoursNeeded} h ładowania)
                </div>
                <div className="kpi-value" style={{ marginTop: '0.5rem' }}>
                  {fmtWindow(evWindow)}
                </div>
                {activeDay === 'today' && (
                  <p className="verdict-strip-note tabular">
                    {computeWindowDelayMinutes(clock, evWindow, 0).hint}
                  </p>
                )}
                <p className="verdict-strip-note tabular">
                  Do baterii: <strong>{evNeedKwh} kWh</strong> · z licznika (+
                  {evSession.lossPct}% strat):{' '}
                  <strong>
                    {String(evSession.gridKwh).replace('.', ',')} kWh
                  </strong>
                </p>

                <div className="sub-metrics-grid">
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Pełny koszt z przesyłem</div>
                    <div className="sub-metric-val tabular">
                      {fmtPln(evSession.sessionCostPln)}
                    </div>
                  </div>
                  <div className="sub-metric-item">
                    <div className="sub-metric-lbl">Koszt 100 km</div>
                    <div className="sub-metric-val tabular c-primary">
                      ~{fmtPln(evSession.costPer100Km)} (benzyna ~50 zł)
                    </div>
                  </div>
                </div>
                <p className="verdict-strip-note tabular">
                  Założenie: 18 kWh/100 km (lato ~15, zima ~22–25 kWh) +{' '}
                  {evSession.lossPct}% strat ładowarki pokładowej.
                </p>

                <div className="ev-g11-compare tabular">
                  W taryfie G11 ({operator.name}):{' '}
                  <strong>{fmtPln(evSession.g11SessionCostPln)}</strong>
                  {evSession.savingVsG11Pln > 0 ? (
                    <>
                      {' '}
                      · oszczędzasz{' '}
                      <strong className="c-green">
                        {fmtPln(evSession.savingVsG11Pln)}
                      </strong>{' '}
                      na tym ładowaniu
                    </>
                  ) : evSession.savingVsG11Pln < 0 ? (
                    <>
                      {' '}
                      · w tym oknie drożej niż w G11 o{' '}
                      <strong>
                        {fmtPln(Math.abs(evSession.savingVsG11Pln))}
                      </strong>
                    </>
                  ) : null}
                </div>

                <p className="verdict-strip-note">
                  Wyznaczone godziny dotyczą taryfy dynamicznej (w G11 cena jest
                  stała całą dobę; w G12/G12w stałe tanie okna to 22:00–06:00,
                  13:00–15:00 i weekendy). Tanie ładowanie auta w nocy nie
                  gwarantuje zysku dla całego domu, jeśli reszta domu zużywa
                  dużo prądu w zimowych szczytach wieczornych (17:00–21:00).
                </p>
              </div>
            ) : (
              <div className="accent-note">
                {activeDay === 'today'
                  ? 'Brak ciągłego okna ładowania dziś — sprawdź jutro po 14:30.'
                  : 'Brak danych godzinowych dla wybranego dnia.'}
              </div>
            )}
          </div>
        </div>
      </section>

      {chartNode}

      <NextStepBar
        title="Chcesz policzyć opłacalność dla całego domu?"
        description="Sprawdź taryfy G12w, fotowoltaikę i magazyn energii albo wróć do podsumowania cen na dziś."
        primaryLabel="← Wróć do PV i Magazynu"
        onPrimary={onOpenPvBess}
        secondaryLabel="Zobacz ceny prądu dziś"
        onSecondary={onOpenToday}
      />
    </>
  );
}
