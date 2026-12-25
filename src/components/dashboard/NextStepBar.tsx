'use client';

import { ArrowRightIcon } from '../Icons';

interface NextStepBarProps {
  kicker?: string;
  title: string;
  description: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export function NextStepBar({
  kicker = 'NASTĘPNY KROK',
  title,
  description,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: NextStepBarProps) {
  return (
    <section className="next-step-bar" aria-label={kicker}>
      <div className="next-step-copy">
        <div className="next-step-kicker">{kicker}</div>
        <h2 className="next-step-title">{title}</h2>
        <p className="next-step-desc">{description}</p>
      </div>
      <div className="next-step-actions">
        <button type="button" className="btn-primary" onClick={onPrimary}>
          {primaryLabel}
          <ArrowRightIcon size={14} />
        </button>
        {secondaryLabel && onSecondary && (
          <button type="button" className="btn-ghost" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
      </div>
    </section>
  );
}
