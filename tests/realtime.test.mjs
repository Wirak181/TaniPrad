import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildSsrClockSnapshot,
  computeHeroCountdown,
  computeNextTickDelayMs,
  computeNowMarkerX,
  computeWindowDelayMinutes,
  decidePseRefresh,
  formatDurationPl,
  getPolandClockSnapshot,
  promoteBundleAcrossMidnight,
  resolveActiveQuarterIndex,
} from '../src/lib/clock.ts';
import { parseQuarterHours } from '../src/lib/energy.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Realtime: strefa Europe/Warsaw i północ (CET vs CEST)', () => {
  const summerBefore = getPolandClockSnapshot(new Date('2026-06-15T21:59:59Z'));
  assert.equal(summerBefore.dateStr, '2026-06-15');
  assert.equal(summerBefore.hour, 23);
  assert.equal(summerBefore.minute, 59);
  assert.equal(summerBefore.quarter, 3);
  assert.equal(summerBefore.utcOffsetMinutes, 120);

  const summerMidnight = getPolandClockSnapshot(new Date('2026-06-15T22:00:00Z'));
  assert.equal(summerMidnight.dateStr, '2026-06-16');
  assert.equal(summerMidnight.hour, 0);
  assert.equal(summerMidnight.quarter, 0);

  const winterBefore = getPolandClockSnapshot(new Date('2026-01-15T22:59:59Z'));
  assert.equal(winterBefore.dateStr, '2026-01-15');
  assert.equal(winterBefore.hour, 23);
  assert.equal(winterBefore.utcOffsetMinutes, 60);

  const winterMidnight = getPolandClockSnapshot(new Date('2026-01-15T23:00:00Z'));
  assert.equal(winterMidnight.dateStr, '2026-01-16');
  assert.equal(winterMidnight.hour, 0);
  assert.equal(winterMidnight.utcOffsetMinutes, 60);
});

test('Realtime: wiosenny DST (doba 23h, 92 kwadranse)', () => {
  const before = getPolandClockSnapshot(new Date('2026-03-29T00:59:59Z'));
  assert.equal(before.hour, 1);
  assert.equal(before.utcOffsetMinutes, 60);

  const after = getPolandClockSnapshot(new Date('2026-03-29T01:15:00Z'));
  assert.equal(after.hour, 3);
  assert.equal(after.minute, 15);
  assert.equal(after.quarter, 1);
  assert.equal(after.utcOffsetMinutes, 120);

  // Budujemy 92 kwadranse (brak godz. 02)
  const rows = [];
  for (let h = 0; h < 24; h += 1) {
    if (h === 2) continue;
    for (let q = 0; q < 4; q += 1) {
      const m1 = String(q * 15).padStart(2, '0');
      const endH = q === 3 ? (h + 1) % 24 : h;
      const m2 = q === 3 ? '00' : String((q + 1) * 15).padStart(2, '0');
      rows.push({
        period: `${String(h).padStart(2, '0')}:${m1} - ${String(endH).padStart(2, '0')}:${m2}`,
        rce_pln: 300,
      });
    }
  }
  const quarters = parseQuarterHours(rows);
  assert.equal(quarters.length, 92);
  assert.equal(resolveActiveQuarterIndex(quarters, after), 9);

  const hourly = Array.from({ length: 23 }, (_, i) => ({
    hour: i >= 2 ? i + 1 : i,
    label: `${String(i >= 2 ? i + 1 : i).padStart(2, '0')}:00`,
    rce_mwh: 300,
    netto_kwh: 0.3,
    brutto_kwh: 0.369,
    quartersCount: 4,
  }));
  const x = computeNowMarkerX({
    mode: '1h',
    chartItems: hourly,
    quarters,
    clock: after,
    plotLeft: 0,
    plotWidth: 230,
  });
  assert.ok(x !== null && Number.isFinite(x));
  assert.ok(Math.abs(x - 22.5) < 0.01);
});

