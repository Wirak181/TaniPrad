'use client';

import { useEffect, useState } from 'react';
import {
  OPERATORS,
  detectOperatorByZip,
  isBorderlineZip,
  type OperatorId,
} from '@/lib/energy';
import {
  FONT_SCALE_STORAGE_KEY,
  OPERATOR_STORAGE_KEY,
  PLANNER_DEVICES_KEY,
  QUIET_HOURS_KEY,
  VALID_DEVICE_IDS,
  VALID_OPERATORS,
  type DeviceId,
  type FontTier,
} from './types';

export type ZipStatusTone = 'idle' | 'ok' | 'warn' | 'error';

function formatPolishZip(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 5);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}-${digits.slice(2)}`;
}

export function useDashboardPrefs(
  defaultOperator: OperatorId,
  pageSlug: string,
) {
  const [operatorId, setOperatorId] = useState<OperatorId>(defaultOperator);
  const [operatorSavedByUser, setOperatorSavedByUser] = useState(false);
  const [zipInput, setZipInput] = useState('');
  const [zipTone, setZipTone] = useState<ZipStatusTone>('idle');
  const [regionNote, setRegionNote] = useState(
    'Wpisz pełny kod pocztowy (XX-XXX), aby dopasować operatora (OSD).',
  );
  const [fontTier, setFontTier] = useState<FontTier>('normal');
  const [selectedDevices, setSelectedDevices] = useState<DeviceId[]>([
    'washer',
    'dishwasher',
    'dryer',
    'boiler',
  ]);
  const [flatQuietHours, setFlatQuietHours] = useState(false);

  useEffect(() => {
    try {
      const savedScale = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (savedScale === 'large') {
        setFontTier('large');
        document.documentElement.classList.add('large-font');
      } else if (savedScale === 'xlarge') {
        setFontTier('xlarge');
        document.documentElement.classList.add('xlarge-font');
      }

      const savedDevices = window.localStorage.getItem(PLANNER_DEVICES_KEY);
      if (savedDevices) {
        const parsed: unknown = JSON.parse(savedDevices);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (id): id is DeviceId =>
              typeof id === 'string' &&
              VALID_DEVICE_IDS.includes(id as DeviceId),
          );
          setSelectedDevices(valid);
        }
      }

      const savedQuiet = window.localStorage.getItem(QUIET_HOURS_KEY);
      if (savedQuiet === '1') setFlatQuietHours(true);

      const isOperatorSeoPage = pageSlug.startsWith('taryfa-dynamiczna-');
      if (!isOperatorSeoPage) {
        const savedOp = window.localStorage.getItem(OPERATOR_STORAGE_KEY);
        if (savedOp && VALID_OPERATORS.includes(savedOp as OperatorId)) {
          setOperatorId(savedOp as OperatorId);
          setOperatorSavedByUser(true);
          setRegionNote(OPERATORS[savedOp as OperatorId].region);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [pageSlug]);

  function cycleFontSize() {
    const next: FontTier =
      fontTier === 'normal'
        ? 'large'
        : fontTier === 'large'
          ? 'xlarge'
          : 'normal';
    setFontTier(next);
    document.documentElement.classList.remove('large-font', 'xlarge-font');
    if (next === 'large') document.documentElement.classList.add('large-font');
    if (next === 'xlarge') document.documentElement.classList.add('xlarge-font');
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  const fontButtonLabel =
    fontTier === 'normal' ? 'A+' : fontTier === 'large' ? 'A++' : 'A 100%';
  const fontButtonAria =
    fontTier === 'normal'
      ? 'Powiększ czcionkę (tryb czytelny 115%)'
      : fontTier === 'large'
        ? 'Powiększ czcionkę jeszcze bardziej (130%)'
        : 'Przywróć standardowy rozmiar czcionki (100%)';

  function persistOperator(op: OperatorId) {
    setOperatorId(op);
    setOperatorSavedByUser(true);
    try {
      window.localStorage.setItem(OPERATOR_STORAGE_KEY, op);
    } catch {
      // ignore storage errors
    }
  }

  function handleSelectOperator(op: OperatorId, note?: string) {
    persistOperator(op);
    setZipTone('idle');
    setRegionNote(note ?? OPERATORS[op].region);
  }

  function handleZipChange(rawVal: string) {
    const formatted = formatPolishZip(rawVal);
    setZipInput(formatted);
    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 0) {
      setZipTone('idle');
      setRegionNote('Wpisz pełny kod pocztowy (XX-XXX), aby dopasować operatora (OSD).');
      return;
    }
    if (digits.length < 5) {
      setZipTone('idle');
      setRegionNote('Wpisz pełne 5 cyfr kodu pocztowego (XX-XXX), aby dopasować operatora.');
      return;
    }
    const detected = detectOperatorByZip(formatted);
    if (detected) {
      persistOperator(detected);
      const borderline = isBorderlineZip(formatted);
      setZipTone(borderline ? 'warn' : 'ok');
      setRegionNote(
        borderline
          ? `Rozpoznano: ${OPERATORS[detected].name} (${OPERATORS[detected].region}). Uwaga: kod leży blisko granicy dwóch operatorów — potwierdź OSD na fakturze.`
          : `Rozpoznano: ${OPERATORS[detected].name} (${OPERATORS[detected].region}).`,
      );
    } else {
      setZipTone('error');
      setRegionNote(
        'Nie rozpoznano operatora dla tego kodu pocztowego — wybierz OSD ręcznie z listy.',
      );
    }
  }

  function toggleDevice(id: DeviceId) {
    setSelectedDevices((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(PLANNER_DEVICES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function toggleQuietHours(checked: boolean) {
    setFlatQuietHours(checked);
    try {
      window.localStorage.setItem(QUIET_HOURS_KEY, checked ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  return {
    operatorId,
    operatorSavedByUser,
    zipInput,
    zipTone,
    regionNote,
    fontTier,
    fontButtonLabel,
    fontButtonAria,
    selectedDevices,
    flatQuietHours,
    cycleFontSize,
    handleSelectOperator,
    handleZipChange,
    toggleDevice,
    toggleQuietHours,
  };
}
