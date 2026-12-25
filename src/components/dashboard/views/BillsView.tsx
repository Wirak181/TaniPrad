'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react';
import type {
  UserBillsAnalysis,
  BillTariffType,
  OperatorInfo,
  UserBillEntry,
} from '@/lib/energy';
import type { MeterCsvProfile } from '@/lib/meterCsv';
import type { SeoPageConfig } from '@/lib/seo';
import { UndoIcon } from '../../Icons';
import { NextStepBar } from '../NextStepBar';
import { fmtPln } from '../formatters';
import {
  MAX_BILL_AMOUNT_PLN,
  MAX_BILL_KWH,
  type BillsChartMode,
} from '../types';
import type {
  BillsNotice,
  BillsUndoState,
  PendingBillsImport,
} from '../useLocalBills';
import { MeterCsvPanel } from './MeterCsvPanel';

interface BillsViewProps {
  page: SeoPageConfig;
  operator: OperatorInfo;
  sortedBills: UserBillEntry[];
  duplicateBillPeriods: number;
  hasBillPeriodGaps: boolean;
  billsAnalysis: UserBillsAnalysis;
  billsChartPoints: Array<{
    bill: UserBillEntry;
    months: number;
    value: number;
  }>;
  billsRefVal: number | null;
  maxBillChartVal: number;
  billPeriod: string;
  onChangeBillPeriod: (v: string) => void;
  billKwhInput: string;
  onChangeBillKwh: (v: string) => void;
  billAmountInput: string;
  onChangeBillAmount: (v: string) => void;
  billTariff: BillTariffType;
  onChangeBillTariff: (v: BillTariffType) => void;
  billMonthsCount: 1 | 2 | 6 | 12;
  onChangeBillMonths: (v: 1 | 2 | 6 | 12) => void;
  billsChartMode: BillsChartMode;
  onChangeBillsChartMode: (m: BillsChartMode) => void;
  billsNotice: BillsNotice | null;
  billsUndo: BillsUndoState | null;
  pendingImport: PendingBillsImport | null;
  importInputRef: RefObject<HTMLInputElement | null>;
  onAddBill: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteBill: (id: string) => void;
  onLoadSampleBills: () => void;
  onClearBills: () => void;
  onUndoBills: () => void;
  onDismissBillsUndo: () => void;
  onExportBills: () => void;
  onImportBills: (e: ChangeEvent<HTMLInputElement>) => void;
  onConfirmImport: () => void;
  onCancelImport: () => void;
  billsSubmode: 'manual' | 'csv';
  onChangeBillsSubmode: (m: 'manual' | 'csv') => void;
  onOpenPlanner: () => void;
  onOpenToday: () => void;
  onTransferMeterToPvBess: (profile: MeterCsvProfile) => void;
}