test('Realtime: jesienny DST (doba 25h, 100 kwadransów, 02:00A vs 02:00B)', () => {
  const first = getPolandClockSnapshot(new Date('2026-10-25T00:30:00Z'));
  assert.equal(first.hour, 2);
  assert.equal(first.minute, 30);
  assert.equal(first.utcOffsetMinutes, 120);
  assert.equal(first.dstHourOccurrence, 0);

  const second = getPolandClockSnapshot(new Date('2026-10-25T01:30:00Z'));
  assert.equal(second.hour, 2);
  assert.equal(second.minute, 30);
  assert.equal(second.utcOffsetMinutes, 60);
  assert.equal(second.dstHourOccurrence, 1);

  const rows = [];
  const pushHour = (h) => {
    for (let q = 0; q < 4; q += 1) {
      const m1 = String(q * 15).padStart(2, '0');
      const endH = q === 3 ? (h + 1) % 24 : h;
      const m2 = q === 3 ? '00' : String((q + 1) * 15).padStart(2, '0');
      rows.push({
        period: `${String(h).padStart(2, '0')}:${m1} - ${String(endH).padStart(2, '0')}:${m2}`,
        rce_pln: 250,
      });
    }
  };
  for (let h = 0; h < 24; h += 1) {
    pushHour(h);
    if (h === 2) pushHour(2);
  }
  const quarters = parseQuarterHours(rows);
  assert.equal(quarters.length, 100);
  assert.equal(resolveActiveQuarterIndex(quarters, first), 10);
  assert.equal(resolveActiveQuarterIndex(quarters, second), 14);

  const hourly = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    label: `${String(h).padStart(2, '0')}:00`,
    rce_mwh: 250,
    netto_kwh: 0.25,
    brutto_kwh: 0.3,
    quartersCount: h === 2 ? 8 : 4,
  }));
  const xFirst = computeNowMarkerX({
    mode: '1h',
    chartItems: hourly,
    quarters,
    clock: first,
    plotLeft: 0,
    plotWidth: 240,
  });
  const xSecond = computeNowMarkerX({
    mode: '1h',
    chartItems: hourly,
    quarters,
    clock: second,
    plotLeft: 0,
    plotWidth: 240,
  });
  assert.ok(Math.abs(xFirst - 22.5) < 0.01);
  assert.ok(Math.abs(xSecond - 27.5) < 0.01);
});

test('Realtime: wyrównanie timerów, formatowanie i odliczania', () => {
  assert.equal(computeNextTickDelayMs(60_000, 60_000), 60_025);
  assert.equal(computeNextTickDelayMs(59_900, 60_000), 125);
  assert.equal(computeNextTickDelayMs(59_995, 60_000), 30);

  assert.equal(formatDurationPl(0.2), '<\u00A01\u00A0min');
  assert.equal(formatDurationPl(42), '42\u00A0min');
  assert.equal(formatDurationPl(60), '1\u00A0h');
  assert.equal(formatDurationPl(96), '1\u00A0h\u00A036\u00A0min');

  const c1 = {
    ...buildSsrClockSnapshot('2026-12-24', 10),
    minute: 24,
    isHydrated: true,
  };
  const upcoming = computeHeroCountdown({
    clock: c1,
    statusTier: 'mid',
    currentPrice: 1.1,
    dayBest3h: { start: 12, end: 15, avgNetto: 0.3, avgBrutto: 0.37 },
    tomorrowDayBest3h: null,
    worst3: { start: 17, end: 20, avgNetto: 0.8, avgBrutto: 0.98 },
    tomorrowAvailable: false,
  });
  assert.equal(upcoming.text, 'Tańsze okno za 1\u00A0h\u00A036\u00A0min');

  const cActive = {
    ...buildSsrClockSnapshot('2026-12-24', 14),
    minute: 15,
    isHydrated: true,
  };
  const active = computeWindowDelayMinutes(
    cActive,
    { start: 13, end: 16, avgNetto: 0.3, avgBrutto: 0.37 },
    0,
  );
  assert.equal(active.status, 'active');
  assert.equal(active.hint, 'Możesz włączyć teraz · zostało 1\u00A0h\u00A045\u00A0min');

  const cLate = {
    ...buildSsrClockSnapshot('2026-12-24', 22),
    minute: 40,
    isHydrated: true,
  };
  const night = computeWindowDelayMinutes(
    cLate,
    { start: 1, end: 4, avgNetto: 0.2, avgBrutto: 0.25 },
    1,
  );
  assert.equal(night.status, 'upcoming');
  assert.equal(night.hint, 'Opóźniony start: za 2\u00A0h\u00A020\u00A0min');
});

