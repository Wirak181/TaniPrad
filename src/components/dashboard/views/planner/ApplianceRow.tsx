'use client';

import { useEffect, useState } from 'react';
import {
  formatApplianceUsageSummary,
  formatUsageNumber,
  type ApplianceAgeTier,
  type ApplianceId,
  type ApplianceSpec,
  type ApplianceUserState,
} from '@/lib/appliances';
import { ChevronDownIcon } from '../../../Icons';
import { ApplianceIcon } from './ApplianceIcon';

const TIERS: readonly ApplianceAgeTier[] = ['new', 'mid', 'old'];

interface ApplianceRowProps {
  spec: ApplianceSpec;
  state: ApplianceUserState;
  monthlyPln: number;
  annualKwh: number;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleEnabled: (id: ApplianceId) => void;
  onUpdate: (
    id: ApplianceId,
    patch: Partial<Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh'>>,
  ) => void;
}

export function ApplianceRow({
  spec,
  state,
  monthlyPln,
  annualKwh,
  isOpen,
  onToggleOpen,
  onToggleEnabled,
  onUpdate,
}: ApplianceRowProps) {
  const [customText, setCustomText] = useState(
    state.customAnnualKwh !== undefined ? String(state.customAnnualKwh) : '',
  );
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    setCustomText(
      state.customAnnualKwh !== undefined ? String(state.customAnnualKwh) : '',
    );
    setCustomError(null);
  }, [state.customAnnualKwh]);

  return (
    <div
      id={`audit-row-${spec.id}`}
      className={`audit-row ${state.enabled ? '' : 'is-off'}`}
      style={{ scrollMarginTop: '5.5rem' }}
    >
      <div className="audit-row-main">
        <label className="audit-row-label">
          <input
            type="checkbox"
            checked={state.enabled}
            onChange={() => onToggleEnabled(spec.id)}
          />
          <span className="planner-device-icon">
            <ApplianceIcon id={spec.id} size={18} />
          </span>
          <span className="audit-row-name">{spec.name}</span>
        </label>

        <span className="audit-row-summary">
          {formatApplianceUsageSummary(spec, state)}
        </span>

        <span className="audit-row-cost tabular">
          {state.enabled ? `ok. ${Math.round(monthlyPln)} zł/mies.` : '—'}
        </span>

        <button
          type="button"
          className={`audit-adjust-btn ${isOpen ? 'is-open' : ''}`}
          aria-expanded={isOpen}
          onClick={onToggleOpen}
        >
          Dostosuj
          <ChevronDownIcon size={12} />
        </button>
      </div>

      {isOpen && (
        <div className="audit-row-drawer">
          <div className="audit-drawer-block">
            <span className="audit-drawer-label">Typ / wariant</span>
            <div className="seg-group" role="group" aria-label={`Wariant: ${spec.name}`}>
              {TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className={`seg-btn ${state.tier === tier ? 'active' : ''}`}
                  onClick={() =>
                    onUpdate(spec.id, { tier, customAnnualKwh: undefined })
                  }
                >
                  {spec.tierLabels[tier]}
                </button>
              ))}
            </div>
          </div>

          {spec.minUsage !== spec.maxUsage ? (
            <div className="audit-drawer-block">
              <span className="audit-drawer-label">
                Użycie: {spec.unitLabel}
              </span>
              <div className="audit-stepper">
                <button
                  type="button"
                  className="audit-stepper-btn"
                  aria-label={`Zmniejsz ${spec.name}`}
                  disabled={state.usage <= spec.minUsage}
                  onClick={() =>
                    onUpdate(spec.id, {
                      usage: state.usage - spec.stepUsage,
                      customAnnualKwh: undefined,
                    })
                  }
                >
                  −
                </button>
                <span className="audit-stepper-val tabular">{formatUsageNumber(state.usage)} {spec.unitLabel.split(' ')[0]}</span>
                <button
                  type="button"
                  className="audit-stepper-btn"
                  aria-label={`Zwiększ ${spec.name}`}
                  disabled={state.usage >= spec.maxUsage}
                  onClick={() =>
                    onUpdate(spec.id, {
                      usage: state.usage + spec.stepUsage,
                      customAnnualKwh: undefined,
                    })
                  }
                >
                  +
                </button>
              </div>
            </div>
          ) : (
            <div className="audit-drawer-block">
              <span className="audit-drawer-label">
                Skala: {spec.unitLabel}
              </span>
              <span className="audit-drawer-hint">
                Zmień wariant obok albo wpisz własne kWh/rok.
              </span>
            </div>
          )}

          <div className="audit-drawer-block">
            <label htmlFor={`custom-kwh-${spec.id}`} className="audit-drawer-label">
              Własne kWh/rok (z etykiety)
            </label>
            <input
              id={`custom-kwh-${spec.id}`}
              className="bills-input audit-custom-kwh tabular"
              type="number"
              inputMode="numeric"
              min="10"
              max="50000"
              placeholder={String(annualKwh)}
              aria-invalid={Boolean(customError) || undefined}
              value={customText}
              onChange={(e) => {
                const raw = e.target.value;
                setCustomText(raw);
                const trimmed = raw.trim();
                if (trimmed === '') {
                  setCustomError(null);
                  onUpdate(spec.id, { customAnnualKwh: undefined });
                  return;
                }
                const num = Number(trimmed);
                if (!Number.isFinite(num) || num < 10 || num > 50000) {
                  setCustomError('Zakres: 10–50 000 kWh/rok');
                  return;
                }
                setCustomError(null);
                onUpdate(spec.id, { customAnnualKwh: Math.round(num) });
              }}
            />
            {customError && (
              <span className="field-error-note" role="alert">
                {customError}
              </span>
            )}
          </div>

          <div className="audit-drawer-hint">
            <div>{spec.tierHint[state.tier]}</div>
            <div>Wskazówka: {spec.g11Tip}</div>
          </div>
        </div>
      )}
    </div>
  );
}
