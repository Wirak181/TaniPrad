'use client';

import { useEffect, useState } from 'react';
import {
  computeNextTickDelayMs,
  formatClockTime,
  type LiveCountdown,
  type PolandClockSnapshot,
} from '@/lib/clock';

interface LiveClockBadgeProps {
  clock: PolandClockSnapshot;
  countdown: LiveCountdown;
  statusClass: 'cheap' | 'mid' | 'peak' | 'neutral';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Odizolowany liść zegara Swiss Modernism:
 * - spokojny format HH:MM (odświeżany co minutę przez rodzica),
 * - w ostatniej minucie przed pełną godziną (minute === 59) opcjonalne
 *   odliczanie sekund (wyłączone przy ukrytej karcie / prefers-reduced-motion),
 * - aria-live ogłasza wyłącznie zmianę fazy okna, nigdy minutowych tyknięć.
 */
export function LiveClockBadge({
  clock,
  countdown,
  statusClass,
}: LiveClockBadgeProps) {
  const [finalSecondsLeft, setFinalSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!clock.isHydrated || clock.minute !== 59 || prefersReducedMotion()) {
      setFinalSecondsLeft(null);
      return;
    }

    let active = true;
    let timerId: number | null = null;

    const tick = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (!active || document.hidden) {
        setFinalSecondsLeft(null);
        return;
      }
      const now = new Date();
      const sec = now.getSeconds();
      setFinalSecondsLeft(Math.max(0, 60 - sec));
      const delay = computeNextTickDelayMs(now.getTime(), 1000);
      timerId = window.setTimeout(tick, delay);
    };

    tick();
    document.addEventListener('visibilitychange', tick);

    return () => {
      active = false;
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [clock.isHydrated, clock.minute, clock.hour]);

  const timeText = clock.isHydrated ? formatClockTime(clock) : `${String(clock.hour).padStart(2, '0')}:00`;
  const countdownText =
    finalSecondsLeft !== null && finalSecondsLeft > 0
      ? `Zmiana godziny za ${finalSecondsLeft}\u00A0s`
      : countdown.text;

  return (
    <div className="live-clock-row">
      <span className={`status-sq ${statusClass}`} aria-hidden="true" />
      <span className="live-clock-text tabular" aria-live="off">
        <strong>Teraz {timeText}</strong>
        <span aria-hidden="true"> · </span>
        <span>{countdownText}</span>
      </span>
      <span className="sr-only" aria-live="polite" key={countdown.phaseKey}>
        {countdown.text}
      </span>
    </div>
  );
}