test('Realtime: promocja północy i maszyna decyzji fetchów /api/pse', () => {
  const sampleBundle = {
    currentHour: 23,
    today: { date: '2026-06-15', available: true, stale: false, hourly: [], summary: null },
    tomorrow: { date: '2026-06-16', available: true, stale: false, hourly: [], summary: null },
    rollingAvgBrutto: 0.6,
    rollingCheapBrutto: 0.3,
    rollingPeakBrutto: 0.9,
    rollingDaysCount: 7,
  };
  const promoted = promoteBundleAcrossMidnight(sampleBundle, '2026-06-16');
  assert.ok(promoted !== null);
  assert.equal(promoted.today.date, '2026-06-16');
  assert.equal(promoted.tomorrow.date, '2026-06-17');
  assert.equal(promoted.tomorrow.available, false);
  assert.equal(promoted.currentHour, 0);

  const missingTomorrow = {
    ...sampleBundle,
    tomorrow: { date: '2026-06-16', available: false, stale: false, hourly: [], summary: null },
  };
  assert.equal(promoteBundleAcrossMidnight(missingTomorrow, '2026-06-16'), null);

  const morning = { ...buildSsrClockSnapshot('2026-06-15', 10), isHydrated: true };
  assert.equal(
    decidePseRefresh(missingTomorrow, morning, {
      isVisible: true,
      nowMs: 1_000_000,
      lastFetchMs: null,
      consecutiveErrors: 0,
      inFlight: false,
    }).shouldFetch,
    false,
  );

  const pubWindow = {
    ...buildSsrClockSnapshot('2026-06-15', 13),
    minute: 40,
    isHydrated: true,
  };
  assert.equal(
    decidePseRefresh(missingTomorrow, pubWindow, {
      isVisible: true,
      nowMs: 1_000_000,
      lastFetchMs: 600_000,
      consecutiveErrors: 0,
      inFlight: false,
    }).shouldFetch,
    true,
  );
  // Cooldown 60s
  assert.equal(
    decidePseRefresh(missingTomorrow, pubWindow, {
      isVisible: true,
      nowMs: 1_000_000,
      lastFetchMs: 970_000,
      consecutiveErrors: 0,
      inFlight: false,
    }).shouldFetch,
    false,
  );
  // Hidden tab
  assert.equal(
    decidePseRefresh(missingTomorrow, pubWindow, {
      isVisible: false,
      nowMs: 1_000_000,
      lastFetchMs: null,
      consecutiveErrors: 0,
      inFlight: false,
    }).shouldFetch,
    false,
  );
  // Backoff dla 3 kolejnych błędów >= 120s
  assert.equal(
    decidePseRefresh(missingTomorrow, pubWindow, {
      isVisible: true,
      nowMs: 1_000_000,
      lastFetchMs: 900_000,
      consecutiveErrors: 3,
      inFlight: false,
    }).shouldFetch,
    false,
  );
});

test('Realtime: kontrakt SSR, istnienie /api/pse i zachowanie CSP connect-src self', () => {
  const ssr = buildSsrClockSnapshot('2026-12-24', 10);
  assert.equal(ssr.isHydrated, false);
  assert.equal(ssr.minute, 0);
  assert.equal(ssr.second, 0);

  const routePath = path.join(rootDir, 'src', 'app', 'api', 'pse', 'route.ts');
  assert.equal(fs.existsSync(routePath), true);

  const nextCfg = fs.readFileSync(path.join(rootDir, 'next.config.ts'), 'utf8');
  assert.ok(nextCfg.includes("connect-src 'self'"));
});
