'use client';

import { Fragment, useEffect, useState } from 'react';
import {
  APPLIANCE_CATALOG,
  APPLIANCE_ROOM_META,
  APPLIANCE_ROOM_ORDER,
  computeApplianceAnnualKwh,
  formatApplianceUsageSummary,
} from '@/lib/appliances';
import type { OperatorInfo } from '@/lib/energy';
import { ChevronDownIcon } from '../../../Icons';

interface StaticReferenceTableProps {
  operator: OperatorInfo;
}

export function StaticReferenceTable({ operator }: StaticReferenceTableProps) {
  const [open, setOpen] = useState(false);
  const g11Rate = operator.g11EnergyBrutto + operator.distFeeBrutto;

  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#tabela-zuzycia') {
        setOpen(true);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  return (
    <section
      id="tabela-zuzycia"
      className="section-rule-tight"
      aria-label="Tabela referencyjna zużycia prądu 30 urządzeń domowych"
    >
      <details
        className="ref-table-disclosure"
        open={open}
        onToggle={(e) => setOpen(e.currentTarget.open)}
      >
        <summary className="ref-table-summary">
          <span>
            <strong>
              Tabela zużycia wszystkich {APPLIANCE_CATALOG.length} sprzętów ({operator.name})
            </strong>
            <span className="ref-table-summary-sub">
              Katalogowe wartości średnie (niezależne od Twoich ustawień powyżej) · stawka G11 ok. {g11Rate.toFixed(2).replace('.', ',')} zł/kWh brutto, bez opłat stałych
            </span>
          </span>
          <span className="faq-chevron" aria-hidden="true">
            <ChevronDownIcon size={16} />
          </span>
        </summary>

        <div className="ref-table-wrap">
          <table className="ref-table">
            <caption className="sr-only">
              Orientacyjne roczne zużycie prądu i koszt w taryfie G11 ({operator.name}) dla 30 urządzeń domowych
            </caption>
            <thead>
              <tr>
                <th scope="col">Urządzenie</th>
                <th scope="col">Typowy profil</th>
                <th scope="col" className="num">Rocznie (kWh)</th>
                <th scope="col" className="num">Mies. G11</th>
                <th scope="col" className="num">Rok G11</th>
                <th scope="col">Do przełożenia?</th>
              </tr>
            </thead>
            <tbody>
              {APPLIANCE_ROOM_ORDER.map((roomId) => {
                const meta = APPLIANCE_ROOM_META[roomId];
                const specs = APPLIANCE_CATALOG.filter((s) => s.room === roomId);
                return (
                  <Fragment key={roomId}>
                    <tr className="ref-table-room-row">
                      <td colSpan={6}>
                        {meta.title} ({specs.length})
                      </td>
                    </tr>
                    {specs.map((spec) => {
                      const annualKwh = computeApplianceAnnualKwh(spec, {
                        tier: 'mid',
                        usage: spec.defaultUsage,
                      });
                      const annualPln = Math.round(annualKwh * g11Rate);
                      const monthlyPln = Math.round(annualPln / 12);
                      return (
                        <tr key={spec.id}>
                          <td>{spec.name}</td>
                          <td>
                            {formatApplianceUsageSummary(spec, {
                              tier: 'mid',
                              usage: spec.defaultUsage,
                            })}
                          </td>
                          <td className="num">
                            {annualKwh.toLocaleString('pl-PL')} kWh
                          </td>
                          <td className="num">ok. {monthlyPln} zł</td>
                          <td className="num">
                            {annualPln.toLocaleString('pl-PL')} zł
                          </td>
                          <td>
                            {spec.group === 'shiftable'
                              ? 'Tak (G12w / dynamiczna)'
                              : spec.group === 'baseload'
                                ? 'Nie (praca 24h)'
                                : 'Częściowo'}
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
