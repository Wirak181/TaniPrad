'use client';

import type { ChangeEvent, FormEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeUserBills,
  type BillEntryKind,
  type BillTariffType,
  type OperatorId,
  type UserBillEntry,
} from '@/lib/energy';
import { dedupeBillsByPeriod, sanitizeBillEntries } from './formatters';
import {
  BILLS_STORAGE_KEY,
  BILL_PERIOD_RE,
  MAX_BILLS_IMPORT_BYTES,
  MAX_BILL_AMOUNT_PLN,
  MAX_BILL_KWH,
  SAMPLE_BILLS,
  type BillsChartMode,
} from './types';

export interface BillsNotice {
  text: string;
  tone: 'ok' | 'warn' | 'error';
}

export interface BillsUndoState {
  label: string;
  prevBills: UserBillEntry[];
}

export interface PendingBillsImport {
  bills: UserBillEntry[];
  skipped: number;
  duplicatePeriods: number;
}

export function useLocalBills(operatorId: OperatorId, todayDate: string) {
  const defaultPeriod = /^\d{4}-\d{2}/.test(todayDate)
    ? todayDate.slice(0, 7)
    : '2026-12';
  const [bills, setBills] = useState<UserBillEntry[]>([]);
  const [billsHydrated, setBillsHydrated] = useState(false);
  const [billPeriod, setBillPeriod] = useState(defaultPeriod);
  const [billKwhInput, setBillKwhInput] = useState('320');
  const [billAmountInput, setBillAmountInput] = useState('365');
  const [billTariff, setBillTariff] = useState<BillTariffType>('G11');
  const [billMonthsCount, setBillMonthsCount] = useState<1 | 2 | 6 | 12>(1);
  const [billEntryKind, setBillEntryKind] = useState<BillEntryKind>('actual');
  const [billsChartMode, setBillsChartMode] = useState<BillsChartMode>('monthly');
  const [billsNotice, setBillsNotice] = useState<BillsNotice | null>(null);
  const [billsUndo, setBillsUndo] = useState<BillsUndoState | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingBillsImport | null>(
    null,
  );
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const rawBills = window.localStorage.getItem(BILLS_STORAGE_KEY);
      if (rawBills) {
        const parsedBills: unknown = JSON.parse(rawBills);
        if (Array.isArray(parsedBills)) {
          setBills(sanitizeBillEntries(parsedBills, false).bills);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setBillsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!billsHydrated) return;
    try {
      window.localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
    } catch {
      // ignore storage errors
    }
  }, [bills, billsHydrated]);

  const sortedBills = useMemo(
    () => [...bills].sort((a, b) => a.period.localeCompare(b.period)),
    [bills],
  );
  const uniquePeriodBills = useMemo(() => dedupeBillsByPeriod(bills), [bills]);
  const duplicateBillPeriods = bills.length - uniquePeriodBills.length;

  const hasBillPeriodGaps = useMemo(() => {
    if (uniquePeriodBills.length < 2) return false;
    const monthIdx = uniquePeriodBills
      .map((b) => {
        const [year, month] = b.period.split('-').map(Number);
        return year * 12 + (month - 1);
      })
      .sort((a, b) => a - b);
    return monthIdx[monthIdx.length - 1] - monthIdx[0] + 1 !== monthIdx.length;
  }, [uniquePeriodBills]);

  const billsAnalysis = useMemo(
    () => analyzeUserBills(uniquePeriodBills, operatorId),
    [uniquePeriodBills, operatorId],
  );

  const billsChartPoints = useMemo(
    () =>
      sortedBills.map((b) => {
        const months = b.monthsCount && b.monthsCount > 0 ? b.monthsCount : 1;
        return {
          bill: b,
          months,
          value:
            billsChartMode === 'monthly'
              ? Number((b.amountPln / months).toFixed(2))
              : Number((b.amountPln / b.kwh).toFixed(2)),
        };
      }),
    [sortedBills, billsChartMode],
  );

  const billsRefVal =
    billsChartMode === 'rate' ? billsAnalysis.effectiveReferenceRatePerKwh : null;
  const maxBillChartVal = Math.max(
    ...billsChartPoints.map((p) => p.value),
    billsRefVal ?? 0,
    1,
  );

  function handleAddBill(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const period = billPeriod.trim();
    const kwh = Number(billKwhInput.replace(',', '.'));
    const amountPln = Number(billAmountInput.replace(',', '.'));

    if (!BILL_PERIOD_RE.test(period)) {
      setBillsNotice({
        text: 'Podaj okres w formacie RRRR-MM (np. 2026-12).',
        tone: 'error',
      });
      return;
    }
    if (
      !Number.isFinite(kwh) ||
      kwh <= 0 ||
      kwh > MAX_BILL_KWH ||
      !Number.isFinite(amountPln) ||
      amountPln <= 0 ||
      amountPln > MAX_BILL_AMOUNT_PLN
    ) {
      setBillsNotice({
        text: `Zużycie (1–${MAX_BILL_KWH} kWh) i kwota (1–${MAX_BILL_AMOUNT_PLN} zł) muszą być dodatnie i w realnym zakresie.`,
        tone: 'error',
      });
      return;
    }

    const entry: UserBillEntry = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      period,
      kwh: Number(kwh.toFixed(1)),
      amountPln: Number(amountPln.toFixed(2)),
      tariff: billTariff,
      monthsCount: billMonthsCount,
      entryKind: billEntryKind,
    };
    const periodAlreadyExists = bills.some((item) => item.period === period);
    setBills((prev) => [...prev, entry]);
    setBillsUndo(null);
    setBillsNotice(
      periodAlreadyExists
        ? {
            text: `Zapisano rachunek za okres ${period}. Uwaga: masz już wpis z tego okresu — do analizy liczony jest ostatni wpis.`,
            tone: 'warn',
          }
        : {
            text: `Zapisano rachunek za okres ${period} wyłącznie w pamięci tej przeglądarki.`,
            tone: 'ok',
          },
    );
  }

  function addDirectBill(entryInput: Omit<UserBillEntry, 'id'>) {
    const entry: UserBillEntry = {
      ...entryInput,
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    const periodAlreadyExists = bills.some((item) => item.period === entry.period);
    setBills((prev) => [...prev, entry]);
    setBillsUndo(null);
    setBillsNotice(
      periodAlreadyExists
        ? {
            text: `Zapisano odczyt z licznika za okres ${entry.period}. Uwaga: masz już wpis z tego okresu — do analizy liczony jest ostatni wpis.`,
            tone: 'warn',
          }
        : {
            text: `Zapisano odczyt z licznika za okres ${entry.period} wyłącznie w pamięci tej przeglądarki.`,
            tone: 'ok',
          },
    );
  }

  function handleDeleteBill(id: string) {
    const target = bills.find((item) => item.id === id);
    if (!target) return;
    const prevBills = bills;
    setBills((prev) => prev.filter((item) => item.id !== id));
    setBillsUndo({
      label: `Usunięto rachunek za okres ${target.period}.`,
      prevBills,
    });
    setBillsNotice(null);
  }

  function handleLoadSampleBills() {
    const prevBills = bills;
    setBills(SAMPLE_BILLS);
    setBillsUndo({
      label:
        prevBills.length > 0
          ? `Wczytano 4 przykładowe rachunki (zastąpiono ${prevBills.length} własnych).`
          : 'Wczytano 4 przykładowe rachunki miesięczne.',
      prevBills,
    });
    setPendingImport(null);
    setBillsNotice(null);
  }

  function handleClearBills() {
    if (bills.length === 0) return;
    const prevBills = bills;
    setBills([]);
    setBillsUndo({
      label: `Usunięto wszystkie rachunki (${prevBills.length}).`,
      prevBills,
    });
    setPendingImport(null);
    setBillsNotice(null);
  }

  function handleUndoBills() {
    if (!billsUndo) return;
    setBills(billsUndo.prevBills);
    setBillsUndo(null);
    setBillsNotice({
      text: 'Przywrócono poprzednią listę rachunków.',
      tone: 'ok',
    });
  }

  function dismissBillsUndo() {
    setBillsUndo(null);
  }

  function handleExportBills() {
    const payload = JSON.stringify(sortedBills, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taniprad-rachunki-${todayDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBillsNotice({
      text: 'Wyeksportowano kopię rachunków do pliku JSON.',
      tone: 'ok',
    });
  }

  function applyImportedBills(
    imported: UserBillEntry[],
    skipped: number,
    duplicatePeriods: number,
    prevBills: UserBillEntry[],
  ) {
    setBills(imported);
    setPendingImport(null);
    const notes = [`Wczytano ${imported.length} rachunków z kopii zapasowej JSON.`];
    if (duplicatePeriods > 0) {
      notes.push(
        `Duplikaty okresów: ${duplicatePeriods} — zostawiono ostatni wpis z każdego okresu.`,
      );
    }
    if (skipped > 0) {
      notes.push(`Pominięto ${skipped} nieprawidłowych wpisów.`);
    }
    const summary = notes.join(' ');
    if (prevBills.length > 0) {
      setBillsUndo({ label: summary, prevBills });
      setBillsNotice(null);
    } else {
      setBillsUndo(null);
      setBillsNotice({
        text: summary,
        tone: skipped > 0 || duplicatePeriods > 0 ? 'warn' : 'ok',
      });
    }
  }

  function handleConfirmImport() {
    if (!pendingImport) return;
    applyImportedBills(
      pendingImport.bills,
      pendingImport.skipped,
      pendingImport.duplicatePeriods,
      bills,
    );
  }

  function handleCancelImport() {
    setPendingImport(null);
    setBillsNotice({
      text: 'Anulowano wczytywanie kopii — obecne rachunki bez zmian.',
      tone: 'warn',
    });
  }

  async function handleImportBills(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BILLS_IMPORT_BYTES) {
        setBillsNotice({
          text: 'Plik kopii jest za duży (limit 1 MB). Wybierz plik wyeksportowany z tej strony.',
          tone: 'error',
        });
        return;
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        setBillsNotice({
          text: 'Nieprawidłowy plik kopii (oczekiwano listy rachunków JSON).',
          tone: 'error',
        });
        return;
      }
      const {
        bills: imported,
        skipped,
        duplicatePeriods,
      } = sanitizeBillEntries(parsed, true);
      if (imported.length === 0) {
        setBillsNotice({
          text: 'Plik nie zawiera poprawnych wpisów rachunków.',
          tone: 'error',
        });
        return;
      }
      if (bills.length > 0) {
        setPendingImport({ bills: imported, skipped, duplicatePeriods });
        setBillsNotice(null);
        return;
      }
      applyImportedBills(imported, skipped, duplicatePeriods, []);
    } catch {
      setBillsNotice({
        text: 'Nie udało się odczytać pliku JSON.',
        tone: 'error',
      });
    } finally {
      e.target.value = '';
    }
  }

  return {
    sortedBills,
    duplicateBillPeriods,
    hasBillPeriodGaps,
    billsAnalysis,
    billsChartPoints,
    billsRefVal,
    maxBillChartVal,
    billPeriod,
    setBillPeriod,
    billKwhInput,
    setBillKwhInput,
    billAmountInput,
    setBillAmountInput,
    billTariff,
    setBillTariff,
    billMonthsCount,
    setBillMonthsCount,
    billEntryKind,
    setBillEntryKind,
    billsChartMode,
    setBillsChartMode,
    billsNotice,
    billsUndo,
    pendingImport,
    importInputRef,
    handleAddBill,
    addDirectBill,
    handleDeleteBill,
    handleLoadSampleBills,
    handleClearBills,
    handleUndoBills,
    dismissBillsUndo,
    handleExportBills,
    handleImportBills,
    handleConfirmImport,
    handleCancelImport,
  };
}
