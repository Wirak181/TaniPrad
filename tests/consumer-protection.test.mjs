import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  OPERATORS,
  calculateEvSession,
  calculateSeasonalSavings,
  computeG12BreakEvenPct,
  estimateBillCheck,
  estimateMonthlyFixedFeeBrutto,
} from '../src/lib/energy.ts';
import {
  buildPresetInventory,
  calculateHomeAudit,
  formatUsageNumber,
} from '../src/lib/appliances.ts';
import {
  evaluateMeterTariffs,
  parseMeterCsv,
} from '../src/lib/meterCsv.ts';
import {
  buildLocalOfferTakeaway,
  rankDynamicOffers,
} from '../src/lib/offers.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pseProfile = JSON.parse(
  fs.readFileSync(
    path.join(rootDir, 'src', 'data', 'pse-12m-profile.json'),
    'utf8',
  ),
);

const ALL_OSDS = ['tauron', 'pge', 'enea', 'energa', 'eon'];

// --- A. Matematyczne zabezpieczenia przed stratą (10 testów) ---

test('Ochrona #1: przy habitLevel="none" żaden OSD i typowy rachunek nie zachęca do zmiany z G11', () => {
  for (const osd of ALL_OSDS) {
    for (const bill of [60, 120, 200, 300, 450]) {
      const check = estimateBillCheck({
        monthlyBillPln: bill,
        profile: 'standard',
        operatorId: osd,
        rollingAvgBrutto: 0.78,
        rollingCheapBrutto: 0.4,
        rollingPeakBrutto: 1.25,
        monthlyProfile: pseProfile.months,
        habitLevel: 'none',
      });
      assert.equal(
        check.worthSwitching,
        false,
        `Błędna rekomendacja zmiany dla ${osd} / ${bill} zł przy braku dyscypliny`,
      );
      assert.equal(check.recommendedTariff, 'G11');
      assert.ok(check.slipAnnualLossPln >= 0);
    }
  }
});

test('Ochrona #2: noDisciplineAnnualSavingsPln uczciwie pokazuje stratę (< 0) dla zwykłego domu bez BESS', () => {
  for (const osd of ALL_OSDS) {
    const out = calculateSeasonalSavings(
      {
        operatorId: osd,
        houseKwh: 3500,
        pvKwp: 0,
        bessKwh: 0,
        bessCostPln: 0,
        evKmPerYear: 0,
      },
      pseProfile.months,
    );
    assert.ok(
      out.noDisciplineAnnualSavingsPln < 0,
      `Oczekiwano straty bez pilnowania dla ${osd}, otrzymano ${out.noDisciplineAnnualSavingsPln}`,
    );
  }
});

test('Ochrona #3: bessLongPaybackWarning ostrzega przy zwrocie > 10 lat i jest false bez magazynu', () => {
  const noBess = calculateSeasonalSavings(
    {
      operatorId: 'tauron',
      houseKwh: 3500,
      pvKwp: 0,
      bessKwh: 0,
      bessCostPln: 0,
      evKmPerYear: 0,
    },
    pseProfile.months,
  );
  assert.equal(noBess.bessLongPaybackWarning, false);
  assert.equal(noBess.bessPaybackYears, null);

  const oversized = calculateSeasonalSavings(
    {
      operatorId: 'tauron',
      houseKwh: 1800,
      pvKwp: 0,
      bessKwh: 10,
      bessCostPln: 45000,
      evKmPerYear: 0,
    },
    pseProfile.months,
  );
  assert.ok(oversized.bessPaybackYears !== null && oversized.bessPaybackYears > 10);
  assert.equal(oversized.bessLongPaybackWarning, true);
});

test('Ochrona #4: audyt urządzeń blokuje rekomendację zmiany dla małego zużycia (< 1 200 kWh/rok)', () => {
  const presetItems = buildPresetInventory('flat_studio');
  const smallItems = presetItems.map((item) =>
    item.id === 'washer'
      ? { ...item, enabled: true, usage: 3 }
      : { ...item, enabled: item.id === 'fridge' || item.id === 'kettle' },
  );
  const audit = calculateHomeAudit({
    items: smallItems,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 26,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G11',
    targetMonthlyBillPln: null,
    hourlyPrices: [],
    flatQuietHours: true,
    housing: 'studio',
    rollingCheapBrutto: 0.4,
    rollingPeakBrutto: 1.2,
  });
  assert.ok(audit.totalAnnualKwh < 1200);
  assert.equal(audit.tariffVerdict.recommendSwitch, 'stay_g11');
});

