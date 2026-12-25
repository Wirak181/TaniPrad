'use client';

import { useState } from 'react';
import type { HomeAuditResult } from '@/lib/appliances';
import { fmtPln } from '../../formatters';

interface LoadProfile24hChartProps {
  audit: HomeAuditResult;
}

export function LoadProfile24hChart({ audit }: LoadProfile24hChartProps) {
  const [mode, setMode] = useState<'current' | 'shifted'>('current');
  const activeVec =
    mode === 'current' ? audit.currentHourlyKwh : audit.shiftedHourlyKwh;

  const maxVal = Math.max(
    ...audit.currentHourlyKwh,
    ...audit.shiftedHourlyKwh,
    0.2,
  );

  const vbWidth = 760;
  const vbHeight = 160;
  const plotLeft = 40;
  const plotRight = 744;
  const plotWidth = plotRight - plotLeft;
  const plotTop = 18;
  const plotBottom = 132;
  const plotHeight = plotBottom - plotTop;
  const slotW = plotWidth / 24;
  const barW = Math.max(12, slotW - 7);

  const cheapSet = new Set(audit.cheapestHourIndices);
  const peakSet = new Set(audit.peakHourIndices);

  return (
    <div className="load-profile-box" aria-label="Dobowy profil obciążenia 24h">
      <div className="load-profile-head">
        <div>
          <h3 className="section-heading">Szacowany profil 24h (modelowy)</h3>
          <p className="section-sub" style={{ marginBottom: '0.375rem' }}>
            Modelowy rozkład dla Twoich sprzętów — prawdziwy profil 24h
            sprawdzisz w zakładce Rachunki (plik CSV z licznika).
          </p>
          <div className="load-profile-stats" aria-live="polite">
            {audit.tariffVerdict.isG11 ? (
              <>
                <span>
                  Dziś (G11):{' '}
                  <strong>{fmtPln(audit.dailyCostCurrentPln)}/dzień</strong>
                </span>
                <span>·</span>
                <span>
                  W G11 cena jest stała — w dynamicznej przesunięcie przy
                  pilnowaniu dałoby do ok.{' '}
                  <strong>
                    +{audit.potentialDynamicShiftSavingsPln.toLocaleString('pl-PL')} zł/rok
                  </strong>{' '}
                  (bez pilnowania możliwa strata).
                </span>
              </>
            ) : (
              <>
                <span>
                  Dziś: <strong>{fmtPln(audit.dailyCostCurrentPln)}/dzień</strong>
                </span>
                <span>·</span>
                <span>
                  Po przełożeniu:{' '}
                  <strong>{fmtPln(audit.dailyCostShiftedPln)}/dzień</strong>
                </span>
                <span className="c-green">
                  (ok. +
                  {audit.estimatedShiftAnnualSavingsPln.toLocaleString('pl-PL')} zł/rok)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="seg-group" role="group" aria-label="Wariant profilu dobowego">
          <button
            type="button"
            className={`seg-btn ${mode === 'current' ? 'active' : ''}`}
            onClick={() => setMode('current')}
          >
            Jak używasz dziś
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'shifted' ? 'active' : ''}`}
            onClick={() => setMode('shifted')}
          >
            Po przesunięciu
          </button>
        </div>
      </div>

      {audit.tariffVerdict.isG11 && mode === 'shifted' && (
        <p className="load-profile-g11-note">
          Podgląd po przełożeniu elastycznych sprzętów na tanie okna PSE
          (oszczędności działają po przejściu na taryfę dynamiczną lub G12w).
        </p>
      )}

      <svg
        className="load-profile-svg"
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        role="img"
        aria-label={`Profil zużycia energii w 24 godzinach — tryb ${mode === 'current' ? 'obecny' : 'po przesunięciu na tanie okna'}`}
      >
        {/* Strefy cenowe PSE w tle */}
        {Array.from({ length: 24 }, (_, h) => {
          const isCheap = cheapSet.has(h);
          const isPeak = peakSet.has(h);
          if (!isCheap && !isPeak) return null;
          return (
            <rect
              key={`zone-${h}`}
              x={plotLeft + h * slotW}
              y={plotTop}
              width={slotW}
              height={plotHeight}
              fill={
                isCheap ? 'var(--color-chart-cheap)' : 'var(--color-chart-peak)'
              }
              fillOpacity={isCheap ? 0.1 : 0.08}
            />
          );
        })}

        {/* Poziome linie siatki */}
        {[0, 0.5, 1].map((ratio) => {
          const y = plotTop + plotHeight * ratio;
          const val = maxVal * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={plotLeft}
                y1={y}
                x2={plotRight}
                y2={y}
                stroke={
                  ratio === 1
                    ? 'var(--color-border-control-strong)'
                    : 'var(--color-chart-grid)'
                }
                strokeWidth="1"
              />
              <text
                x={plotLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                className="chart-axis-text"
              >
                {val.toFixed(1).replace('.', ',')}
              </text>
            </g>
          );
        })}

        <text
          x={plotLeft - 6}
          y={plotTop - 6}
          textAnchor="end"
          fontSize="9"
          className="chart-axis-text"
        >
          kWh
        </text>

        {/* Słupki animowane GPU transform: scaleY() */}
        {activeVec.map((val, h) => {
          const scale = Math.max(0.02, Math.min(1, val / maxVal));
          const x = plotLeft + h * slotW + (slotW - barW) / 2;
          const fill =
            mode === 'shifted' && cheapSet.has(h)
              ? 'var(--color-chart-cheap)'
              : mode === 'current' && peakSet.has(h)
                ? 'var(--color-chart-peak)'
                : 'var(--color-navy-900)';
          return (
            <g key={h}>
              <rect
                className="load-bar-rect"
                x={x}
                y={plotTop}
                width={barW}
                height={plotHeight}
                rx="1"
                fill={fill}
                fillOpacity={mode === 'shifted' && cheapSet.has(h) ? 0.9 : 0.85}
                style={{ transform: `scaleY(${scale.toFixed(4)})` }}
              />
              {h % 3 === 0 && (
                <text
                  x={x + barW / 2}
                  y={plotBottom + 18}
                  textAnchor="middle"
                  fontSize="10.5"
                  className="chart-axis-text"
                >
                  {String(h).padStart(2, '0')}
                </text>
              )}
            </g>
          );
        })}

        <text
          x={plotRight}
          y={plotBottom + 18}
          textAnchor="end"
          fontSize="10.5"
          className="chart-axis-text"
        >
          24
        </text>
      </svg>

      <div className="chart-legend" aria-hidden="true">
        <span className="legend-item">
          <span className="swatch swatch-cheap" />
          Najtańsze 3 godz. (PSE)
        </span>
        <span className="legend-item">
          <span className="swatch swatch-peak" />
          Najdroższe 3 godz. (PSE)
        </span>
      </div>
    </div>
  );
}
