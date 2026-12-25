'use client';

import type { HomeAuditResult } from '@/lib/appliances';

interface BillStructureBarProps {
  audit: HomeAuditResult;
}

export function BillStructureBar({ audit }: BillStructureBarProps) {
  const { breakdown } = audit;

  return (
    <div className="bill-stack-wrap" aria-live="polite">
      <div className="bill-stack-head">
        <span className="bill-stack-title">
          Na co idzie Twój rachunek
        </span>
      </div>

      <div
        className="bill-stack-bar"
        role="img"
        aria-label={`Opłaty stałe ${breakdown.fixedPct}%, Praca 24h ${breakdown.baseloadPct}%, Codzienne ${breakdown.comfortPct}%, Do przełożenia ${breakdown.shiftablePct}%`}
      >
        <div
          className="bill-stack-seg is-fixed"
          style={{ width: `${breakdown.fixedPct}%` }}
        />
        <div
          className="bill-stack-seg is-baseload"
          style={{ width: `${breakdown.baseloadPct}%` }}
        />
        <div
          className="bill-stack-seg is-comfort"
          style={{ width: `${breakdown.comfortPct}%` }}
        />
        <div
          className="bill-stack-seg is-shiftable"
          style={{ width: `${breakdown.shiftablePct}%` }}
        />
      </div>

      <div className="bill-stack-legend tabular">
        <span className="bill-stack-legend-item">
          <span className="swatch swatch-fixed" aria-hidden="true" />
          Opłaty stałe {Math.round(breakdown.fixedPln)} zł ({breakdown.fixedPct}%)
        </span>
        <span className="bill-stack-legend-item">
          <span className="swatch swatch-baseload" aria-hidden="true" />
          Praca 24h {Math.round(breakdown.baseloadPln)} zł ({breakdown.baseloadPct}%)
        </span>
        <span className="bill-stack-legend-item">
          <span className="swatch swatch-comfort" aria-hidden="true" />
          Codzienne {Math.round(breakdown.comfortPln)} zł ({breakdown.comfortPct}%)
        </span>
        <span className="bill-stack-legend-item">
          <span className="swatch swatch-shiftable" aria-hidden="true" />
          Do przełożenia {Math.round(breakdown.shiftablePln)} zł ({breakdown.shiftablePct}%)
        </span>
      </div>

      {breakdown.fixedPct >= 30 && (
        <p className="bill-stack-note">
          Przy małym zużyciu opłaty stałe (abonament, sieciowa stała i mocowa) to aż{' '}
          <strong className="tabular">{breakdown.fixedPct}%</strong> rachunku — nie
          zależą od włączanych sprzętów.
        </p>
      )}
    </div>
  );
}
