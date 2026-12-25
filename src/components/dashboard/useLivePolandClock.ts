'use client';

import { useEffect, useRef, useState } from 'react';
import {
  buildSsrClockSnapshot,
  computeNextTickDelayMs,
  getPolandClockSnapshot,
  type PolandClockSnapshot,
} from '@/lib/clock';

/**
 * Zegar czasu polskiego (Europe/Warsaw) odporny na hydration mismatch.
 * Tyka dokładnie na początku każdej pełnej minuty i zatrzymuje się w tle.
 */
export function useLivePolandClock(
  initialDateStr: string,
  initialHour: number,
): PolandClockSnapshot {
  const [clock, setClock] = useState<PolandClockSnapshot>(() =>
    buildSsrClockSnapshot(initialDateStr, initialHour),
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNext = () => {
      clearTimer();
      if (!active || document.hidden) return;
      const delay = computeNextTickDelayMs(Date.now(), 60_000);
      timerRef.current = window.setTimeout(() => {
        if (!active || document.hidden) return;
        setClock(getPolandClockSnapshot(new Date()));
        scheduleNext();
      }, delay);
    };

    const syncNow = () => {
      if (!active) return;
      setClock(getPolandClockSnapshot(new Date()));
      scheduleNext();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimer();
      } else {
        syncNow();
      }
    };

    syncNow();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', syncNow);
    window.addEventListener('focus', syncNow);

    return () => {
      active = false;
      clearTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', syncNow);
      window.removeEventListener('focus', syncNow);
    };
  }, []);

  return clock;
}