test('Ochrona #5: gdy audyt sugeruje zmianę, jawnie opisuje blokadę 12 mies. i ryzyko wzrostu', () => {
  const presetItems = buildPresetInventory('house_heat_ev');
  const audit = calculateHomeAudit({
    items: presetItems,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 49,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G11',
    targetMonthlyBillPln: null,
    hourlyPrices: [],
    flatQuietHours: false,
    housing: 'house',
    rollingCheapBrutto: 0.35,
    rollingPeakBrutto: 1.35,
  });
  if (audit.tariffVerdict.recommendSwitch !== 'stay_g11') {
    assert.ok(audit.tariffVerdict.detail.includes('12 mies'));
    assert.ok(audit.tariffVerdict.detail.includes('40%'));
  } else {
    assert.equal(audit.tariffVerdict.recommendSwitch, 'stay_g11');
  }
});

test('Ochrona #6: analiza CSV dla 5 realnych zachowań domowych poprawnie oznacza safetyStatus', () => {
  // 1) Praca zdalna — zużycie wyłącznie w dzień roboczy (10:00 i 18:00) -> risk + G11
  const remoteCsv = [
    'Data;Godzina;Pobór [kWh]',
    '2026-03-11;11;5,00',
    '2026-03-11;19;5,00',
  ].join('\n');
  const remote = parseMeterCsv(remoteCsv, 'tauron');
  assert.equal(remote.ok, true);
  assert.equal(remote.tariffs.safetyStatus, 'risk');
  assert.equal(remote.tariffs.recommendedTariff, 'G11');

  // 2) Weekendowy styl życia (sobota) -> safe + G12w
  const weekendCsv = [
    'Data;Godzina;Pobór [kWh]',
    '2026-03-14;19;20,00',
  ].join('\n');
  const weekend = parseMeterCsv(weekendCsv, 'tauron');
  assert.equal(weekend.ok, true);
  assert.equal(weekend.tariffs.safetyStatus, 'safe');
  assert.equal(weekend.tariffs.recommendedTariff, 'G12w');

  // 3) Krótki zimowy eksport (14 dni) -> isShortPeriod: true
  const shortRows = ['Data;Godzina;Pobór [kWh]'];
  for (let d = 1; d <= 14; d += 1) {
    shortRows.push(`2026-01-${String(d).padStart(2, '0')};19;2,00`);
  }
  const shortRes = parseMeterCsv(shortRows.join('\n'), 'tauron');
  assert.equal(shortRes.ok, true);
  assert.equal(shortRes.profile.isShortPeriod, true);

  // 4) Wynik na granicy progu dla typowego domu (10 kWh/dzień = 3 650 kWh/rok, 41% taniej) -> borderline + G11
  const borderCsv = [
    'Data;Godzina;Pobór [kWh]',
    '2026-03-11;14;4,10', // 13:00–14:00 (tania)
    '2026-03-11;19;5,90', // 18:00–19:00 (droga)
  ].join('\n');
  const border = parseMeterCsv(borderCsv, 'tauron');
  assert.equal(border.ok, true);
  assert.equal(border.tariffs.safetyStatus, 'borderline');
  assert.equal(border.tariffs.recommendedTariff, 'G11');

  // 5) Nocne ładowanie EV -> safe
  const evCsv = [
    'Data;Godzina;Pobór [kWh]',
    '2026-03-11;3;15,00',
    '2026-03-11;19;3,00',
  ].join('\n');
  const ev = parseMeterCsv(evCsv, 'tauron');
  assert.equal(ev.ok, true);
  assert.equal(ev.tariffs.safetyStatus, 'safe');
  const evEon = evaluateMeterTariffs(ev.profile, 'eon');
  assert.equal(evEon.safetyStatus, 'safe');
});

test('Ochrona #7: porównywarka ofert ujawnia pełny koszt abonamentu w PGE i E.ON', () => {
  for (const [osd, expectedFeeText] of [
    ['pge', '325 zł/rok'],
    ['eon', '408 zł/rok'],
  ]) {
    const local = rankDynamicOffers({
      annualGridKwh: 2000,
      operatorId: osd,
      scope: 'local',
      baselineDynamicAnnualPln: 2600,
      baselineG11AnnualPln: 2100,
    });
    const localRow = local.find((r) => r.isCurrentOperator);
    assert.ok(localRow.annualCommercialFeePln >= 320);
    assert.ok(localRow.savingsVsG11Pln < 0);
    const takeaway = buildLocalOfferTakeaway(local, OPERATORS[osd].name);
    assert.ok(takeaway.includes(expectedFeeText));
  }
});

