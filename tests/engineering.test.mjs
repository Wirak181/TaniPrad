import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_DYNAMIC_MARGIN_BRUTTO,
  POLISH_LOAD_MONTHLY_WEIGHTS,
  POLISH_PV_MONTHLY_WEIGHTS,
  aggregateQuarterHoursToHourly,
  analyzeUserBills,
  calculateEvSession,
  calculateSeasonalSavings,
  evaluateBessArbitrageToday,
  getSolarWindowStats,
  isG12wOffPeakDay,
  parseQuarterHours,
} from '../src/lib/energy.ts';
import { BASELINE_DYNAMIC_MARGIN_BRUTTO } from '../src/lib/offers.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('Audit #1: Fizyka strat ładowarki EV (OBC) i ostrzeżenie 11 kW', () => {
  const win = { start: 1, end: 5, avgNetto: 0.4, avgBrutto: 0.492 };
  const slow = calculateEvSession({
    chargerKw: 2.3,
    needKwh: 25,
    window: win,
    operatorId: 'tauron',
  });
  const fast = calculateEvSession({
    chargerKw: 11,
    needKwh: 25,
    window: win,
    operatorId: 'tauron',
  });

  assert.ok(
    slow.gridKwh > fast.gridKwh,
    `Pobór z sieci 2,3 kW (${slow.gridKwh}) musi być większy niż 11 kW (${fast.gridKwh})`,
  );
  assert.equal(slow.highPowerWarning, false);
  assert.equal(slow.chargerWarningKind, 'none');
  assert.equal(fast.highPowerWarning, true);
  assert.equal(fast.chargerWarningKind, 'three_phase_16a');

  const single32 = calculateEvSession({
    chargerKw: 7.4,
    needKwh: 25,
    window: win,
    operatorId: 'tauron',
  });
  assert.equal(single32.highPowerWarning, true);
  assert.equal(single32.chargerWarningKind, 'single_phase_32a');
  assert.ok(single32.chargerWarningText?.includes('32 A'));

  const single16 = calculateEvSession({
    chargerKw: 3.7,
    needKwh: 25,
    window: win,
    operatorId: 'tauron',
  });
  assert.equal(single16.highPowerWarning, false);
  assert.equal(single16.chargerWarningKind, 'none');
});

test('Audit #2: Ekonomia BESS (LCOS + RTE 86% + degradacja LFP)', () => {
  const smallSpread = evaluateBessArbitrageToday({
    cheapBrutto: 0.5,
    peakBrutto: 0.65,
    bessKwh: 10,
    bessCostPln: 18000,
  });
  assert.equal(smallSpread.profitableToChargeFromGrid, false);

  const largeSpread = evaluateBessArbitrageToday({
    cheapBrutto: 0.25,
    peakBrutto: 1.45,
    bessKwh: 10,
    bessCostPln: 18000,
  });
  assert.equal(largeSpread.profitableToChargeFromGrid, true);
  assert.ok(largeSpread.netProfitPerKwh > 0.02);
});

test('Audit #3: Net-billing i obcinanie ujemnych cen RCE do 0,00 zł', () => {
  const hourly = [
    { hour: 10, label: '10:00', rce_mwh: -120, netto_kwh: -0.12, brutto_kwh: -0.1476 },
    { hour: 11, label: '11:00', rce_mwh: -50, netto_kwh: -0.05, brutto_kwh: -0.0615 },
    { hour: 12, label: '12:00', rce_mwh: 0, netto_kwh: 0, brutto_kwh: 0 },
    { hour: 13, label: '13:00', rce_mwh: 100, netto_kwh: 0.1, brutto_kwh: 0.123 },
    { hour: 14, label: '14:00', rce_mwh: 200, netto_kwh: 0.2, brutto_kwh: 0.246 },
    { hour: 15, label: '15:00', rce_mwh: 180, netto_kwh: 0.18, brutto_kwh: 0.2214 },
  ];
  const stats = getSolarWindowStats(hourly);
  assert.ok(stats !== null);
  assert.equal(stats.hasNegativeOrZero, true);
  assert.ok(stats.minNettoKwh < 0);
  assert.ok(stats.netBillingAvgSellNetto >= 0);
  assert.ok(stats.netBillingAvgSellNetto > stats.avgNettoKwh);
});

