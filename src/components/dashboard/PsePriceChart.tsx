'use client';

import type { KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  computeNowMarkerX,
  resolveActiveQuarterIndex,
  type PolandClockSnapshot,
} from '@/lib/clock';
import type { PriceWindow } from '@/lib/energy';
import type { LivePseBundle } from '@/lib/pse';
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../Icons';
import {
  fmtPln,
  fmtShortDayMonth,
  fmtShortRange,
  isHourInPriceWindow,
} from './formatters';
import type { PriceMode } from './types';

interface PsePriceChartProps {
  bundle: LivePseBundle;
  clock: PolandClockSnapshot;
  activeDay: 'today' | 'tomorrow';
  onChangeDay: (day: 'today' | 'tomorrow') => void;
  priceMode: PriceMode;
  onChangePriceMode: (mode: PriceMode) => void;
  priceModeLabel: string;
  chartResolution: '1h' | '15m';
  onChangeResolution: (res: '1h' | '15m') => void;
  showFullQuarters: boolean;
  onToggleFullQuarters: () => void;
  selectedHour: number;
  onSelectHour: (hour: number) => void;
  selectedQuarterIdx: number;
  onSelectQuarterIdx: (idx: number) => void;
  selectionMode: 'auto' | 'manual';
  onResetToNow: () => void;
  displayPrice: (item: { brutto_kwh: number; netto_kwh: number }) => number;
  cheapWindow: PriceWindow | null;
  peakWindow: PriceWindow | null;
}