export function BillsView({
  page,
  operator,
  sortedBills,
  duplicateBillPeriods,
  hasBillPeriodGaps,
  billsAnalysis,
  billsChartPoints,
  billsRefVal,
  maxBillChartVal,
  billPeriod,
  onChangeBillPeriod,
  billKwhInput,
  onChangeBillKwh,
  billAmountInput,
  onChangeBillAmount,
  billTariff,
  onChangeBillTariff,
  billMonthsCount,
  onChangeBillMonths,
  billsChartMode,
  onChangeBillsChartMode,
  billsNotice,
  billsUndo,
  pendingImport,
  importInputRef,
  onAddBill,
  onDeleteBill,
  onLoadSampleBills,
  onClearBills,
  onUndoBills,
  onDismissBillsUndo,
  onExportBills,
  onImportBills,
  onConfirmImport,
  onCancelImport,
  billsSubmode,
  onChangeBillsSubmode,
  onOpenPlanner,
  onOpenToday,
  onTransferMeterToPvBess,
}: BillsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [hasSavedMeterProfile, setHasSavedMeterProfile] = useState(false);

  useEffect(() => {
    if (sortedBills.length === 0) setConfirmClear(false);
  }, [sortedBills.length]);

  const noticeClass =
    billsNotice?.tone === 'error'
      ? 'accent-note peak'
      : billsNotice?.tone === 'warn'
        ? 'accent-note warn'
        : 'accent-note ok';
  return (
    <>
      <header className="hero-header">
        <div className="hero-eyebrow">
          REJESTR LOKALNY (LOCALSTORAGE) · {operator.name}
        </div>
        <h1>
          {page.defaultTab === 'bills'
            ? page.h1
            : 'Moje rachunki za prąd — prywatna analiza'}
        </h1>
        <p className="hero-subtitle">
          Zapisuj faktury wyłącznie w pamięci tej przeglądarki lub wgraj plik
          CSV z licznika zdalnego odczytu (eLicznik / Mój Licznik / eBOK).
        </p>
        <div
          className="seg-group bills-mode-switch"
          role="group"
          aria-label="Tryb analizy rachunków"
        >
          <button
            type="button"
            className={`seg-btn ${billsSubmode === 'manual' ? 'active' : ''}`}
            onClick={() => onChangeBillsSubmode('manual')}
          >
            Wpisy z faktur
          </button>
          <button
            type="button"
            className={`seg-btn ${billsSubmode === 'csv' ? 'active' : ''}`}
            onClick={() => onChangeBillsSubmode('csv')}
          >
            Analiza z licznika (CSV)
            {hasSavedMeterProfile && (
              <span
                className="meter-badge-dot"
                aria-label="Zapisany profil"
                title="Masz zapisany profil z licznika"
              />
            )}
          </button>
        </div>
      </header>

      {billsSubmode === 'csv' ? (
        <MeterCsvPanel
          operator={operator}
          onTransferToPvBess={onTransferMeterToPvBess}
          onSwitchToManualBills={() => onChangeBillsSubmode('manual')}
          onProfileStateChange={setHasSavedMeterProfile}
        />
      ) : (
        <>
      <section className="section-rule" aria-label="Dodaj nowy rachunek za prąd">
        <div className="section-head-row">
          <div>
            <h2 className="section-heading">Dodaj rachunek</h2>
            <p className="section-sub">
              Wpisuj faktury z rzeczywistego odczytu licznika (bez numeru
              klienta, adresu ani PPE). Unikaj samych prognoz i wyrównań —
              potrafią zawyżyć stawkę za kWh i skłonić do pochopnej zmiany
              taryfy.
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={onLoadSampleBills}>
            Wczytaj 4 przykładowe
          </button>
        </div>

        <form className="bills-form" onSubmit={onAddBill}>
          <div>
            <label htmlFor="bill-period" className="field-label">
              Okres (RRRR-MM)
            </label>
            <input
              id="bill-period"
              className="bills-input mono"
              type="month"
              value={billPeriod}
              onChange={(e) => onChangeBillPeriod(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="bill-kwh" className="field-label">
              Zużycie (kWh)
            </label>
            <input
              id="bill-kwh"
              className="bills-input tabular"
              type="number"
              inputMode="decimal"
              min="1"
              max={MAX_BILL_KWH}
              step="0.1"
              placeholder="np. 320"
              value={billKwhInput}
              onChange={(e) => onChangeBillKwh(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="bill-amount" className="field-label">
              Kwota (zł)
            </label>
            <input
              id="bill-amount"
              className="bills-input tabular"
              type="number"
              inputMode="decimal"
              min="1"
              max={MAX_BILL_AMOUNT_PLN}
              step="0.01"
              placeholder="np. 365.00"
              value={billAmountInput}
              onChange={(e) => onChangeBillAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="bill-tariff" className="field-label">
              Taryfa
            </label>
            <select
              id="bill-tariff"
              value={billTariff}
              onChange={(e) => onChangeBillTariff(e.target.value as BillTariffType)}
            >
              <option value="G11">G11</option>
              <option value="G12">G12</option>
              <option value="G12w">G12w</option>
              <option value="dynamic">Dynamiczna</option>
            </select>
          </div>
          <div>
            <label htmlFor="bill-months" className="field-label">
              Okres faktury
            </label>
            <select
              id="bill-months"
              value={billMonthsCount}
              onChange={(e) =>
                onChangeBillMonths(Number(e.target.value) as 1 | 2 | 6 | 12)
              }
            >
              <option value={1}>1 miesiąc</option>
              <option value={2}>2 miesiące</option>
              <option value={6}>6 miesięcy (prognoza)</option>
              <option value={12}>12 miesięcy (rozliczenie)</option>
            </select>
          </div>
          <button type="submit" className="btn-primary">
            Dodaj
          </button>
        </form>

        {billsNotice && (
          <div
            className={noticeClass}
            role={billsNotice.tone === 'error' ? 'alert' : 'status'}
            style={{ marginTop: '1rem' }}
          >
            {billsNotice.text}
          </div>
        )}

        {billsUndo && (
          <div className="undo-banner" role="status" style={{ marginTop: '1rem' }}>
            <span>{billsUndo.label}</span>
            <div className="undo-banner-actions">
              <button type="button" className="btn-ghost" onClick={onUndoBills}>
                <UndoIcon size={14} />
                Cofnij
              </button>
              <button
                type="button"
                className="text-link-btn"
                onClick={onDismissBillsUndo}
              >
                Zamknij
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="section-rule" aria-label="Podsumowanie analizy rachunków">
        <h2 className="section-heading">
          Analiza Twoich kosztów ({operator.name})
        </h2>
        {sortedBills.length === 0 ? (
          <div className="bills-empty-state" style={{ marginTop: '1rem' }}>
            <p className="section-sub tabular">
              Dodaj pierwszą fakturę powyżej albo wczytaj 4 przykładowe rachunki,
              aby zobaczyć realną stawkę za kWh, udział opłat stałych i porównanie
              z taryfą G11 ({operator.name}: ~{fmtPln(billsAnalysis.operatorReferenceRate)}
              /kWh zmienne + ~{billsAnalysis.estimatedFixedMonthlyPln.toFixed(0)}{' '}
              zł/mies. opłat stałych).
            </p>
            <button
              type="button"
              className="btn-ghost"
              onClick={onLoadSampleBills}
            >
              Wczytaj 4 przykładowe rachunki
            </button>
          </div>
        ) : (
          <>
            <p className="section-sub tabular">
              Zmienna G11: {fmtPln(billsAnalysis.operatorReferenceRate)}/kWh · opłaty
              stałe: ~{billsAnalysis.estimatedFixedMonthlyPln.toFixed(0)} zł/mies. ·
              pełna ref. G11:{' '}
              {fmtPln(billsAnalysis.effectiveReferenceRatePerKwh)}/kWh.
            </p>

            <div className="bills-kpi-grid">
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">Twoja realna stawka</div>
                <div className="sub-metric-val tabular">
                  {fmtPln(billsAnalysis.effectiveRatePerKwh)} / kWh
                </div>
              </div>
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">Vs pełna G11 (ze stałymi)</div>
                <div
                  className={`sub-metric-val tabular ${
                    billsAnalysis.diffVsEffectiveReferencePct <= 0
                      ? 'c-green'
                      : billsAnalysis.diffVsEffectiveReferencePct > 8
                        ? 'c-red'
                        : ''
                  }`}
                >
                  {billsAnalysis.diffVsEffectiveReferencePct > 0 ? '+' : ''}
                  {billsAnalysis.diffVsEffectiveReferencePct}%
                </div>
              </div>
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">Prognoza roczna (zł)</div>
                <div className="sub-metric-val tabular">
                  {billsAnalysis.projectedAnnualPln.toLocaleString('pl-PL')} zł
                </div>
              </div>
              <div className="sub-metric-item">
                <div className="sub-metric-lbl">Prognoza roczna (kWh)</div>
                <div className="sub-metric-val tabular">
                  {billsAnalysis.projectedAnnualKwh.toLocaleString('pl-PL')} kWh
                </div>
              </div>
            </div>

            <ul className="insights-list">
              {billsAnalysis.insights.map((text, idx) => (
                <li key={idx}>{text}</li>
              ))}
              {duplicateBillPeriods > 0 && (
                <li>
                  Duplikaty okresów ({duplicateBillPeriods}): do analizy liczony jest
                  ostatni wpis z każdego okresu.
                </li>
              )}
              {hasBillPeriodGaps && (
                <li>
                  Prognoza roczna jest orientacyjna: wpisane okresy nie są ciągłe.
                </li>
              )}
            </ul>
          </>
        )}
      </section>

      {sortedBills.length > 0 && (
        <section className="section-rule" aria-label="Historia zapisanych rachunków">
          <div className="section-head-row">
            <div>
              <h2 className="section-heading">
                Historia rachunków ({sortedBills.length})
              </h2>
              <p className="section-sub">
                Układ chronologiczny z pamięci tej przeglądarki.
                {billsAnalysis.trendPct !== null && (
                  <span className="mono">
                    {' '}
                    · Trend:{' '}
                    {billsAnalysis.trendPct > 0
                      ? `+${billsAnalysis.trendPct}%`
                      : `${billsAnalysis.trendPct}%`}{' '}
                    kWh
                  </span>
                )}
              </p>
            </div>
            <div className="seg-group" role="group" aria-label="Tryb wykresu rachunków">
              <button
                type="button"
                className={`seg-btn ${billsChartMode === 'monthly' ? 'active' : ''}`}
                onClick={() => onChangeBillsChartMode('monthly')}
              >
                Koszt / mies. (zł)
              </button>
              <button
                type="button"
                className={`seg-btn ${billsChartMode === 'rate' ? 'active' : ''}`}
                onClick={() => onChangeBillsChartMode('rate')}
              >
                Stawka (zł/kWh)
              </button>
            </div>
          </div>

          <div className="bills-chart-wrap" aria-label="Wykres zapisanych rachunków">
            <div className="bills-bars-stage">
              {billsRefVal !== null && (
                <div
                  className="bills-ref-line"
                  style={{
                    bottom: `${Math.min(100, Math.round((billsRefVal / maxBillChartVal) * 100))}%`,
                  }}
                >
                  <span className="bills-ref-tag">
                    Pełna G11: {fmtPln(billsRefVal)}/kWh
                  </span>
                </div>
              )}
              {billsChartPoints.map(({ bill, months, value }) => {
                const hPct = Math.max(
                  8,
                  Math.round((value / maxBillChartVal) * 100),
                );
                return (
                  <div
                    key={bill.id}
                    className="bills-bar-col"
                    title={`${bill.period}: ${fmtPln(bill.amountPln)} (${months} mies., ${bill.kwh} kWh)`}
                  >
                    <div className="bills-bar-val">
                      {billsChartMode === 'monthly'
                        ? `${Math.round(value)} zł`
                        : fmtPln(value)}
                    </div>
                    <div className="bills-bar-track">
                      <div
                        className="bills-bar-fill"
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <div className="bills-bar-lbl">
                      {bill.period}
                      {months > 1 ? ` (${months}m)` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bills-table-wrap">
            <table className="bills-table">
              <thead>
                <tr>
                  <th>Okres</th>
                  <th className="num">Zużycie</th>
                  <th className="num">Kwota</th>
                  <th className="num">Realna stawka</th>
                  <th>Taryfa</th>
                  <th className="num">Akcja</th>
                </tr>
              </thead>
              <tbody>
                {sortedBills.map((b) => {
                  const rate = b.amountPln / b.kwh;
                  return (
                    <tr key={b.id}>
                      <td className="mono">
                        {b.period}
                        {(b.monthsCount ?? 1) > 1 ? ` (${b.monthsCount}m)` : ''}
                      </td>
                      <td className="num">
                        {b.kwh.toLocaleString('pl-PL')} kWh
                      </td>
                      <td className="num">{fmtPln(b.amountPln)}</td>
                      <td className="num">{fmtPln(rate)}/kWh</td>
                      <td>
                        {b.tariff === 'dynamic' ? 'Dynamiczna' : b.tariff}
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          onClick={() => onDeleteBill(b.id)}
                        >
                          Usuń
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="section-rule-tight" aria-label="Zarządzanie kopią danych">
        {pendingImport && (
          <div
            className="inline-confirm-bar"
            role="region"
            aria-label="Potwierdź wczytanie kopii"
            style={{ marginBottom: '1rem' }}
          >
            <span>
              Wczytanie pliku zastąpi obecne rachunki ({sortedBills.length}) nowymi (
              {pendingImport.bills.length}).
            </span>
            <div className="inline-confirm-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={onConfirmImport}
              >
                Zastąp rachunki
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={onCancelImport}
              >
                Anuluj
              </button>
            </div>
          </div>
        )}
        <div className="bills-toolbar">
          <button
            type="button"
            className="btn-ghost"
            onClick={onExportBills}
            disabled={sortedBills.length === 0}
          >
            Eksportuj kopię (JSON)
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => importInputRef.current?.click()}
          >
            Wczytaj kopię (JSON)
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={onImportBills}
            className="sr-only"
            aria-label="Wczytaj plik kopii rachunków JSON"
          />
          {confirmClear ? (
            <div className="inline-confirm-actions" role="group" aria-label="Potwierdź usunięcie wszystkich rachunków">
              <span className="inline-confirm-text">
                Usunąć wszystkie ({sortedBills.length})?
              </span>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => {
                  setConfirmClear(false);
                  onClearBills();
                }}
              >
                Tak, usuń
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmClear(false)}
              >
                Anuluj
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={() => setConfirmClear(true)}
              disabled={sortedBills.length === 0}
            >
              Usuń wszystkie rachunki
            </button>
          )}
        </div>
      </section>
        </>
      )}

      <NextStepBar
        title="Sprawdź, które urządzenia generują te rachunki"
        description="Przejdź do ankiety urządzeń (wczyta Twoją średnią miesięczną z wpisanych faktur)."
        primaryLabel="Sprawdź swoje urządzenia"
        onPrimary={onOpenPlanner}
        secondaryLabel="Porównaj taryfy na Ceny dziś"
        onSecondary={onOpenToday}
      />
    </>
  );
}