test('Audit #4: Kalendarz taryfy G12w (polskie święta ustawowe i weekendy)', () => {
  assert.equal(isG12wOffPeakDay('2026-05-01'), true); // Święto Pracy
  assert.equal(isG12wOffPeakDay('2026-11-11'), true); // Święto Niepodległości
  assert.equal(isG12wOffPeakDay('2026-06-13'), true); // sobota
  assert.equal(isG12wOffPeakDay('2026-06-14'), true); // niedziela
  assert.equal(isG12wOffPeakDay('2026-06-10'), false); // zwykła środa
});

test('Audit #5: Odporność na zmianę czasu (DST: 92 i 100 kwadransów)', () => {
  const makeRows = (hoursList) =>
    hoursList.flatMap((h) => [0, 15, 30, 45].map((m) => ({
      period: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} - ${String(h).padStart(2, '0')}:${String(m + 15).padStart(2, '0')}`,
      rce_pln: 400 + h * 10,
    })));

  // Doba 23h (wiosenna zmiana czasu — brak godz. 02:00)
  const springHours = Array.from({ length: 24 }, (_, i) => i).filter((h) => h !== 2);
  const springRows = makeRows(springHours);
  assert.equal(springRows.length, 92);
  assert.equal(parseQuarterHours(springRows).length, 92);
  assert.equal(aggregateQuarterHoursToHourly(springRows).length, 23);

  // Doba 25h (jesienna zmiana czasu — podwójna godz. 02:00)
  const fallHours = [...Array.from({ length: 24 }, (_, i) => i), 2];
  const fallRows = makeRows(fallHours);
  assert.equal(fallRows.length, 100);
  assert.equal(parseQuarterHours(fallRows).length, 100);
  assert.equal(aggregateQuarterHoursToHourly(fallRows).length, 24);
});

test('Audit #6: Polskie wagi sezonowe PV i zużycia sumują się dokładnie do 1.00', () => {
  assert.equal(POLISH_PV_MONTHLY_WEIGHTS.length, 12);
  assert.equal(POLISH_LOAD_MONTHLY_WEIGHTS.length, 12);

  const pvSum = POLISH_PV_MONTHLY_WEIGHTS.reduce((a, b) => a + b, 0);
  const loadSum = POLISH_LOAD_MONTHLY_WEIGHTS.reduce((a, b) => a + b, 0);

  assert.ok(Math.abs(pvSum - 1) < 1e-9, `Suma wag PV = ${pvSum}`);
  assert.ok(Math.abs(loadSum - 1) < 1e-9, `Suma wag zużycia = ${loadSum}`);
  assert.ok(
    POLISH_PV_MONTHLY_WEIGHTS[6] > 5 * POLISH_PV_MONTHLY_WEIGHTS[11],
    'Lipiec musi mieć > 5x większą produkcję PV niż grudzień',
  );
});

test('Audit #7: Profil 12 mies. PSE i porządek 3 scenariuszy oszczędności', () => {
  const profilePath = path.resolve(__dirname, '..', 'src', 'data', 'pse-12m-profile.json');
  const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

  assert.equal(profile.months.length, 12);
  for (const m of profile.months) {
    assert.ok(m.sampleDays > 0, `Brak dni próbki dla miesiąca ${m.month}`);
  }

  for (const caseInput of [
    { operatorId: 'tauron', houseKwh: 4500, pvKwp: 6, bessKwh: 10, bessCostPln: 18000, evKmPerYear: 0 },
    { operatorId: 'pge', houseKwh: 2500, pvKwp: 0, bessKwh: 0, bessCostPln: 0, evKmPerYear: 0 },
    { operatorId: 'eon', houseKwh: 6000, pvKwp: 8, bessKwh: 15, bessCostPln: 24000, evKmPerYear: 20000 },
  ]) {
    const out = calculateSeasonalSavings(caseInput, profile.months);
    assert.equal(out.monthlyBreakdown.length, 12);
    assert.ok(
      out.conservativeAnnualSavingsPln <= out.baseAnnualSavingsPln,
      'Scenariusz ostrożny musi być <= bazowego',
    );
    assert.ok(
      out.baseAnnualSavingsPln <= out.optimisticAnnualSavingsPln,
      'Scenariusz bazowy musi być <= optymistycznego',
    );
  }
});

test('Audit #8: Analizator rachunków Local-First (analyzeUserBills)', () => {
  const empty = analyzeUserBills([], 'tauron');
  assert.equal(empty.billCount, 0);
  assert.equal(empty.effectiveRatePerKwh, 0);
  assert.equal(empty.trendPct, null);
  assert.equal(empty.operatorReferenceRate, 1.05);
  assert.ok(empty.insights.length >= 1);

  const sample = [
    { id: '1', period: '2026-10', kwh: 200, amountPln: 210, tariff: 'G11' },
    { id: '2', period: '2026-11', kwh: 200, amountPln: 230, tariff: 'G11' },
    { id: '3', period: '2026-12', kwh: 260, amountPln: 352, tariff: 'G11' },
  ];
  // totalKwh = 660, totalPln = 792 -> effectiveRate = 1.20 zł/kWh
  // Tauron G11 ref = 1.05 -> diff = Math.round(((1.20 - 1.05) / 1.05) * 100) = 14%
  // trendPct = Math.round(((260 - 200) / 200) * 100) = 30%
  const res = analyzeUserBills(sample, 'tauron');
  assert.equal(res.billCount, 3);
  assert.equal(res.totalKwh, 660);
  assert.equal(res.totalPln, 792);
  assert.equal(res.effectiveRatePerKwh, 1.2);
  assert.equal(res.operatorReferenceRate, 1.05);
  assert.equal(res.diffVsReferencePct, 14);
  assert.equal(res.projectedAnnualKwh, 2640);
  assert.equal(res.projectedAnnualPln, 3168);
  assert.equal(res.trendPct, 30);
  assert.ok(res.insights.length >= 2);
});

test('Audit #9 (M1): Arbitraż BESS uwzględnia koszt dystrybucji i marży na stratach RTE', () => {
  const energa = evaluateBessArbitrageToday({
    cheapBrutto: 0.3,
    peakBrutto: 0.9,
    bessKwh: 10,
    bessCostPln: 18000,
    operatorId: 'energa',
  });
  const eon = evaluateBessArbitrageToday({
    cheapBrutto: 0.3,
    peakBrutto: 0.9,
    bessKwh: 10,
    bessCostPln: 18000,
    operatorId: 'eon',
  });
  assert.ok(energa.gridLossCostPerKwh > 0);
  assert.ok(eon.gridLossCostPerKwh > 0);
  assert.ok(energa.breakEvenSpreadPln >= eon.breakEvenSpreadPln);
  assert.ok(energa.netProfitPerKwh <= eon.netProfitPerKwh);

  // Przy spreadzie 0,60 zł (0,30 -> 0,90) sam stary wzór bez przesyłu na stratach dawałby zysk;
  // pełny model fizyczny (RTE 86% + przesył/marża na stratach + degradacja LFP ~0,50) mówi NIE.
  assert.equal(energa.profitableToChargeFromGrid, false);
});

test('Audit #10 (M1): Net-billing — depozyt prosumencki (1,23) nigdy nie zeruje opłaty dystrybucyjnej', () => {
  const profilePath = path.resolve(__dirname, '..', 'src', 'data', 'pse-12m-profile.json');
  const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

  const out = calculateSeasonalSavings(
    {
      operatorId: 'tauron',
      houseKwh: 2000,
      pvKwp: 15,
      bessKwh: 0,
      bessCostPln: 0,
      evKmPerYear: 0,
    },
    profile.months,
  );
  // Fizyczny próg dystrybucji: bez BESS min. 55% poboru (1 100 kWh * 0,43 zł/kWh = 473 zł)
  // w G11, plus wyższe wartości w G12/G12w/dynamicznej w zimowych miesiącach (import > 55%).
  const minG11DistPln = 2000 * 0.55 * 0.43;
  assert.ok(out.costG11 >= minG11DistPln, `costG11 zbyt niski (wyzerował dystrybucję?): ${out.costG11}`);
  assert.ok(out.costG12 >= 400, `costG12 zbyt niski: ${out.costG12}`);
  assert.ok(out.costG12w >= 380, `costG12w zbyt niski: ${out.costG12w}`);
  assert.ok(out.costDynamicNoBess >= minG11DistPln, `costDynamicNoBess zbyt niski: ${out.costDynamicNoBess}`);
});

test('Audit #11 (M1): Jednolita rynkowa marża dynamiczna (0,10 zł/kWh) w energy.ts i offers.ts', () => {
  assert.equal(DEFAULT_DYNAMIC_MARGIN_BRUTTO, 0.1);
  assert.equal(BASELINE_DYNAMIC_MARGIN_BRUTTO, DEFAULT_DYNAMIC_MARGIN_BRUTTO);
});
