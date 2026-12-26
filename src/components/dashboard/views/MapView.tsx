'use client';

import type { MouseEvent, KeyboardEvent } from 'react';
import Link from 'next/link';
import { OPERATORS, type OperatorInfo, type OperatorId } from '@/lib/energy';
import type { DashboardTab } from '@/lib/seo';
import { FaqSection } from '../FaqSection';
import { NextStepBar } from '../NextStepBar';
import { POLAND_CITIES } from '../types';
import type { ZipStatusTone } from '../useDashboardPrefs';

interface MapViewProps {
  operatorId: OperatorId;
  operator: OperatorInfo;
  zipInput: string;
  zipTone: ZipStatusTone;
  regionNote: string;
  onSelectOperator: (op: OperatorId, note?: string) => void;
  onZipChange: (val: string) => void;
  onNavigateTab: (tab: DashboardTab) => void;
}

export function MapView({
  operatorId,
  operator,
  zipInput,
  zipTone,
  regionNote,
  onSelectOperator,
  onZipChange,
  onNavigateTab,
}: MapViewProps) {
  const handleTabLink = (tab: DashboardTab) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onNavigateTab(tab);
    }
  };
  function handleMapKeyDown(e: KeyboardEvent<SVGElement>, op: OperatorId) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectOperator(op, OPERATORS[op].region);
    }
  }

  return (
    <>
      <header className="hero-header">
        <div className="hero-eyebrow">
          ZASIĘG OSD W POLSCE · AKTYWNY: {operator.name}
        </div>
        <h1>Operatorzy energii i mapa regionów</h1>
        <p className="hero-subtitle">
          Kliknij region na mapie, wybierz operatora lub wpisz pełny kod
          pocztowy (XX-XXX).
        </p>
      </header>

      <section id="operatorzy" className="section-rule">
        <div className="split-grid">
          <div className="split-col-left">
            <svg
              className="poland-svg"
              viewBox="0 0 480 440"
              role="group"
              aria-label="Mapa operatorów sieci dystrybucyjnej w Polsce"
            >
              {/* ENERGA — Północ */}
              <path
                className={`osd-region ${operatorId === 'energa' ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={operatorId === 'energa'}
                aria-label="Energa — Polska Północna"
                d="M128,74 C175,48 228,36 276,46 C318,52 356,58 378,72 L366,124 L318,144 L254,158 L194,148 L142,126 Z"
                onClick={() => onSelectOperator('energa', OPERATORS.energa.region)}
                onKeyDown={(e) => handleMapKeyDown(e, 'energa')}
              />
              <text
                x="252"
                y="108"
                fontSize="11"
                className={`osd-label ${operatorId === 'energa' ? 'active' : ''}`}
                aria-hidden="true"
              >
                ENERGA
              </text>

              {/* ENEA — Zachód i Bydgoszcz */}
              <path
                className={`osd-region ${operatorId === 'enea' ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={operatorId === 'enea'}
                aria-label="Enea — Polska Zachodnia i Bydgoszcz"
                d="M54,104 C82,88 106,82 128,74 L142,126 L194,148 L196,238 L124,250 C92,232 62,196 46,154 C42,134 46,118 54,104 Z"
                onClick={() => onSelectOperator('enea', OPERATORS.enea.region)}
                onKeyDown={(e) => handleMapKeyDown(e, 'enea')}
              />
              <text
                x="124"
                y="170"
                fontSize="11"
                className={`osd-label ${operatorId === 'enea' ? 'active' : ''}`}
                aria-hidden="true"
              >
                ENEA
              </text>

              {/* PGE — Centrum, Wschód, Podkarpacie */}
              <path
                className={`osd-region ${operatorId === 'pge' ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={operatorId === 'pge'}
                aria-label="PGE — Polska Centralna, Wschodnia i Podkarpacie"
                d="M254,158 L318,144 L366,124 L378,72 C406,88 422,120 426,162 C432,208 426,256 410,304 C394,344 374,380 348,402 L298,376 L278,318 L244,274 L196,238 L194,148 Z"
                onClick={() => onSelectOperator('pge', OPERATORS.pge.region)}
                onKeyDown={(e) => handleMapKeyDown(e, 'pge')}
              />
              <text
                x="342"
                y="240"
                fontSize="11"
                className={`osd-label ${operatorId === 'pge' ? 'active' : ''}`}
                aria-hidden="true"
              >
                PGE
              </text>

              {/* TAURON — Południe */}
              <path
                className={`osd-region ${operatorId === 'tauron' ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={operatorId === 'tauron'}
                aria-label="Tauron — Polska Południowa"
                d="M84,264 L124,250 L196,238 L244,274 L278,318 L298,376 C264,398 224,412 184,398 C142,382 108,354 88,322 C74,298 72,278 84,264 Z"
                onClick={() => onSelectOperator('tauron', OPERATORS.tauron.region)}
                onKeyDown={(e) => handleMapKeyDown(e, 'tauron')}
              />
              <text
                x="186"
                y="322"
                fontSize="11"
                className={`osd-label ${operatorId === 'tauron' ? 'active' : ''}`}
                aria-hidden="true"
              >
                TAURON
              </text>

              {/* Powiększony znacznik E.ON Warszawa (odporny na --font-scale) */}
              <line
                x1="298"
                y1="198"
                x2="378"
                y2="144"
                className="osd-leader"
              />
              <rect
                className={`osd-region ${operatorId === 'eon' ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={operatorId === 'eon'}
                aria-label="E.ON (Stoen Operator) — Warszawa"
                x="378"
                y="118"
                width="90"
                height="46"
                rx="4"
                onClick={() => onSelectOperator('eon', OPERATORS.eon.region)}
                onKeyDown={(e) => handleMapKeyDown(e, 'eon')}
              />
              <text
                x="423"
                y="138"
                fontSize="11"
                className={`osd-label ${operatorId === 'eon' ? 'active' : ''}`}
                aria-hidden="true"
              >
                E.ON
              </text>
              <text
                x="423"
                y="153"
                fontSize="10"
                className={`city-label ${operatorId === 'eon' ? 'active' : ''}`}
                textAnchor="middle"
                aria-hidden="true"
              >
                W-wa
              </text>

              {/* Miasta orientacyjne */}
              {POLAND_CITIES.map((city) => {
                const isActive = operatorId === city.osd;
                return (
                  <g key={city.name} aria-hidden="true">
                    <circle
                      cx={city.x}
                      cy={city.y}
                      r="3"
                      className={`city-dot ${isActive ? 'active' : ''}`}
                    />
                    <text
                      x={
                        city.x +
                        (city.anchor === 'start'
                          ? 6
                          : city.anchor === 'end'
                            ? -6
                            : 0)
                      }
                      y={city.y + (city.anchor === 'middle' ? 14 : 3.5)}
                      textAnchor={city.anchor || 'start'}
                      fontSize="10"
                      className={`city-label ${isActive ? 'active' : ''}`}
                    >
                      {city.name}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="mobile-osd-grid" role="group" aria-label="Wybierz operatora z listy">
              {Object.values(OPERATORS).map((op) => (
                <button
                  key={op.id}
                  type="button"
                  className={`mobile-osd-tile ${operatorId === op.id ? 'active' : ''}`}
                  onClick={() => onSelectOperator(op.id, op.region)}
                >
                  {op.name}
                </button>
              ))}
            </div>
          </div>

          <div className="split-col-right">
            <h2 className="col-heading">Dopasuj po kodzie pocztowym</h2>
            <div className="field">
              <label htmlFor="map-zip" className="step-label">
                <span>Kod pocztowy (np. 30-001, 00-120, 80-210)</span>
              </label>
              <input
                id="map-zip"
                className="zip-input mono"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                placeholder="np. 40-001"
                aria-invalid={zipTone === 'error' || undefined}
                value={zipInput}
                onChange={(e) => onZipChange(e.target.value)}
              />
              <div className="zip-status">
                Aktywny operator: <strong>{operator.name}</strong>
              </div>
              <div
                className={`zip-status-sub is-${zipTone}`}
                role={zipTone === 'error' ? 'alert' : 'status'}
              >
                {regionNote}
              </div>
            </div>

            <div className="accent-note info" style={{ marginTop: '1.25rem' }}>
              <strong>Zanim zmienisz cokolwiek:</strong> operatora sieci (kabli
              i licznika) nie można zmienić — jest przypisany do adresu. Możesz
              natomiast bezpłatnie zmienić grupę taryfową (np. G11 na G12w) raz
              na 12 miesięcy u swojego operatora albo zmienić sprzedawcę samej
              energii. Zawsze sprawdzaj miesięczną opłatę handlową przed
              podpisaniem umowy. Dokładne godziny tańszej doliny dziennej w
              G12/G12w (np. 13:00–15:00 lub 15:00–17:00) sprawdź w taryfie
              swojego oddziału {operator.name}.
            </div>

            <div className="operator-links-label">
              Dedykowane strony operatorów i kalkulatorów
            </div>
            <div className="operator-links">
              <Link className="operator-link" href="/taryfa-dynamiczna-tauron">
                Tauron
              </Link>
              <Link className="operator-link" href="/taryfa-dynamiczna-pge">
                PGE
              </Link>
              <Link className="operator-link" href="/taryfa-dynamiczna-enea">
                Enea
              </Link>
              <Link className="operator-link" href="/taryfa-dynamiczna-energa">
                Energa
              </Link>
              <Link className="operator-link" href="/taryfa-dynamiczna-eon">
                E.ON
              </Link>
              <Link
                className="operator-link"
                href="/kalkulator-magazynu-energii"
                onClick={handleTabLink('bess_pv')}
              >
                Magazyn energii
              </Link>
              <Link
                className="operator-link"
                href="/ladowanie-auta-elektrycznego"
                onClick={handleTabLink('ev')}
              >
                Auto EV
              </Link>
              <Link
                className="operator-link"
                href="/kalkulator-zuzycia-pradu"
                onClick={handleTabLink('planner')}
              >
                Kalkulator zużycia prądu
              </Link>
            </div>
          </div>
        </div>
      </section>

      <NextStepBar
        title={`Operator ustawiony: ${operator.name}`}
        description="Wszystkie stawki na stronie uwzględniają teraz opłaty dystrybucyjne Twojego operatora."
        primaryLabel="Przejdź do cen prądu dziś"
        onPrimary={() => onNavigateTab('today')}
        secondaryLabel="Sprawdź swoje urządzenia"
        onSecondary={() => onNavigateTab('planner')}
      />

      <FaqSection />
    </>
  );
}