export function PsePriceChart({
  bundle,
  clock,
  activeDay,
  onChangeDay,
  priceMode,
  onChangePriceMode,
  priceModeLabel,
  chartResolution,
  onChangeResolution,
  showFullQuarters,
  onToggleFullQuarters,
  selectedHour,
  onSelectHour,
  selectedQuarterIdx,
  onSelectQuarterIdx,
  selectionMode,
  onResetToNow,
  displayPrice,
  cheapWindow,
  peakWindow,
}: PsePriceChartProps) {
  const chartBarRefs = useRef<Array<SVGGElement | null>>([]);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const optionsWrapRef = useRef<HTMLDivElement | null>(null);
  const optionsBtnRef = useRef<HTMLButtonElement | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const dayObj = activeDay === 'today' ? bundle.today : bundle.tomorrow;
  const hasQuarters = Boolean(dayObj.quarters && dayObj.quarters.length > 0);
  const effectiveQuarterGrid =
    chartResolution === '15m' && hasQuarters && showFullQuarters;
  const chartItems = dayObj.hourly;
  const activeVals =
    effectiveQuarterGrid && dayObj.quarters
      ? dayObj.quarters.map(displayPrice)
      : chartItems.map(displayPrice);

  const hasNegativePrices = activeVals.some((v) => v < 0);
  const rawMin = activeVals.length > 0 ? Math.min(...activeVals, 0) : 0;
  const rawMax = activeVals.length > 0 ? Math.max(...activeVals, 0.2) : 0.2;
  const domainMin = rawMin < 0 ? rawMin * 1.12 : 0;
  const domainMax = rawMax * 1.15;
  const domainSpan = Math.max(0.2, domainMax - domainMin);
  const chartAvg =
    activeVals.length > 0
      ? activeVals.reduce((a, b) => a + b, 0) / activeVals.length
      : 0;

  const vbWidth = effectiveQuarterGrid ? 1536 : 760;
  const vbHeight = 282;
  const plotLeft = effectiveQuarterGrid ? 56 : 56;
  const plotRight = vbWidth - (effectiveQuarterGrid ? 72 : 66);
  const plotWidth = plotRight - plotLeft;
  const plotTop = 52;
  const plotHeight = 188;
  const plotBottom = plotTop + plotHeight;

  const valueToY = (val: number) =>
    plotTop + ((domainMax - val) / domainSpan) * plotHeight;
  const zeroY = valueToY(0);
  const avgY = valueToY(chartAvg);

  const yTickRatios = [0, 0.333, 0.666, 1];
  const unitSuffix = priceMode === 'rce_netto' ? 'zł/kWh netto' : 'zł/kWh';

  const inspectedQuarter =
    chartResolution === '15m' && dayObj.quarters
      ? dayObj.quarters[selectedQuarterIdx] || dayObj.quarters[0] || null
      : null;
  const inspectedItem =
    chartItems.find((h) => h.hour === selectedHour) || chartItems[0] || null;
  const inspectedPrice = inspectedQuarter
    ? displayPrice(inspectedQuarter)
    : inspectedItem
      ? displayPrice(inspectedItem)
      : 0;
  const inspectedLabel = inspectedQuarter
    ? inspectedQuarter.period
    : inspectedItem
      ? `${inspectedItem.label}–${String((inspectedItem.hour + 1) % 24).padStart(2, '0')}:00`
      : '';
  const inspectedDiffPct =
    chartAvg !== 0
      ? Math.round(((inspectedPrice - chartAvg) / Math.abs(chartAvg)) * 100)
      : 0;

  const selectedHourQuarters =
    hasQuarters && dayObj.quarters
      ? dayObj.quarters
          .map((q, idx) => ({ q, idx }))
          .filter(({ q }) => q.hour === selectedHour)
      : [];

  function barFillFor(hour: number, price: number): string {
    if (price < 0) return 'var(--color-chart-negative)';
    if (isHourInPriceWindow(hour, cheapWindow)) return 'var(--color-chart-cheap)';
    if (isHourInPriceWindow(hour, peakWindow)) return 'var(--color-chart-peak)';
    return 'var(--color-chart-neutral)';
  }

  function stepSelection(delta: number) {
    if (effectiveQuarterGrid && dayObj.quarters) {
      const total = dayObj.quarters.length;
      const next = Math.max(0, Math.min(total - 1, selectedQuarterIdx + delta));
      onSelectQuarterIdx(next);
      return;
    }
    if (chartItems.length === 0) return;
    const curIdx = Math.max(
      0,
      chartItems.findIndex((h) => h.hour === selectedHour),
    );
    const nextIdx = Math.max(0, Math.min(chartItems.length - 1, curIdx + delta));
    const nextItem = chartItems[nextIdx];
    if (nextItem) {
      onSelectHour(nextItem.hour);
      if (dayObj.quarters) {
        const qIdx = dayObj.quarters.findIndex((q) => q.hour === nextItem.hour);
        if (qIdx >= 0) onSelectQuarterIdx(qIdx);
      }
    }
  }

  function handleBarKeyDown(
    e: KeyboardEvent<SVGGElement>,
    idx: number,
    total: number,
    onSelect: (nextIdx: number) => void,
  ) {
    let next = idx;
    if (e.key === 'ArrowRight') next = Math.min(total - 1, idx + 1);
    else if (e.key === 'ArrowLeft') next = Math.max(0, idx - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = total - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(idx);
      return;
    } else {
      return;
    }
    e.preventDefault();
    onSelect(next);
    chartBarRefs.current[next]?.focus();
  }

  function renderBracket(win: PriceWindow | null, kind: 'cheap' | 'peak') {
    if (!win || chartItems.length === 0 || effectiveQuarterGrid) return null;
    const indices = chartItems
      .map((item, idx) => (isHourInPriceWindow(item.hour, win) ? idx : -1))
      .filter((i) => i >= 0);
    if (indices.length === 0) return null;
    const firstIdx = indices[0];
    const lastIdx = indices[indices.length - 1];
    const slotW = plotWidth / Math.max(chartItems.length, 1);
    const barW = Math.max(12, slotW - 7);
    const x1 = plotLeft + firstIdx * slotW + (slotW - barW) / 2;
    const x2 = plotLeft + lastIdx * slotW + (slotW + barW) / 2;
    const midX = (x1 + x2) / 2;
    const clampedTextX = Math.max(plotLeft + 46, Math.min(plotRight - 46, midX));
    const label = `${kind === 'cheap' ? 'Najtaniej (doba)' : 'Szczyt'} ${fmtShortRange(win)}`;
    return (
      <g pointerEvents="none" aria-hidden="true">
        <path
          d={`M${x1},46 L${x1},40 L${x2},40 L${x2},46`}
          fill="none"
          stroke={
            kind === 'cheap'
              ? 'var(--color-chart-cheap)'
              : 'var(--color-chart-peak)'
          }
          strokeWidth="1"
        />
        <text
          x={clampedTextX}
          y="35"
          textAnchor="middle"
          fontSize="10.5"
          className="chart-bracket-label"
        >
          {label}
        </text>
      </g>
    );
  }

  const activeQuarterNowIdx =
    activeDay === 'today' && dayObj.quarters
      ? resolveActiveQuarterIndex(dayObj.quarters, clock)
      : -1;

  const nowBarCenterX =
    activeDay === 'today'
      ? computeNowMarkerX({
          mode: effectiveQuarterGrid ? '15m' : '1h',
          chartItems,
          quarters: dayObj.quarters ?? [],
          clock,
          plotLeft,
          plotWidth,
        })
      : null;
  const nowLabelX =
    nowBarCenterX !== null
      ? Math.max(plotLeft + 22, Math.min(plotRight - 22, nowBarCenterX))
      : null;

  const currentHourIdx = chartItems.findIndex((h) => h.hour === selectedHour);
  const canStepPrev = effectiveQuarterGrid
    ? selectedQuarterIdx > 0
    : currentHourIdx > 0;
  const canStepNext = effectiveQuarterGrid
    ? Boolean(dayObj.quarters && selectedQuarterIdx < dayObj.quarters.length - 1)
    : currentHourIdx >= 0 && currentHourIdx < chartItems.length - 1;

  useEffect(() => {
    if (!optionsOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!optionsWrapRef.current?.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOptionsOpen(false);
        optionsBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

  useEffect(() => {
    if (!effectiveQuarterGrid) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    const frameId = window.requestAnimationFrame(() => {
      const quarterCount = Math.max(dayObj.quarters?.length ?? 1, 1);
      const targetSvgX =
        activeDay === 'today' && nowBarCenterX !== null
          ? nowBarCenterX
          : plotLeft + (selectedQuarterIdx + 0.5) * (plotWidth / quarterCount);
      const targetPx = (targetSvgX / vbWidth) * el.scrollWidth;
      el.scrollLeft = Math.max(0, targetPx - el.clientWidth / 2);
    });
    return () => window.cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveQuarterGrid, activeDay]);

  return (
    <section id="wykres" className="section-rule-tight" aria-label="Wykres cen prądu">
      <div className="chart-header">
        <div>
          <h2 className="chart-title">
            Ceny prądu godzina po godzinie
            {dayObj.stale && (
              <span className="kpi-sub mono"> · dane archiwalne</span>
            )}
          </h2>
          {dayObj.available && activeVals.length > 0 && inspectedLabel && (
            <div className="chart-inspector-row">
              <div className="chart-inspector" aria-live="polite">
                <strong>{inspectedLabel}</strong>
                <span>·</span>
                <strong>{fmtPln(inspectedPrice)}/kWh</strong>
                <span>·</span>
                <span
                  className={
                    inspectedPrice < 0
                      ? 'c-primary'
                      : inspectedDiffPct <= -8
                        ? 'c-green'
                        : inspectedDiffPct >= 8
                          ? 'c-red'
                          : ''
                  }
                >
                  {inspectedDiffPct > 0
                    ? `+${inspectedDiffPct}%`
                    : `${inspectedDiffPct}%`}{' '}
                  względem średniej dnia
                </span>
                {inspectedPrice < 0 && (
                  <span className="c-primary">· cena ujemna</span>
                )}
              </div>
              <div className="chart-step-btns">
                <button
                  type="button"
                  className="chart-step-btn"
                  aria-label="Poprzedni przedział"
                  disabled={!canStepPrev}
                  onClick={() => stepSelection(-1)}
                >
                  <ChevronLeftIcon size={14} />
                </button>
                <button
                  type="button"
                  className="chart-step-btn"
                  aria-label="Następny przedział"
                  disabled={!canStepNext}
                  onClick={() => stepSelection(1)}
                >
                  <ChevronRightIcon size={14} />
                </button>
              </div>
              {activeDay === 'today' && selectionMode === 'manual' && (
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={onResetToNow}
                >
                  Wróć do teraz
                </button>
              )}
            </div>
          )}
        </div>

        <div className="chart-header-right">
          <div className="tab-underline-group" role="group" aria-label="Wybór dnia">
            <button
              type="button"
              className={`tab-underline-btn ${activeDay === 'today' ? 'active' : ''}`}
              aria-pressed={activeDay === 'today'}
              onClick={() => onChangeDay('today')}
            >
              Dzisiaj ({fmtShortDayMonth(bundle.today.date)})
            </button>
            <button
              type="button"
              className={`tab-underline-btn ${activeDay === 'tomorrow' ? 'active' : ''}`}
              aria-pressed={activeDay === 'tomorrow'}
              onClick={() => onChangeDay('tomorrow')}
            >
              Jutro ({fmtShortDayMonth(bundle.tomorrow.date)})
            </button>
          </div>

          <div className="chart-more-options" ref={optionsWrapRef}>
            <button
              ref={optionsBtnRef}
              type="button"
              className="chart-more-trigger"
              aria-expanded={optionsOpen}
              aria-haspopup="dialog"
              onClick={() => setOptionsOpen((v) => !v)}
            >
              Więcej opcji wykresu
              <ChevronDownIcon size={14} />
            </button>
            {optionsOpen && (
              <div
                className="chart-more-popover"
                role="dialog"
                aria-label="Opcje wykresu"
              >
                <div className="chart-more-section">
                  <span className="chart-more-label">Rodzaj ceny</span>
                  <div className="seg-group" role="group" aria-label="Tryb ceny">
                    <button
                      type="button"
                      className={`seg-btn ${priceMode === 'full' ? 'active' : ''}`}
                      onClick={() => onChangePriceMode('full')}
                    >
                      Pełna cena
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${priceMode === 'rce_brutto' ? 'active' : ''}`}
                      onClick={() => onChangePriceMode('rce_brutto')}
                    >
                      Sama energia
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${priceMode === 'rce_netto' ? 'active' : ''}`}
                      onClick={() => onChangePriceMode('rce_netto')}
                    >
                      Sprzedaż z PV (netto)
                    </button>
                  </div>
                </div>
                {hasQuarters && (
                  <div className="chart-more-section">
                    <span className="chart-more-label">Rozdzielczość</span>
                    <div className="seg-group" role="group" aria-label="Rozdzielczość wykresu">
                      <button
                        type="button"
                        className={`seg-btn ${chartResolution === '1h' ? 'active' : ''}`}
                        onClick={() => onChangeResolution('1h')}
                      >
                        Co godzinę
                      </button>
                      <button
                        type="button"
                        className={`seg-btn ${chartResolution === '15m' ? 'active' : ''}`}
                        onClick={() => onChangeResolution('15m')}
                      >
                        Co 15 min
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {dayObj.available && activeVals.length > 0 ? (
        <>
          <div className="chart-shell">
            <div
              ref={scrollAreaRef}
              className={`chart-scroll-area ${effectiveQuarterGrid ? 'is-scrollable' : ''}`}
            >
              <svg
                className={
                  effectiveQuarterGrid
                    ? 'svg-chart svg-chart--quarters'
                    : 'svg-chart svg-chart--hourly'
                }
                viewBox={`0 0 ${vbWidth} ${vbHeight}`}
                role="group"
                aria-label={`Wykres cen energii elektrycznej PSE — ${dayObj.date}, ${priceModeLabel}`}
              >
                {/* Linie poziome i etykiety osi Y */}
                {yTickRatios.map((ratio, i) => {
                  const y = plotTop + plotHeight * ratio;
                  const val = domainMax - domainSpan * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={plotLeft}
                        y1={y}
                        x2={plotRight}
                        y2={y}
                        stroke="var(--color-chart-grid)"
                        strokeWidth="1"
                      />
                      <text
                        x={plotLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="12"
                        className="chart-axis-text"
                      >
                        {val.toFixed(2).replace('.', ',')}
                      </text>
                      {i === 0 && (
                        <text
                          x={plotLeft - 8}
                          y={y - 10}
                          textAnchor="end"
                          fontSize="10.5"
                          className="chart-axis-text"
                        >
                          {unitSuffix}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Oś 0,00 zł */}
                <line
                  x1={plotLeft}
                  y1={zeroY}
                  x2={plotRight}
                  y2={zeroY}
                  stroke={
                    hasNegativePrices
                      ? 'var(--color-chart-baseline)'
                      : 'var(--color-border-control)'
                  }
                  strokeWidth={hasNegativePrices ? 1.25 : 1}
                />

                {/* Klamry Najtaniej / Szczyt (poniżej strefy etykiety Teraz) */}
                {renderBracket(cheapWindow, 'cheap')}
                {renderBracket(peakWindow, 'peak')}

                {/* Słupki 15 min lub 1h */}
                {effectiveQuarterGrid && dayObj.quarters
                  ? dayObj.quarters.map((q, idx) => {
                      const p = displayPrice(q);
                      const slotW = plotWidth / Math.max(dayObj.quarters!.length, 1);
                      const barW = Math.max(6, slotW - 3);
                      const x = plotLeft + idx * slotW + (slotW - barW) / 2;
                      const valY = valueToY(p);
                      const y = p >= 0 ? valY : zeroY;
                      const barH = Math.max(2, Math.abs(valY - zeroY));
                      const isSelected = idx === selectedQuarterIdx;
                      const showHourLabel = q.quarter === 0 && q.hour % 2 === 0;

                      return (
                        <g
                          key={`${q.period}-${idx}`}
                          ref={(el) => {
                            chartBarRefs.current[idx] = el;
                          }}
                          className="chart-bar"
                          role="button"
                          tabIndex={isSelected ? 0 : -1}
                          aria-pressed={isSelected}
                          aria-label={`${q.period}: ${fmtPln(p)} za kWh`}
                          onClick={() => onSelectQuarterIdx(idx)}
                          onKeyDown={(e) =>
                            handleBarKeyDown(
                              e,
                              idx,
                              dayObj.quarters!.length,
                              onSelectQuarterIdx,
                            )
                          }
                        >
                          <rect
                            className="chart-bar-hit"
                            x={plotLeft + idx * slotW}
                            y={plotTop}
                            width={slotW}
                            height={plotHeight}
                          />
                          <rect
                            className="bar-shape"
                            x={x}
                            y={y}
                            width={barW}
                            height={barH}
                            rx="1"
                            fill={barFillFor(q.hour, p)}
                            stroke={isSelected ? 'var(--color-navy-900)' : 'none'}
                            strokeWidth={isSelected ? 1.5 : 0}
                          />
                          {showHourLabel && (
                            <text
                              x={x + barW / 2}
                              y={plotBottom + 20}
                              textAnchor="middle"
                              fontSize="11"
                              className="chart-axis-text"
                            >
                              {String(q.hour).padStart(2, '0')}
                            </text>
                          )}
                        </g>
                      );
                    })
                  : chartItems.map((item, idx) => {
                      const p = displayPrice(item);
                      const slotW = plotWidth / Math.max(chartItems.length, 1);
                      const barW = Math.max(12, slotW - 7);
                      const x = plotLeft + idx * slotW + (slotW - barW) / 2;
                      const valY = valueToY(p);
                      const y = p >= 0 ? valY : zeroY;
                      const barH = Math.max(2, Math.abs(valY - zeroY));
                      const isSelected = item.hour === selectedHour;
                      const showTick = item.hour % 3 === 0;

                      return (
                        <g
                          key={item.hour}
                          ref={(el) => {
                            chartBarRefs.current[idx] = el;
                          }}
                          className="chart-bar"
                          role="button"
                          tabIndex={isSelected ? 0 : -1}
                          aria-pressed={isSelected}
                          aria-label={`${item.label}: ${fmtPln(p)} za kWh`}
                          onClick={() => {
                            onSelectHour(item.hour);
                            if (dayObj.quarters) {
                              const qIdx = dayObj.quarters.findIndex(
                                (q) => q.hour === item.hour,
                              );
                              if (qIdx >= 0) onSelectQuarterIdx(qIdx);
                            }
                          }}
                          onKeyDown={(e) =>
                            handleBarKeyDown(
                              e,
                              idx,
                              chartItems.length,
                              (nextIdx) => {
                                const nextItem = chartItems[nextIdx];
                                if (nextItem) {
                                  onSelectHour(nextItem.hour);
                                  if (dayObj.quarters) {
                                    const qIdx = dayObj.quarters.findIndex(
                                      (q) => q.hour === nextItem.hour,
                                    );
                                    if (qIdx >= 0) onSelectQuarterIdx(qIdx);
                                  }
                                }
                              },
                            )
                          }
                        >
                          <rect
                            className="chart-bar-hit"
                            x={plotLeft + idx * slotW}
                            y={plotTop}
                            width={slotW}
                            height={plotHeight}
                          />
                          <rect
                            className="bar-shape"
                            x={x}
                            y={y}
                            width={barW}
                            height={barH}
                            rx="1"
                            fill={barFillFor(item.hour, p)}
                            stroke={isSelected ? 'var(--color-navy-900)' : 'none'}
                            strokeWidth={isSelected ? 1.5 : 0}
                            strokeDasharray={
                              item.complete === false ? '3 2' : undefined
                            }
                          />
                          {showTick && (
                            <text
                              x={x + barW / 2}
                              y={plotBottom + 20}
                              textAnchor="middle"
                              fontSize="12"
                              className="chart-axis-text"
                            >
                              {String(item.hour).padStart(2, '0')}
                            </text>
                          )}
                        </g>
                      );
                    })}

                {/* Końcowa etykieta 24 na osi X */}
                {!effectiveQuarterGrid && (
                  <text
                    x={plotRight}
                    y={plotBottom + 20}
                    textAnchor="end"
                    fontSize="12"
                    className="chart-axis-text"
                  >
                    24
                  </text>
                )}

                {/* Przerywana linia średniej dnia */}
                <line
                  x1={plotLeft}
                  y1={avgY}
                  x2={plotRight}
                  y2={avgY}
                  stroke="var(--color-chart-axis)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  pointerEvents="none"
                />
                <text
                  x={plotRight + 8}
                  y={avgY + 3.5}
                  textAnchor="start"
                  fontSize="10.5"
                  className="chart-avg-label"
                  pointerEvents="none"
                >
                  śr. {chartAvg.toFixed(2).replace('.', ',')}
                </text>

                {/* Znacznik Teraz (cienka pionowa linia + kwadrat 6×6 nad klamrami) */}
                {nowBarCenterX !== null && nowLabelX !== null && (
                  <g pointerEvents="none" aria-hidden="true">
                    <g
                      className="chart-now-marker"
                      style={{ transform: `translateX(${nowBarCenterX}px)` }}
                    >
                      <line
                        x1={0}
                        y1={20}
                        x2={0}
                        y2={plotBottom}
                        stroke="var(--color-brand-primary)"
                        strokeWidth="1.5"
                      />
                      <rect
                        x={-3}
                        y={17}
                        width="6"
                        height="6"
                        rx="1"
                        fill="var(--color-brand-primary)"
                      />
                    </g>
                    <text
                      x={nowLabelX}
                      y={12}
                      textAnchor="middle"
                      fontSize="10.5"
                      className="chart-now-label"
                    >
                      Teraz
                    </text>
                  </g>
                )}
              </svg>
            </div>
          </div>

          {chartResolution === '15m' && hasQuarters && (
            <div className="quarter-panel">
              <div className="quarter-panel-head">
                <span>
                  4 kwadranse dla godziny {String(selectedHour).padStart(2, '0')}:00
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onToggleFullQuarters}
                >
                  {showFullQuarters
                    ? 'Widok godzinowy'
                    : 'Rozwiń całą dobę co 15 min'}
                </button>
              </div>
              <div className="quarter-grid">
                {selectedHourQuarters.map(({ q, idx }) => {
                  const isNowQ = idx === activeQuarterNowIdx;
                  return (
                    <button
                      key={`${q.period}-${idx}`}
                      type="button"
                      className={`quarter-tile ${selectedQuarterIdx === idx ? 'active' : ''} ${isNowQ ? 'is-now' : ''}`}
                      onClick={() => onSelectQuarterIdx(idx)}
                    >
                      <span className="quarter-tile-time">
                        {q.period}
                        {isNowQ && (
                          <span className="quarter-tile-now"> · Teraz</span>
                        )}
                      </span>
                      <span className="quarter-tile-price tabular">
                        {fmtPln(displayPrice(q))}/kWh
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="chart-legend" aria-hidden="true">
            <span className="legend-item">
              <span className="swatch swatch-cheap" />
              Najtańsze 3 godz.
            </span>
            <span className="legend-item">
              <span className="swatch swatch-peak" />
              Najdroższe 3 godz.
            </span>
            {hasNegativePrices && (
              <span className="legend-item">
                <span className="swatch swatch-neg" />
                Cena ujemna
              </span>
            )}
          </div>
        </>
      ) : (
        <div className="chart-empty">
          Ceny na {dayObj.date} nie zostały jeszcze opublikowane przez PSE
          (pojawiają się między 13:30 a 14:30).
        </div>
      )}
    </section>
  );
}