test('Ochrona #8: calculateEvSession uczciwie pokazuje stratę (savingVsG11Pln < 0) w drogim oknie', () => {
  const expensiveWin = { start: 18, end: 21, avgNetto: 1.4, avgBrutto: 1.722 };
  const session = calculateEvSession({
    chargerKw: 7.4,
    needKwh: 20,
    window: expensiveWin,
    operatorId: 'tauron',
  });
  assert.ok(
    session.savingVsG11Pln < 0,
    `Drogie okno powinno dać ujemną oszczędność vs G11, otrzymano ${session.savingVsG11Pln}`,
  );
});

test('Ochrona #9: matematyczna tożsamość progu computeG12BreakEvenPct dla wszystkich 5 OSD', () => {
  for (const osd of ALL_OSDS) {
    const op = OPERATORS[osd];
    const g11 = op.g11EnergyBrutto + op.distFeeBrutto;
    const g12Off = 0.48 + op.distFeeBrutto * 0.62;
    const g12Peak = 0.76 + op.distFeeBrutto * 1.15;
    const s = computeG12BreakEvenPct(osd) / 100;
    const blended = s * g12Off + (1 - s) * g12Peak;
    assert.ok(
      Math.abs(blended - g11) < 0.005,
      `Rozbieżność progu dla ${osd}: blended=${blended}, g11=${g11}`,
    );
  }
});

test('Ochrona #10: pola stress-testu są obecne i skończone dla wszystkich profili i taryf', () => {
  for (const profile of ['flat', 'standard', 'pv', 'heat_ev']) {
    for (const currentTariff of ['G11', 'G12', 'G12w', 'dynamic']) {
      const check = estimateBillCheck({
        monthlyBillPln: 320,
        profile,
        operatorId: 'tauron',
        rollingAvgBrutto: 0.75,
        rollingCheapBrutto: 0.4,
        rollingPeakBrutto: 1.25,
        monthlyProfile: pseProfile.months,
        currentTariff,
      });
      assert.ok(Number.isFinite(check.breakEvenOffPeakPct));
      assert.ok(Number.isFinite(check.slipAnnualLossPln));
      assert.ok(Number.isFinite(check.dynamicPassiveLossPln));
      assert.ok(typeof check.slipScenarioLabel === 'string' && check.slipScenarioLabel.length > 15);
      assert.equal(
        /[−-]\s*\d+[\d\s]*\s*zł\/rok\s*(drożej|względem)/i.test(check.slipScenarioLabel),
        false,
        `Podwójne przeczenie w slipScenarioLabel: ${check.slipScenarioLabel}`,
      );
    }
  }
});

// --- B. Psychologiczne kontrakty i zakaz dark patterns na każdej stronie (10 testów) ---

function walkSrcFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkSrcFiles(full));
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

test('Psychologia #11: brak FOMO i presji sprzedażowej w całym src/', () => {
  const banned = [
    /(promocja|oferta|rabat|okazja)\s+tylko dziś/i,
    /tylko dziś!/i,
    /ostatnia szansa/i,
    /gwarantowan[eya]\s+(oszczędnoś|zysk)/i,
    /zmień już teraz/i,
    /nie przepłacaj!/i,
    /zarabiaj na prądzie/i,
  ];
  for (const file of walkSrcFiles(path.join(rootDir, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    for (const re of banned) {
      assert.equal(
        re.test(content),
        false,
        `Znaleziono presyjną frazę ${re} w ${path.relative(rootDir, file)}`,
      );
    }
  }
});

test('Psychologia #12: TodayView wyjaśnia G11, ma selector dyscypliny i sekcję "A co jeśli odpuścisz?"', () => {
  const src = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/TodayView.tsx'),
    'utf8',
  );
  assert.ok(src.includes('w stałej G11 godzina nie zmienia ceny'));
  assert.ok(src.includes('Nie pilnuję'));
  assert.ok(src.includes('A co jeśli odpuścisz pilnowanie godzin?'));
  assert.ok(src.includes('Ryzyko straty przy braku dyscypliny'));
  assert.ok(src.includes('Sprawdź swój realny nawyk na CSV z licznika'));
});

test('Psychologia #13: PlannerView ma bezwarunkowe ostrzeżenie G11 i warunkową stopkę', () => {
  const src = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/PlannerView.tsx'),
    'utf8',
  );
  assert.equal(src.includes('audit.tariffVerdict.isG11 && plannerMode'), false);
  assert.ok(src.includes('wynosi 0 zł'));
  assert.ok(src.includes('pod warunkiem regularnego pilnowania'));
  assert.ok(src.includes('w G11 = 0 zł'));
});

