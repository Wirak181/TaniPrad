'use client';

import { useEffect, useRef, useState } from 'react';
import { OPERATORS, type OperatorId } from '@/lib/energy';
import { ChevronDownIcon } from '../Icons';
import type { ZipStatusTone } from './useDashboardPrefs';

interface OperatorDropdownProps {
  operatorId: OperatorId;
  operatorSavedByUser: boolean;
  pageSlug: string;
  zipInput: string;
  zipTone: ZipStatusTone;
  regionNote: string;
  onSelectOperator: (op: OperatorId, note?: string) => void;
  onZipChange: (val: string) => void;
  onOpenMap: () => void;
}

export function OperatorDropdown({
  operatorId,
  operatorSavedByUser,
  pageSlug,
  zipInput,
  zipTone,
  regionNote,
  onSelectOperator,
  onZipChange,
  onOpenMap,
}: OperatorDropdownProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const operator = OPERATORS[operatorId];

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  return (
    <div className="op-dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        className="op-dropdown-trigger"
        aria-expanded={open}
        aria-controls="operator-dropdown"
        onClick={() => setOpen((v) => !v)}
      >
        <span>{operator.name}</span>
        <ChevronDownIcon size={14} />
      </button>
      {open && (
        <div
          id="operator-dropdown"
          className="op-dropdown-panel"
          role="dialog"
          aria-label="Wybierz operatora prądu"
        >
          <div className="op-dropdown-title">
            {!operatorSavedByUser && !pageSlug
              ? 'Domyślnie: Tauron — wybierz region'
              : 'Twój operator prądu'}
          </div>
          <div className="op-dropdown-chips">
            {Object.values(OPERATORS).map((op) => (
              <button
                key={op.id}
                type="button"
                className={`op-chip ${operatorId === op.id ? 'active' : ''}`}
                onClick={() => {
                  onSelectOperator(op.id, op.region);
                  setOpen(false);
                }}
              >
                {op.name}
              </button>
            ))}
          </div>
          <div className="op-dropdown-zip-row">
            <label htmlFor="header-zip" className="op-dropdown-hint">
              Kod pocztowy (XX-XXX)
            </label>
            <input
              id="header-zip"
              className="zip-mini mono"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              placeholder="np. 30-001"
              aria-invalid={zipTone === 'error' || undefined}
              value={zipInput}
              onChange={(e) => onZipChange(e.target.value)}
            />
            {zipInput.length > 0 && (
              <div
                className={`op-dropdown-zip-status is-${zipTone}`}
                role={zipTone === 'error' ? 'alert' : 'status'}
              >
                {regionNote}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setOpen(false);
              onOpenMap();
            }}
          >
            Otwórz mapę regionów
          </button>
        </div>
      )}
    </div>
  );
}
