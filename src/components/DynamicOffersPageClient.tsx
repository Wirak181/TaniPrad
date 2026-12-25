'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import pse12mProfile from '@/data/pse-12m-profile.json';
import {
  OPERATORS,
  calculateSeasonalSavings,
  type BillProfile,
  type OperatorId,
} from '@/lib/energy';
import { DynamicOffersComparison } from './dashboard/DynamicOffersComparison';
import { rangeStyle } from './dashboard/formatters';

const MIN_KWH = 500;
const MAX_KWH = 15000;

export function DynamicOffersPageClient() {
  const [operatorId, setOperatorId] = useState<OperatorId>('tauron');
  const [annualKwh, setAnnualKwh] = useState(3500);
  const [kwhText, setKwhText] = useState('3500');
  const [profile, setProfile] = useState<BillProfile>('standard');

  const operator = OPERATORS[operatorId];

  const seasonal = useMemo(() => {
    const pvKwp =
      profile === 'pv' ? Math.min(10, Math.max(3, Math.round(annualKwh / 850))) : 0;
    const evKmPerYear =
      profile === 'heat_ev'
        ? Math.min(20000, Math.max(6000, Math.round((annualKwh * 0.35) / 0.18)))
        : 0;
    const houseKwh = Math.max(
      500,
      profile === 'heat_ev'
        ? Math.max(2500, Math.round(annualKwh * 0.65))
        : profile === 'pv'
          ? Math.max(2200, Math.round(annualKwh + pvKwp * 950 * 0.35))
          : annualKwh,
    );
    return calculateSeasonalSavings(
      {
        operatorId,
        houseKwh,
        pvKwp,
        bessKwh: 0,
        bessCostPln: 0,
        evKmPerYear,
      },
      pse12mProfile.months,
    );
  }, [operatorId, annualKwh, profile]);

  const handleKwhChange = (next: number) => {
    const clamped = Math.min(MAX_KWH, Math.max(MIN_KWH, Math.round(next)));
    setAnnualKwh(clamped);
    setKwhText(String(clamped));
  };

  return (
    <>
      <div className="offers-calc-box">
        <div className="offers-calc-grid">
          <div className="offers-calc-field">
            <label htmlFor="offers-osd-select">Twój operator sieci (OSD)</label>
            <select
              id="offers-osd-select"
              value={operatorId}
              onChange={(e) => setOperatorId(e.target.value as OperatorId)}
            >
              {Object.values(OPERATORS).map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name} ({op.distFeeBrutto.toFixed(2).replace('.', ',')} zł/kWh)
                </option>
              ))}
            </select>
          </div>

          <div className="offers-calc-field">
            <label htmlFor="offers-profile-select">Rodzaj lokalu</label>
            <select
              id="offers-profile-select"
              value={profile}
              onChange={(e) => setProfile(e.target.value as BillProfile)}
            >
              <option value="flat">Mieszkanie (1-fazowe)</option>
              <option value="standard">Zwykły dom (bez PV i pompy)</option>
              <option value="pv">Dom z fotowoltaiką (PV)</option>
              <option value="heat_ev">Pompa ciepła / auto EV</option>
            </select>
          </div>

          <div className="offers-calc-field">
            <label htmlFor="offers-kwh-input">Roczne zużycie z sieci (kWh)</label>
            <input
              id="offers-kwh-input"
              type="number"
              inputMode="numeric"
              min={MIN_KWH}
              max={MAX_KWH}
              step={100}
              className="tabular"
              value={kwhText}
              onChange={(e) => {
                const raw = e.target.value;
                setKwhText(raw);
                const parsed = Number(raw);
                if (
                  raw.trim() !== '' &&
                  Number.isFinite(parsed) &&
                  parsed >= MIN_KWH &&
                  parsed <= MAX_KWH
                ) {
                  setAnnualKwh(Math.round(parsed));
                }
              }}
              onBlur={() => {
                const parsed = Number(kwhText);
                if (!Number.isFinite(parsed) || parsed < MIN_KWH || parsed > MAX_KWH) {
                  setKwhText(String(annualKwh));
                }
              }}
            />
          </div>
        </div>

        <div className="offers-calc-range-wrap">
          <div className="offers-calc-range-head">
            <span>Dopasuj zużycie suwakiem</span>
            <strong className="tabular">
              {annualKwh.toLocaleString('pl-PL')} kWh/rok
            </strong>
          </div>
          <input
            id="offers-kwh-range"
            type="range"
            min={MIN_KWH}
            max={MAX_KWH}
            step={100}
            value={annualKwh}
            style={rangeStyle(annualKwh, MIN_KWH, MAX_KWH)}
            aria-label="Roczne zużycie energii z sieci w kWh"
            onChange={(e) => handleKwhChange(Number(e.target.value))}
          />
        </div>
      </div>

      <DynamicOffersComparison
        annualGridKwh={annualKwh}
        operatorId={operatorId}
        operatorName={operator.name}
        scope="local"
        allowScopeSwitch={true}
        baselineDynamicAnnualPln={seasonal.costDynamicNoBess}
        baselineG11AnnualPln={seasonal.costG11}
        collapsible={false}
        showDedicatedPageLink={false}
        title={`Ranking sprzedawców dla Twojego zużycia`}
      />

      <section className="doc-section">
        <h2 className="doc-h2">Na co zwrócić uwagę przed podpisaniem umowy</h2>
        <div className="offers-checklist">
          <article className="offers-check-card">
            <h3>1. Marża czy opłata handlowa?</h3>
            <p>
              Przy zużyciu do 2 500 kWh/rok najwięcej kosztuje stały abonament
              miesięczny (nawet 320–400 zł/rok). Przy dużym poborze (pompa
              ciepła, EV) kluczowa staje się niższa marża za każdą kWh.
            </p>
          </article>
          <article className="offers-check-card">
            <h3>2. Licznik zdalnego odczytu (LZO)</h3>
            <p>
              Najwięksi sprzedawcy wymagają LZO rejestrującego pobór co 15 min.
              Wyjątkiem są oferty niezależne (np. Pstryk), które instalują
              własny miernik za jednorazową opłatą aktywacyjną.
            </p>
          </article>
          <article className="offers-check-card">
            <h3>3. Dystrybucja zostaje taka sama</h3>
            <p>
              Taryfa dynamiczna dotyczy wyłącznie sprzedaży energii czynnej.
              Stawki przesyłowe płacisz lokalnemu OSD ({operator.name}) według
              taryfy zatwierdzonej przez URE.
            </p>
          </article>
          <article className="offers-check-card">
            <h3>4. Ceny ujemne i tarcza cenowa</h3>
            <p>
              Sprawdź w umowie, czy sprzedawca przenosi na rachunek ceny ujemne
              z giełdy RDN oraz czy oferuje limit ceny maksymalnej chroniący
              przed nagłymi skokami zimą.
            </p>
          </article>
        </div>

        <div className="doc-actions">
          <Link className="doc-btn-primary" href="/kalkulator-zuzycia-pradu">
            Policz zużycie urządzeń w domu
          </Link>
          <Link className="doc-btn-secondary" href="/kalkulator-magazynu-energii">
            Sprawdź opłacalność magazynu energii
          </Link>
        </div>
      </section>
    </>
  );
}