test('Psychologia #14: ApplianceAuditPanel ostrzega przed progiem 40% i blokadą 12 mies.', () => {
  const src = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/ApplianceAuditPanel.tsx',
    ),
    'utf8',
  );
  assert.ok(src.includes('Uwaga przed zmianą'));
  assert.ok(src.includes('40%'));
  assert.ok(src.includes('12 miesięcy'));
  assert.ok(src.includes('CSV z licznika'));
});

test('Psychologia #15: PvBessView chroni prosumentów sprzed 2022 i pokazuje realną stratę bez pilnowania', () => {
  const src = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/PvBessView.tsx'),
    'utf8',
  );
  assert.ok(src.includes('1 kwietnia 2022'));
  assert.ok(src.includes('nieodwracalna'));
  assert.ok(src.includes('noDisciplineAnnualSavingsPln'));
  assert.ok(src.includes('Bez pilnowania'));
  assert.ok(src.includes('Nie pilnuję'));
  assert.ok(src.includes('bessLongPaybackWarning'));
});

test('Psychologia #16: EvView nie koloruje drogiego ładowania na zielono i ostrzega przed szczytem zimowym', () => {
  const src = fs
    .readFileSync(
      path.join(rootDir, 'src/components/dashboard/views/EvView.tsx'),
      'utf8',
    )
    .replace(/\s+/g, ' ');
  assert.ok(src.includes('evSession.savingVsG11Pln > 0'));
  assert.ok(src.includes('nie gwarantuje zysku dla całego domu'));
  assert.ok(src.includes('17:00–21:00'));
});

test('Psychologia #17: BillsView ostrzega przed prognozami, a MeterCsvPanel pokazuje margines bezpieczeństwa', () => {
  const bills = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/BillsView.tsx'),
    'utf8',
  );
  assert.ok(bills.includes('prognoz'));
  assert.ok(bills.includes('pochopnej zmiany'));

  const csvPanel = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/MeterCsvPanel.tsx'),
    'utf8',
  );
  assert.ok(csvPanel.includes('meter-safety-bar'));
  assert.ok(csvPanel.includes('isShortPeriod'));
});

test('Psychologia #18: MapView tłumaczy niemożność zmiany kabli OSD i zasadę 12 miesięcy', () => {
  const src = fs
    .readFileSync(
      path.join(rootDir, 'src/components/dashboard/views/MapView.tsx'),
      'utf8',
    )
    .replace(/\s+/g, ' ');
  assert.ok(src.includes('nie można zmienić'));
  assert.ok(src.includes('raz na 12 miesięcy'));
  assert.ok(src.includes('opłatę handlową'));
});

test('Psychologia #19: DynamicOffersComparison jawnie pokazuje ryzyko taryfy dynamicznej', () => {
  const src = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/DynamicOffersComparison.tsx'),
    'utf8',
  );
  assert.ok(src.includes('offers-risk-note'));
  assert.ok(src.includes('2 000 zł/rok'));
  assert.ok(src.includes('wyłącznie według najniższego kosztu'));
});

test('Psychologia #20: strony informacyjne/prawne jasno komunikują charakter symulacyjny', () => {
  const metod = fs.readFileSync(
    path.join(rootDir, 'src/app/metodologia/page.tsx'),
    'utf8',
  );
  const reg = fs.readFileSync(
    path.join(rootDir, 'src/app/regulamin/page.tsx'),
    'utf8',
  );
  const priv = fs.readFileSync(
    path.join(rootDir, 'src/app/polityka-prywatnosci/page.tsx'),
    'utf8',
  );
  assert.ok(metod.includes('symulacji'));
  assert.ok(reg.includes('nie stanowią oferty'));
  assert.ok(priv.includes('Link partnerski'));
});

