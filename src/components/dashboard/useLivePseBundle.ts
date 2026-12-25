'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  decidePseRefresh,
  promoteBundleAcrossMidnight,
  type PolandClockSnapshot,
} from '@/lib/clock';
import type { LivePseBundle } from '@/lib/pse';

function isValidLiveBundle(data: unknown): data is LivePseBundle {
  if (!data || typeof data !== 'object') return false;
  const rec = data as Partial<LivePseBundle>;
  return (
    typeof rec.currentHour === 'number' &&
    Boolean(rec.today) &&
    typeof rec.today?.date === 'string' &&
    Array.isArray(rec.today?.hourly) &&
    Boolean(rec.tomorrow) &&
    typeof rec.tomorrow?.date === 'string' &&
    Array.isArray(rec.tomorrow?.hourly)
  );
}

export function useLivePseBundle(
  initialBundle: LivePseBundle,
  clock: PolandClockSnapshot,
) {
  const [bundle, setBundle] = useState<LivePseBundle>(initialBundle);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');
  const [tomorrowJustPublished, setTomorrowJustPublished] = useState(false);

  const bundleRef = useRef<LivePseBundle>(initialBundle);
  const inFlightRef = useRef(false);
  const lastFetchMsRef = useRef<number | null>(null);
  const consecutiveErrorsRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const scheduledFetchRef = useRef<number | null>(null);

  useEffect(() => {
    bundleRef.current = bundle;
  }, [bundle]);

  const executeFetch = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastFetchMsRef.current = Date.now();
    setSyncStatus('syncing');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const resp = await fetch('/api/pse', {
        cache: 'no-store',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data: unknown = await resp.json();
      if (!isValidLiveBundle(data)) {
        throw new Error('Niepoprawny format danych /api/pse');
      }
      consecutiveErrorsRef.current = 0;
      setSyncStatus('idle');
      setBundle((prev) => {
        if (data.today.date < prev.today.date) return prev;
        if (
          data.today.date === prev.today.date &&
          !prev.tomorrow.available &&
          data.tomorrow.available
        ) {
          setTomorrowJustPublished(true);
        }
        return data;
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      consecutiveErrorsRef.current += 1;
      setSyncStatus('error');
    } finally {
      inFlightRef.current = false;
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, []);

  const scheduleFetchWithJitter = useCallback(
    (minDelayMs: number, maxJitterMs: number) => {
      if (scheduledFetchRef.current !== null || inFlightRef.current) return;
      const delay = minDelayMs + Math.floor(Math.random() * maxJitterMs);
      scheduledFetchRef.current = window.setTimeout(() => {
        scheduledFetchRef.current = null;
        if (!document.hidden) {
          void executeFetch();
        }
      }, delay);
    },
    [executeFetch],
  );

  // Optymistyczny przeskok przez północ + decyzja o auto-refreshu
  useEffect(() => {
    if (!clock.isHydrated) return;

    if (bundleRef.current.today.date !== clock.dateStr) {
      const promoted = promoteBundleAcrossMidnight(
        bundleRef.current,
        clock.dateStr,
      );
      if (promoted) {
        bundleRef.current = promoted;
        setBundle(promoted);
        setTomorrowJustPublished(false);
      }
      scheduleFetchWithJitter(3_000, 27_000);
      return;
    }

    const decision = decidePseRefresh(bundleRef.current, clock, {
      isVisible: !document.hidden,
      nowMs: Date.now(),
      lastFetchMs: lastFetchMsRef.current,
      consecutiveErrors: consecutiveErrorsRef.current,
      inFlight: inFlightRef.current,
    });

    if (decision.shouldFetch) {
      scheduleFetchWithJitter(0, 30_000);
    }
  }, [clock, scheduleFetchWithJitter]);

  useEffect(() => {
    const handleResume = () => {
      if (document.hidden || !clock.isHydrated) return;
      const decision = decidePseRefresh(bundleRef.current, clock, {
        isVisible: true,
        nowMs: Date.now(),
        lastFetchMs: lastFetchMsRef.current,
        consecutiveErrors: consecutiveErrorsRef.current,
        inFlight: inFlightRef.current,
      });
      if (decision.shouldFetch) {
        void executeFetch();
      }
    };

    const handleOnline = () => {
      consecutiveErrorsRef.current = 0;
      handleResume();
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleOnline);
      if (scheduledFetchRef.current !== null) {
        window.clearTimeout(scheduledFetchRef.current);
        scheduledFetchRef.current = null;
      }
      abortRef.current?.abort();
    };
  }, [clock, executeFetch]);

  const refreshNow = useCallback(() => {
    consecutiveErrorsRef.current = 0;
    void executeFetch();
  }, [executeFetch]);

  const dismissTomorrowNotice = useCallback(() => {
    setTomorrowJustPublished(false);
  }, []);

  return {
    bundle,
    syncStatus,
    tomorrowJustPublished,
    dismissTomorrowNotice,
    refreshNow,
  };
}
