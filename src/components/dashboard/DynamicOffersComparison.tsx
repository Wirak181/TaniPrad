'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { OperatorId } from '@/lib/energy';
import { buildLocalOfferTakeaway, rankDynamicOffers } from '@/lib/offers';
import { ArrowRightIcon, ChevronDownIcon } from '../Icons';
import { fmtPln } from './formatters';

interface DynamicOffersComparisonProps {
  annualGridKwh: number;
  operatorId: OperatorId;
  operatorName: string;
  scope?: 'local' | 'all';
  allowScopeSwitch?: boolean;
  baselineDynamicAnnualPln?: number;
  baselineG11AnnualPln?: number;
  defaultExpanded?: boolean;
  collapsible?: boolean;
  showDedicatedPageLink?: boolean;
  title?: string;
}

function fmtWholePln(val: number): string {
  return `${Math.round(val).toLocaleString('pl-PL')} zł`;
}

function fmtSignedPln(val: number): string {
  if (val === 0) return '0 zł/rok';
  return val > 0
    ? `+${Math.round(val).toLocaleString('pl-PL')} zł/rok`
    : `−${Math.abs(Math.round(val)).toLocaleString('pl-PL')} zł/rok`;
}

export function DynamicOffersComparison({
  annualGridKwh,
  operatorId,
  operatorName,
  scope = 'local',
  allowScopeSwitch = false,
  baselineDynamicAnnualPln,
  baselineG11AnnualPln,
  defaultExpanded = false,
  collapsible = true,
  showDedicatedPageLink = true,
  title,
}: DynamicOffersComparisonProps) {
  const [expanded, setExpanded] = useState(!collapsible || defaultExpanded);
  const [includeActivation, setIncludeActivation] = useState(false);
  const [activeScope, setActiveScope] = useState<'local' | 'all'>(scope);

  const effectiveScope = allowScopeSwitch ? activeScope : scope;
  const headingTitle =
    title ??
    (effectiveScope === 'local'
      ? `Twoje realne opcje taryfy dynamicznej (sieć ${operatorName})`
      : 'Porównanie ofert sprzedawców taryfy dynamicznej');

  const safeKwh = Math.max(
    0,
    Math.round(Number.isFinite(annualGridKwh) ? annualGridKwh : 0),
  );

  const ranked = useMemo(
    () =>
      rankDynamicOffers({
        annualGridKwh: safeKwh,
        operatorId,
        scope: effectiveScope,
        includeActivationInFirstYear: includeActivation,
        baselineDynamicAnnualPln,
        baselineG11AnnualPln,
      }),
    [
      safeKwh,
      operatorId,
      effectiveScope,
      includeActivation,
      baselineDynamicAnnualPln,
      baselineG11AnnualPln,
    ],
  );

  const takeaway = useMemo(
    () =>
      effectiveScope === 'local'
        ? buildLocalOfferTakeaway(ranked, operatorName)
        : null,
    [effectiveScope, ranked, operatorName],
  );

  const cheapest = ranked[0];
  const hasG11Comparison = ranked.some((r) => r.savingsVsG11Pln !== null);
  const isOpen = !collapsible || expanded;

  return (
    <section className="offers-panel" aria-label={headingTitle}>
      {collapsible && (
        <button
          type="button"
          className="offers-disclosure-bar"
          aria-expanded={isOpen}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span className="offers-disclosure-main">
            <span className="offers-disclosure-title">{headingTitle}</span>
            <span className="offers-disclosure-sub tabular">
              {cheapest
                ? `Dla ${safeKwh.toLocaleString('pl-PL')} kWh/rok najtaniej: ${cheapest.offer.sellerName} (${fmtWholePln(cheapest.annualSellerOverheadPln)}/rok) · kable zostają w ${operatorName}`
                : `Porównaj opcje dostępne na sieci ${operatorName}`}
            </span>
          </span>
          <span className="offers-disclosure-action">
            {isOpen ? 'Zwiń' : 'Zobacz opcje'}
            <ChevronDownIcon size={16} />
          </span>
        </button>
      )}

      {isOpen && (
        <div className="offers-body">
          <div className="offers-head">
            <div>
              {!collapsible && <h2 className="offers-head-title">{headingTitle}</h2>}
              <p className="offers-head-sub tabular">
                {effectiveScope === 'local'
                  ? `Tylko oferty realnie dostępne na kablach ${operatorName} — dla zużycia ${safeKwh.toLocaleString('pl-PL')} kWh/rok.`
                  : `Wyliczenie narzutu sprzedawcy (marża + opłata handlowa${includeActivation ? ' + aktywacja' : ''}) dla zużycia z sieci ${safeKwh.toLocaleString('pl-PL')} kWh/rok.`}
              </p>
            </div>
            <div className="offers-controls-wrap">
              {allowScopeSwitch && (
                <div
                  className="seg-group offers-controls"
                  role="group"
                  aria-label="Zakres sprzedawców"
                >
                  <button
                    type="button"
                    className={`seg-btn ${effectiveScope === 'local' ? 'active' : ''}`}
                    onClick={() => setActiveScope('local')}
                  >
                    Sieć {operatorName}
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${effectiveScope === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveScope('all')}
                  >
                    Wszystkie w Polsce (6)
                  </button>
                </div>
              )}
              <div
                className="seg-group offers-controls"
                role="group"
                aria-label="Horyzont porównania ofert"
              >
                <button
                  type="button"
                  className={`seg-btn ${!includeActivation ? 'active' : ''}`}
                  onClick={() => setIncludeActivation(false)}
                >
                  Kolejne lata
                </button>
                <button
                  type="button"
                  className={`seg-btn ${includeActivation ? 'active' : ''}`}
                  onClick={() => setIncludeActivation(true)}
                >
                  1. rok (z aktywacją)
                </button>
              </div>
            </div>
          </div>

          {takeaway && <p className="offers-takeaway">{takeaway}</p>}

          <p className="offers-risk-note">
            <strong>Uwaga o ryzyku taryfy dynamicznej:</strong> bez magazynu
            energii lub automatyki (EV, bojler, pompa ciepła) pasywne wieczorne
            zużycie w zimowych szczytach PSE (często 1,80–2,50 zł/kWh brutto z
            przesyłem) może kosztować od kilkuset do ponad 2 000 zł/rok więcej
            niż stała taryfa G11.
          </p>

          <div className="offers-table-wrap">
            <table className="offers-table">
              <thead>
                <tr>
                  <th>Sprzedawca i oferta</th>
                  <th className="num">Marża brutto</th>
                  <th className="num">Opłata handlowa</th>
                  <th className="num">
                    {includeActivation ? 'Narzut (1. rok)' : 'Narzut rocznie'}
                  </th>
                  {hasG11Comparison && <th className="num">Vs G11 (rocznie)</th>}
                  <th className="num">Link</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((row) => {
                  const isBest = row.rank === 1;
                  const g11Class =
                    row.savingsVsG11Pln === null
                      ? ''
                      : row.savingsVsG11Pln >= 0
                        ? 'c-green'
                        : 'c-red';
                  return (
                    <tr
                      key={row.offer.id}
                      className={isBest ? 'is-best' : undefined}
                    >
                      <td>
                        <div className="offers-seller-name">
                          <span className="offers-rank-num tabular">
                            {row.rank}.
                          </span>
                          <span>{row.offer.sellerName}</span>
                        </div>
                        <div className="offers-offer-sub">
                          {row.offer.offerName}
                        </div>
                        <div className="offers-badges">
                          {isBest && (
                            <span className="offers-badge offers-badge--best">
                              Najtaniej
                            </span>
                          )}
                          {row.isCurrentOperator && (
                            <span className="offers-badge offers-badge--osd">
                              Twój OSD
                            </span>
                          )}
                          {!row.offer.requiresLzo && (
                            <span className="offers-badge offers-badge--lzo">
                              Bez LZO
                            </span>
                          )}
                          {row.isPartner && (
                            <span className="offers-badge offers-badge--partner">
                              Link partnerski
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="num tabular">
                        {fmtPln(row.offer.marginBruttoKwh)}/kWh
                        <span className="offers-delta">
                          ({fmtPln(row.offer.marginNettoKwh)} netto)
                        </span>
                      </td>
                      <td className="num tabular">
                        {row.offer.commercialFeeMonthlyBrutto > 0
                          ? `${fmtPln(row.offer.commercialFeeMonthlyBrutto)}/mies.`
                          : '0,00 zł'}
                        {row.offer.activationFeeBrutto > 0 && (
                          <span className="offers-delta">
                            + {fmtWholePln(row.offer.activationFeeBrutto)}{' '}
                            aktywacja
                          </span>
                        )}
                      </td>
                      <td className="num tabular">
                        <strong>
                          {fmtWholePln(row.annualSellerOverheadPln)}/rok
                        </strong>
                        <span className="offers-delta">
                          {isBest
                            ? 'najniższy koszt'
                            : `+${fmtWholePln(row.diffVsCheapestPln)}/rok`}
                        </span>
                      </td>
                      {hasG11Comparison && (
                        <td className={`num tabular ${g11Class}`}>
                          {row.savingsVsG11Pln !== null ? (
                            <strong>{fmtSignedPln(row.savingsVsG11Pln)}</strong>
                          ) : (
                            '—'
                          )}
                          {row.estimatedAnnualTotalPln !== null && (
                            <span className="offers-delta">
                              razem ~{fmtWholePln(row.estimatedAnnualTotalPln)}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="num">
                        <a
                          href={row.targetUrl}
                          target="_blank"
                          rel={
                            row.isPartner
                              ? 'noopener noreferrer sponsored'
                              : 'noopener noreferrer'
                          }
                          className="offers-link"
                        >
                          Sprawdź
                          <ArrowRightIcon size={12} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="offers-mobile-list">
            {ranked.map((row) => {
              const isBest = row.rank === 1;
              const g11Class =
                row.savingsVsG11Pln === null
                  ? ''
                  : row.savingsVsG11Pln >= 0
                    ? 'c-green'
                    : 'c-red';
              return (
                <article
                  key={row.offer.id}
                  className={`offers-mobile-card ${isBest ? 'is-best' : ''}`}
                >
                  <div className="offers-mobile-head">
                    <div>
                      <div className="offers-seller-name">
                        <span className="offers-rank-num tabular">
                          {row.rank}.
                        </span>
                        <span>{row.offer.sellerName}</span>
                      </div>
                      <div className="offers-offer-sub">
                        {row.offer.offerName}
                      </div>
                    </div>
                    <div className="tabular" style={{ textAlign: 'right' }}>
                      <strong>
                        {fmtWholePln(row.annualSellerOverheadPln)}/rok
                      </strong>
                      <span className="offers-delta">
                        {isBest
                          ? 'najtaniej'
                          : `+${fmtWholePln(row.diffVsCheapestPln)}/rok`}
                      </span>
                    </div>
                  </div>
                  <div className="offers-badges">
                    {isBest && (
                      <span className="offers-badge offers-badge--best">
                        Najtaniej
                      </span>
                    )}
                    {row.isCurrentOperator && (
                      <span className="offers-badge offers-badge--osd">
                        Twój OSD
                      </span>
                    )}
                    {!row.offer.requiresLzo && (
                      <span className="offers-badge offers-badge--lzo">
                        Bez LZO
                      </span>
                    )}
                    {row.isPartner && (
                      <span className="offers-badge offers-badge--partner">
                        Link partnerski
                      </span>
                    )}
                  </div>
                  <div className="offers-mobile-grid tabular">
                    <div>
                      <div className="offers-mobile-label">Marża brutto</div>
                      <div className="offers-mobile-val">
                        {fmtPln(row.offer.marginBruttoKwh)}/kWh
                      </div>
                    </div>
                    <div>
                      <div className="offers-mobile-label">Opłata handlowa</div>
                      <div className="offers-mobile-val">
                        {row.offer.commercialFeeMonthlyBrutto > 0
                          ? `${fmtPln(row.offer.commercialFeeMonthlyBrutto)}/mies.`
                          : '0,00 zł'}
                      </div>
                    </div>
                    {hasG11Comparison && row.savingsVsG11Pln !== null && (
                      <div>
                        <div className="offers-mobile-label">Vs G11</div>
                        <div className={`offers-mobile-val ${g11Class}`}>
                          {fmtSignedPln(row.savingsVsG11Pln)}
                        </div>
                      </div>
                    )}
                    {row.offer.activationFeeBrutto > 0 && (
                      <div>
                        <div className="offers-mobile-label">Aktywacja</div>
                        <div className="offers-mobile-val">
                          {fmtWholePln(row.offer.activationFeeBrutto)} (raz)
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="offers-mobile-foot">
                    <span className="offers-mobile-label">
                      {row.offer.availabilityNote}
                    </span>
                    <a
                      href={row.targetUrl}
                      target="_blank"
                      rel={
                        row.isPartner
                          ? 'noopener noreferrer sponsored'
                          : 'noopener noreferrer'
                      }
                      className="offers-link"
                    >
                      Sprawdź ofertę
                      <ArrowRightIcon size={12} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="offers-footnote">
            <span>
              Kolejność wyłącznie według najniższego kosztu rocznego (stan
              cenników e-faktura: 12/2026). Przed zmianą umowy zweryfikuj
              aktualny regulamin sprzedawcy.
            </span>
            {showDedicatedPageLink && (
              <Link
                href="/porownanie-taryf-dynamicznych"
                className="offers-link"
              >
                Pełne zestawienie 6 sprzedawców w Polsce
                <ArrowRightIcon size={12} />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