test('Psychologia #21 (Etap U1): PlannerView ma selektor taryfy i nie modyfikuje po cichu audytu', () => {
  const planner = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/PlannerView.tsx'),
    'utf8',
  );
  assert.ok(planner.includes('planner-tariff-select'));
  assert.ok(planner.includes('Twoja obecna taryfa'));
  assert.ok(planner.includes('Pominięto (cisza nocna)'));
  assert.ok(planner.includes('Przywróć listę z audytu'));

  const dashboard = fs.readFileSync(
    path.join(rootDir, 'src/components/EnergyDashboard.tsx'),
    'utf8',
  );
  const toggleFnMatch = dashboard.match(
    /function handleTogglePlannerDevice[\s\S]*?\n  \}/,
  );
  assert.ok(toggleFnMatch, 'Brak handleTogglePlannerDevice');
  assert.equal(
    toggleFnMatch[0].includes('homeInventory.toggleAppliance'),
    false,
    'Planer dnia nie może po cichu wyłączać urządzeń w audycie domu!',
  );
});

test('Psychologia #22 (Etap U2): ankieta 01/03, klikalne TOP 3, modelowy wykres 24h i NextStepBar do CSV', () => {
  const wizard = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/planner/AuditWizard.tsx'),
    'utf8',
  );
  assert.ok(wizard.includes('0{step} / 03'));
  assert.equal(wizard.includes('0{step} / 04'), false);
  assert.ok(wizard.includes('ok. 60 s'));
  assert.ok(wizard.includes('za 2 mies.'));

  const panel = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/ApplianceAuditPanel.tsx',
    ),
    'utf8',
  );
  assert.ok(panel.includes('audit-top-btn'));
  assert.ok(panel.includes('audit-chart-toggle'));
  assert.equal(panel.includes('<details className="method-details audit-chart-disclosure">'), false);
  assert.ok(panel.includes('NextStepBar'));
  assert.ok(panel.includes('onOpenBillsCsv'));

  const chart = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/LoadProfile24hChart.tsx',
    ),
    'utf8',
  );
  assert.ok(chart.includes('modelowy'));
  assert.ok(chart.includes('bez pilnowania możliwa strata'));

  const refTable = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/StaticReferenceTable.tsx',
    ),
    'utf8',
  );
  assert.ok(refTable.includes('Katalogowe wartości średnie'));
});

test('Psychologia #23 (Etap U3): jednostki w stepperze ApplianceRow i spójne CTA "Sprawdź swoje urządzenia"', () => {
  const row = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/ApplianceRow.tsx',
    ),
    'utf8',
  );
  assert.ok(row.includes('audit-stepper-val tabular'));
  assert.ok(row.includes("{formatUsageNumber(state.usage)} {spec.unitLabel.split(' ')[0]}"));

  for (const rel of [
    'src/components/dashboard/views/TodayView.tsx',
    'src/components/dashboard/views/BillsView.tsx',
    'src/components/dashboard/views/MapView.tsx',
  ]) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(
      content.includes('Sprawdź swoje urządzenia'),
      `Brak spójnego CTA "Sprawdź swoje urządzenia" w ${rel}`,
    );
  }
});

test('Psychologia #24: profil Mieszkanie (1f) w TodayView i brak podwójnego przeczenia w stress-teście', () => {
  const today = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/TodayView.tsx'),
    'utf8',
  );
  assert.ok(today.includes('Rodzaj lokalu'));
  assert.ok(today.includes("billProfile === 'flat'"));
  assert.ok(today.includes('Mieszkanie'));

  const offersClient = fs.readFileSync(
    path.join(rootDir, 'src/components/DynamicOffersPageClient.tsx'),
    'utf8',
  );
  assert.ok(offersClient.includes('Mieszkanie'));

  const check = estimateBillCheck({
    monthlyBillPln: 340,
    profile: 'flat',
    operatorId: 'tauron',
    rollingAvgBrutto: 0.75,
    rollingCheapBrutto: 0.4,
    rollingPeakBrutto: 1.25,
    monthlyProfile: pseProfile.months,
    currentTariff: 'G12',
  });
  assert.equal(
    check.estimatedFixedMonthlyPln,
    estimateMonthlyFixedFeeBrutto('tauron', check.estimatedKwh, 1),
    'Profil flat powinien liczyć opłatę stałą 1-fazową',
  );
  assert.equal(
    /[−-]\s*\d+[\d\s]*\s*zł\/rok\s*drożej/i.test(check.slipScenarioLabel || ''),
    false,
    `Podwójne przeczenie w slipScenarioLabel: ${check.slipScenarioLabel}`,
  );
});

test('Psychologia #25: zamrożone karty w Kroku 3, brak znikania wierszy w ApplianceAuditPanel i polski przecinek', () => {
  assert.equal(formatUsageNumber(3.5), '3,5');
  assert.equal(formatUsageNumber(1), '1');
  assert.equal(formatUsageNumber(0.25), '0,25');

  const wizard = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/planner/AuditWizard.tsx'),
    'utf8',
  );
  assert.ok(wizard.includes('useState<ApplianceId[]>'));
  assert.ok(wizard.includes('step3Ids'));
  assert.equal(wizard.includes('useMemo(() => selectTopRefinementIds'), false);
  assert.ok(wizard.includes('Nie mam tego'));
  assert.ok(wizard.includes('Przywróć'));
  assert.ok(wizard.includes('formatUsageNumber(state.usage)'));

  const panel = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/ApplianceAuditPanel.tsx',
    ),
    'utf8',
  );
  assert.ok(panel.includes('pinnedOrderIds'));
  assert.ok(panel.includes('Ułóż od najdroższych'));
  assert.ok(panel.includes('expandedIds.has(i.spec.id)'));
});

test('Psychologia #26 (P1+P2): obsługa prognoz w BillsView/TodayView i spójna edycja w AuditWizard/ApplianceRow', () => {
  const bills = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/BillsView.tsx'),
    'utf8',
  );
  assert.ok(bills.includes('Odczyt rzeczywisty'));
  assert.ok(bills.includes('Prognoza (zaliczka)'));
  assert.ok(bills.includes('Rozliczenie (wyrównanie)'));
  assert.ok(bills.includes('Policz realne zużycie z 2 stanów licznika'));

  const today = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/TodayView.tsx'),
    'utf8',
  );
  assert.ok(today.includes('faktury prognozowane'));

  const panel = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/ApplianceAuditPanel.tsx',
    ),
    'utf8',
  );
  assert.ok(panel.includes('Pokaż i dostosuj pozostałe'));
  assert.ok(panel.includes('faktury prognozowanej'));

  const wizard = fs.readFileSync(
    path.join(
      rootDir,
      'src/components/dashboard/views/planner/AuditWizard.tsx',
    ),
    'utf8',
  );
  assert.ok(wizard.includes('Znam dokładne kWh/rok'));
  assert.ok(wizard.includes('spec.minUsage !== spec.maxUsage'));
});

test('Psychologia #27 (Etap M2): zrozumiały język bez surowego żargonu i spójna marża 0,10 w PvBessView', () => {
  const pv = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/PvBessView.tsx'),
    'utf8',
  );
  assert.equal(pv.includes('0,06 zł/kWh'), false);
  assert.ok(pv.includes('0,10 zł/kWh'));
  assert.ok(pv.includes('Czy dziś ładować magazyn z sieci?'));
  assert.ok(pv.includes('Zużywanie baterii (LFP)'));
  assert.ok(pv.includes('TGE RDN Fixing I'));
  assert.ok(pv.includes('depozyt prosumencki ×1,23'));

  const today = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/TodayView.tsx'),
    'utf8',
  );
  assert.ok(today.includes('TGE RDN'));

  const bills = fs
    .readFileSync(
      path.join(rootDir, 'src/components/dashboard/views/BillsView.tsx'),
      'utf8',
    )
    .replace(/\s+/g, ' ');
  assert.ok(bills.includes('Rozliczenie energii czynnej'));
  assert.ok(bills.includes('zwykłe gniazdka'));
  assert.equal(bills.includes('LOCALSTORAGE'), false);

  const map = fs.readFileSync(
    path.join(rootDir, 'src/components/dashboard/views/MapView.tsx'),
    'utf8',
  );
  assert.ok(map.includes('oddziału'));
});

test('Psychologia #28 (Etap M3): /metodologia zawiera rozróżnienie RCE vs TGE RDN, wzory BESS/net-billing/G12 i akcyzę', () => {
  const metod = fs
    .readFileSync(path.join(rootDir, 'src/app/metodologia/page.tsx'), 'utf8')
    .replace(/\s+/g, ' ');
  for (const required of [
    'TGE RDN Fixing I',
    'akcyza',
    '0,10 zł/kWh',
    'Depozyt_roczny',
    '1 / RTE',
    '32 A',
    '40,3%',
    'doc-formula',
    'prognozowanych',
  ]) {
    assert.ok(
      metod.includes(required),
      `Brak wymaganego elementu "${required}" w /metodologia`,
    );
  }
});
