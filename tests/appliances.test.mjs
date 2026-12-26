import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLIANCE_CATALOG,
  APPLIANCE_MAP,
  APPLIANCE_ROOM_ORDER,
  buildInventoryFromSurvey,
  buildPresetInventory,
  calculateHomeAudit,
  computeApplianceAnnualKwh,
  computePlannerSavingsSummary,
  fitInventoryToTargetBill,
  mapAuditToPvBessParams,
  mapAuditToTodayBillParams,
  migratePersistedAudit,
  normalizePl,
  searchAppliances,
  selectTopRefinementIds,
} from '../src/lib/appliances.ts';
import { estimateMonthlyFixedFeeBrutto } from '../src/lib/energy.ts';

const byId = (id) => {
  const found = APPLIANCE_CATALOG.find((s) => s.id === id);
  assert.ok(found, `Brak urządzenia ${id}`);
  return found;
};

const sampleHourly = (peak = 0.9, cheap = 0.25, mid = 0.5) =>
  Array.from({ length: 24 }, (_, h) => {
    const netto = h >= 1 && h <= 3 ? cheap : h >= 17 && h <= 19 ? peak : mid;
    return {
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rce_mwh: netto * 1000,
      netto_kwh: netto,
      brutto_kwh: netto * 1.23,
    };
  });

test('Appliances: katalog zawiera 30 urządzeń w 5 pomieszczeniach z rzetelną fizyką', () => {
  assert.equal(APPLIANCE_CATALOG.length, 30);
  const rooms = new Set(APPLIANCE_CATALOG.map((s) => s.room));
  for (const r of APPLIANCE_ROOM_ORDER) assert.ok(rooms.has(r));

  // Modele fizyczne (skalibrowane pod realne polskie gospodarstwa 2026)
  assert.equal(computeApplianceAnnualKwh(byId('fridge'), { tier: 'mid', usage: 1 }), 210);
  assert.equal(computeApplianceAnnualKwh(byId('washer'), { tier: 'new', usage: 4 }), 114);
  const b2 = computeApplianceAnnualKwh(byId('boiler'), { tier: 'mid', usage: 2 });
  const b4 = computeApplianceAnnualKwh(byId('boiler'), { tier: 'mid', usage: 4 });
  assert.ok(b4 > b2 + 1200);

  // Nowy model persons_direct dla przepływowego CWU (brak strat postojowych zbiornika)
  const inst2 = computeApplianceAnnualKwh(byId('instant_water_heater'), { tier: 'mid', usage: 2 });
  const inst4 = computeApplianceAnnualKwh(byId('instant_water_heater'), { tier: 'mid', usage: 4 });
  assert.equal(inst4, inst2 * 2);

  // Poprawna klasyfikacja elastyczności
  assert.equal(byId('instant_water_heater').group, 'comfort');
  assert.equal(byId('floor_heating_mat').group, 'comfort');
  assert.equal(byId('electric_heating').group, 'shiftable');
  assert.equal(byId('aquarium').group, 'baseload');

  // Rozdzielenie TV / Home office / Gaming PC
  const tv2 = computeApplianceAnnualKwh(byId('tv'), { tier: 'mid', usage: 2 });
  const tv6 = computeApplianceAnnualKwh(byId('tv'), { tier: 'mid', usage: 6 });
  assert.ok(Math.abs(tv6 - tv2 * 3) <= 2);

  // Własna wartość z etykiety
  assert.equal(
    computeApplianceAnnualKwh(byId('fridge'), { tier: 'old', usage: 1, customAnnualKwh: 199 }),
    199,
  );

  // Home office ma profil dzienny 08–16
  const office = byId('home_office');
  const daySum = office.defaultHourlyWeights.slice(8, 16).reduce((a, b) => a + b, 0);
  assert.ok(daySum > 0.99);
});

test('Appliances: normalizePl i wyszukiwarka z polskimi synonimami (w tym ł -> l)', () => {
  assert.equal(normalizePl('Podłogówka Łazienka Oświetlenie'), 'podlogowka lazienka oswietlenie');
  assert.ok(searchAppliances('podlogowka', false).some((s) => s.id === 'floor_heating_mat'));
  assert.ok(searchAppliances('farelka', false).some((s) => s.id === 'space_heater'));
  assert.ok(searchAppliances('kawa', false).some((s) => s.id === 'coffee_maker'));
  assert.ok(searchAppliances('ps5', false).some((s) => s.id === 'gaming_pc'));
  // Wyszukiwarka znajduje również sprzęty houseOnly gdy użytkownik wpisze nazwę
  assert.ok(searchAppliances('ev', false).some((s) => s.id === 'ev'));
  assert.ok(searchAppliances('studnia', false).some((s) => s.id === 'water_sewage'));
});

test('Appliances: buildInventoryFromSurvey wyklucza podwójne liczenie ciepła i CWU', () => {
  const hpItems = buildInventoryFromSurvey({
    housing: 'house',
    residents: 4,
    heating: 'heat_pump',
    waterHeating: 'boiler', // powinno zostać zignorowane/wyłączone przy pompie ciepła!
    cooking: 'gas',
  });
  const isOn = (id) => hpItems.find((i) => i.id === id)?.enabled === true;
  assert.equal(isOn('heat_pump'), true);
  assert.equal(isOn('boiler'), false);
  assert.equal(isOn('instant_water_heater'), false);
  assert.equal(isOn('electric_heating'), false);
  assert.equal(isOn('circulation'), false);
  assert.equal(isOn('hob'), false);
  assert.equal(isOn('oven'), true);

  const flatInstant = buildInventoryFromSurvey({
    housing: 'flat',
    residents: 2,
    heating: 'district_gas',
    waterHeating: 'instant',
    cooking: 'electric',
  });
  assert.equal(flatInstant.find((i) => i.id === 'instant_water_heater')?.enabled, true);
  assert.equal(flatInstant.find((i) => i.id === 'boiler')?.enabled, false);
  assert.equal(flatInstant.find((i) => i.id === 'ev')?.enabled, false);
  assert.equal(flatInstant.find((i) => i.id === 'water_sewage')?.enabled, false);

  // Krok 3 wybiera 3–5 najważniejszych
  const topIds = selectTopRefinementIds(hpItems, 4);
  assert.ok(topIds.length >= 3 && topIds.length <= 5);
  assert.equal(topIds[0], 'heat_pump');
});

test('Appliances: 5 presetów startowych zachowują sumę wektora 24h i sumę 100% (w tym kawalerka)', () => {
  const hourly = sampleHourly();
  for (const preset of ['flat_studio', 'flat_small', 'flat_family', 'house_standard', 'house_heat_ev']) {
    const items = buildPresetInventory(preset);
    const fixed = preset === 'flat_studio' ? 18.78 : preset.startsWith('flat') ? 34.63 : 49.58;
    const audit = calculateHomeAudit({
      items,
      operatorG11VariableBrutto: 1.05,
      fixedMonthlyFeeBrutto: fixed,
      distAndMarginBrutto: 0.49,
      currentTariff: 'dynamic',
      targetMonthlyBillPln: null,
      hourlyPrices: hourly,
      flatQuietHours: preset.startsWith('flat'),
    });
    assert.ok(audit.totalAnnualKwh > 300 && audit.totalAnnualKwh < 15000);
    if (preset === 'flat_studio') {
      assert.ok(audit.totalAnnualKwh < 600, `Kawalerka powinna mieć <600 kWh/rok, ma ${audit.totalAnnualKwh}`);
      assert.ok(
        audit.totalMonthlyPln >= 45 && audit.totalMonthlyPln <= 75,
        `Kawalerka powinna kosztować ~50–75 zł/mies., ma ${audit.totalMonthlyPln}`,
      );
    }
    const sumCurrent = audit.currentHourlyKwh.reduce((a, b) => a + b, 0);
    const sumShifted = audit.shiftedHourlyKwh.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sumCurrent - sumShifted) < 0.01);
    assert.equal(
      audit.breakdown.fixedPct +
        audit.breakdown.baseloadPct +
        audit.breakdown.comfortPct +
        audit.breakdown.shiftablePct,
      100,
    );
  }
});

test('Appliances: bramka G11 i dynamiczne hiddenCulprits (brak duplikatów)', () => {
  const items = buildPresetInventory('flat_small');
  const audit = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 36,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G11',
    targetMonthlyBillPln: 600,
    hourlyPrices: sampleHourly(),
    flatQuietHours: true,
    housing: 'flat',
  });
  assert.equal(audit.estimatedShiftAnnualSavingsPln, 0);
  assert.equal(audit.dailyCostCurrentPln, audit.dailyCostShiftedPln);
  assert.equal(audit.calibration.status, 'under');
  assert.ok(audit.calibration.hiddenCulprits.length >= 3);
  const enabledSet = new Set(audit.enabledItems.map((i) => i.spec.id));
  for (const c of audit.calibration.hiddenCulprits) {
    assert.equal(enabledSet.has(c.id), false);
    assert.equal(Boolean(byId(c.id).houseOnly), false);
  }

  // Wykluczenie wzajemnie sprzecznego bojlera gdy aktywny jest przepływowy podgrzewacz
  const instantItems = buildInventoryFromSurvey({
    housing: 'flat',
    residents: 2,
    heating: 'district_gas',
    waterHeating: 'instant',
    cooking: 'gas',
  });
  const instantAudit = calculateHomeAudit({
    items: instantItems,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 34.63,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G11',
    targetMonthlyBillPln: 500,
    housing: 'flat',
  });
  assert.equal(instantAudit.calibration.status, 'under');
  assert.equal(
    instantAudit.calibration.hiddenCulprits.some((c) => c.id === 'boiler'),
    false,
  );
});

test('Appliances: migratePersistedAudit (v1 -> v2, tv_pc -> tv, auto-zapis flat_family)', () => {
  // Nietknięty auto-zapis flat_family z v1 nie zamyka nowej ankiety
  const untouched = migratePersistedAudit(
    null,
    { presetId: 'flat_family', items: [{ id: 'tv_pc', enabled: true, tier: 'mid', usage: 4 }] },
    null,
  );
  assert.equal(untouched.hasSavedAudit, false);
  assert.equal(untouched.state.completedWizard, false);

  // Realny powracający użytkownik v1 zachowuje tv_pc -> tv i dostaje completedWizard: true
  const returning = migratePersistedAudit(
    null,
    {
      presetId: 'custom',
      items: [
        { id: 'fridge', enabled: true, tier: 'old', usage: 1 },
        { id: 'tv_pc', enabled: true, tier: 'mid', usage: 5 },
      ],
    },
    null,
  );
  assert.equal(returning.hasSavedAudit, true);
  assert.equal(returning.migratedFromV1, true);
  assert.equal(returning.state.items.length, 30);
  assert.equal(returning.state.items.find((i) => i.id === 'tv')?.usage, 5);
  assert.equal(returning.state.items.find((i) => i.id === 'lighting')?.enabled, false);

  // Uszkodzony JSON nie wywraca parsera
  const bad = migratePersistedAudit('broken', null, null);
  assert.equal(bad.hasSavedAudit, false);
  assert.equal(bad.state.items.length, 30);
});

test('Appliances: mapAuditToPvBessParams i mapAuditToTodayBillParams', () => {
  const items = buildPresetInventory('house_heat_ev');
  const audit = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 42,
    distAndMarginBrutto: 0.49,
    currentTariff: 'dynamic',
    targetMonthlyBillPln: null,
  });
  const pvParams = mapAuditToPvBessParams(audit);
  const evItem = audit.enabledItems.find((i) => i.spec.id === 'ev');
  assert.ok(evItem && evItem.annualKwh > 1500);
  assert.ok(Math.abs(pvParams.houseKwh - (audit.totalAnnualKwh - evItem.annualKwh)) <= 100);
  assert.equal(mapAuditToTodayBillParams(audit).billProfile, 'heat_ev');

  // Samo electric_heating również daje profil heat_ev
  const elHeat = buildInventoryFromSurvey({
    housing: 'flat',
    residents: 2,
    heating: 'electric',
    waterHeating: 'non_electric',
    cooking: 'electric',
  });
  const elAudit = calculateHomeAudit({
    items: elHeat,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 42,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G11',
    targetMonthlyBillPln: null,
  });
  assert.equal(mapAuditToTodayBillParams(elAudit).billProfile, 'heat_ev');
});

test('Appliances: różnicowy buildInventoryFromSurvey i fix flat + heat_pump', () => {
  const s1 = {
    housing: 'flat',
    residents: 3,
    heating: 'district_gas',
    waterHeating: 'non_electric',
    cooking: 'electric',
  };
  const step2 = buildInventoryFromSurvey(s1).map((item) =>
    item.id === 'aquarium' ? { ...item, enabled: true } : item,
  );
  // Zmiana liczby osób z 3 -> 4 zachowuje ręcznie dodane akwarium i skaluje pralkę
  const s2 = { ...s1, residents: 4 };
  const after = buildInventoryFromSurvey(s2, step2, s1);
  assert.equal(after.find((i) => i.id === 'aquarium')?.enabled, true);
  assert.equal(after.find((i) => i.id === 'washer')?.usage, 5);

  // Świadomy wybór flat + heat_pump nie zeruje ogrzewania
  const flatHp = buildInventoryFromSurvey({
    housing: 'flat',
    residents: 2,
    heating: 'heat_pump',
    waterHeating: 'non_electric',
    cooking: 'electric',
  });
  assert.equal(flatHp.find((i) => i.id === 'heat_pump')?.enabled, true);
});

test('Appliances: G12w liczone strefowo i stabilny potencjał z rolling spread', () => {
  const items = buildPresetInventory('house_heat_ev');
  const g12w = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 42,
    distAndMarginBrutto: 0.49,
    currentTariff: 'G12w',
    targetMonthlyBillPln: null,
    hourlyPrices: sampleHourly(1.5, 0.1, 0.5),
  });
  assert.equal(g12w.tariffVerdict.isG11, false);
  assert.ok(g12w.tariffVerdict.headline.includes('G12w'));
  assert.ok(g12w.estimatedShiftAnnualSavingsPln > 0);

  const stable = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 42,
    distAndMarginBrutto: 0.49,
    currentTariff: 'dynamic',
    targetMonthlyBillPln: null,
    hourlyPrices: sampleHourly(1.9, 0.05, 0.5),
    rollingCheapBrutto: 0.4,
    rollingPeakBrutto: 0.9,
  });
  const extreme = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: 1.05,
    fixedMonthlyFeeBrutto: 42,
    distAndMarginBrutto: 0.49,
    currentTariff: 'dynamic',
    targetMonthlyBillPln: null,
    hourlyPrices: sampleHourly(0.6, 0.5, 0.55),
    rollingCheapBrutto: 0.4,
    rollingPeakBrutto: 0.9,
  });
  assert.equal(
    stable.estimatedShiftAnnualSavingsPln,
    extreme.estimatedShiftAnnualSavingsPln,
  );
});

function runTwoPassAudit({
  items,
  operatorId = 'tauron',
  varRate = 1.05,
  housing = 'flat',
  currentTariff = 'G11',
  targetMonthlyBillPln = null,
  hourlyPrices,
  flatQuietHours = housing !== 'house',
}) {
  const phases = housing === 'house' ? 3 : 1;
  const pass1 = calculateHomeAudit({
    items,
    operatorG11VariableBrutto: varRate,
    fixedMonthlyFeeBrutto: estimateMonthlyFixedFeeBrutto(operatorId, 2000, phases),
    distAndMarginBrutto: 0.49,
    currentTariff,
    targetMonthlyBillPln,
    hourlyPrices,
    flatQuietHours,
    housing,
  });
  const exactFixed = estimateMonthlyFixedFeeBrutto(
    operatorId,
    pass1.totalAnnualKwh,
    phases,
  );
  return calculateHomeAudit({
    items,
    operatorG11VariableBrutto: varRate,
    fixedMonthlyFeeBrutto: exactFixed,
    distAndMarginBrutto: 0.49,
    currentTariff,
    targetMonthlyBillPln,
    hourlyPrices,
    flatQuietHours,
    housing,
  });
}

test('Appliances: 8 realistycznych scenariuszy polskich gospodarstw (od kawalerki 60 zł po dom z PC+EV)', () => {
  const hourly = sampleHourly();

  // 1a. Kawalerka 1 os. z indukcją (cel 60 zł/mies.)
  const studioElectric = runTwoPassAudit({
    items: buildInventoryFromSurvey({
      housing: 'studio',
      residents: 1,
      heating: 'district_gas',
      waterHeating: 'non_electric',
      cooking: 'electric',
      lifestyle: 'standard',
    }),
    housing: 'studio',
    targetMonthlyBillPln: 60,
    hourlyPrices: hourly,
  });
  assert.ok(studioElectric.totalAnnualKwh >= 300 && studioElectric.totalAnnualKwh <= 500);
  assert.ok(studioElectric.totalMonthlyPln >= 45 && studioElectric.totalMonthlyPln <= 68);
  assert.equal(studioElectric.calibration.status, 'matched');
  assert.equal(mapAuditToTodayBillParams(studioElectric).monthlyBillPln, 50);

  // 1b. Kawalerka 1 os. z gazem i lekkim trybem dnia
  const studioGas = runTwoPassAudit({
    items: buildInventoryFromSurvey({
      housing: 'studio',
      residents: 1,
      heating: 'district_gas',
      waterHeating: 'non_electric',
      cooking: 'gas',
      lifestyle: 'light',
    }),
    housing: 'studio',
    hourlyPrices: hourly,
  });
  assert.ok(studioGas.totalAnnualKwh >= 200 && studioGas.totalAnnualKwh <= 400);
  assert.ok(studioGas.totalMonthlyPln >= 35 && studioGas.totalMonthlyPln <= 55);

  // 2. Para 2 os. w mieszkaniu z indukcją + praca zdalna
  const coupleOffice = runTwoPassAudit({
    items: buildPresetInventory('flat_small').map((item) =>
      item.id === 'home_office' ? { ...item, enabled: true } : item,
    ),
    housing: 'flat',
    hourlyPrices: hourly,
  });
  assert.ok(coupleOffice.totalAnnualKwh >= 1200 && coupleOffice.totalAnnualKwh <= 1700);
  assert.ok(coupleOffice.totalMonthlyPln >= 140 && coupleOffice.totalMonthlyPln <= 195);

  // 3. Rodzina 2+1 w bloku + gaming PC
  const familyGaming = runTwoPassAudit({
    items: buildPresetInventory('flat_family').map((item) =>
      item.id === 'gaming_pc' ? { ...item, enabled: true } : item,
    ),
    housing: 'flat',
    hourlyPrices: hourly,
  });
  assert.ok(familyGaming.totalAnnualKwh >= 2000 && familyGaming.totalAnnualKwh <= 2700);
  assert.ok(familyGaming.totalMonthlyPln >= 205 && familyGaming.totalMonthlyPln <= 275);

  // 4. Kamienica 2 os. z przepływowym CWU (cel 500 zł) — zero bojlera w hiddenCulprits
  const instantFlat = runTwoPassAudit({
    items: buildInventoryFromSurvey({
      housing: 'flat',
      residents: 2,
      heating: 'district_gas',
      waterHeating: 'instant',
      cooking: 'gas',
    }),
    housing: 'flat',
    targetMonthlyBillPln: 500,
    hourlyPrices: hourly,
  });
  assert.equal(instantFlat.calibration.status, 'under');
  assert.equal(
    instantFlat.calibration.hiddenCulprits.some((c) => c.id === 'boiler'),
    false,
  );

  // 5. Dom 4 os. bez PC (PGE, 3-fazowe)
  const housePge = runTwoPassAudit({
    items: buildPresetInventory('house_standard'),
    operatorId: 'pge',
    varRate: 1.07,
    housing: 'house',
    hourlyPrices: hourly,
  });
  assert.ok(housePge.totalAnnualKwh >= 3000 && housePge.totalAnnualKwh <= 4000);
  assert.ok(housePge.totalMonthlyPln >= 320 && housePge.totalMonthlyPln <= 420);

  // 6. Dom 3 os. z bojlerem w G12w
  const houseBoiler = runTwoPassAudit({
    items: buildInventoryFromSurvey({
      housing: 'house',
      residents: 3,
      heating: 'district_gas',
      waterHeating: 'boiler',
      cooking: 'electric',
    }),
    housing: 'house',
    currentTariff: 'G12w',
    hourlyPrices: hourly,
  });
  assert.ok(houseBoiler.totalAnnualKwh >= 4200 && houseBoiler.totalAnnualKwh <= 6200);
  assert.ok(houseBoiler.estimatedShiftAnnualSavingsPln > 200);

  // 7. Mieszkanie 2 os. z ogrzewaniem elektrycznym i bojlerem
  const electricFlat = runTwoPassAudit({
    items: buildInventoryFromSurvey({
      housing: 'flat',
      residents: 2,
      heating: 'electric',
      waterHeating: 'boiler',
      cooking: 'electric',
    }),
    housing: 'flat',
    currentTariff: 'G12w',
    hourlyPrices: hourly,
  });
  assert.ok(electricFlat.flexibilityPct >= 60);
  assert.equal(mapAuditToTodayBillParams(electricFlat).billProfile, 'heat_ev');

  // 8. Dom 4 os. z pompą ciepła i EV (taryfa dynamiczna)
  const houseHpEv = runTwoPassAudit({
    items: buildPresetInventory('house_heat_ev'),
    housing: 'house',
    currentTariff: 'dynamic',
    hourlyPrices: hourly,
  });
  assert.ok(houseHpEv.totalAnnualKwh >= 9500 && houseHpEv.totalAnnualKwh <= 11500);
  const pvMapped = mapAuditToPvBessParams(houseHpEv);
  assert.ok(pvMapped.evKmPerYear >= 12000);
  assert.ok(pvMapped.houseKwh >= 7000);
});

test('Appliances: przypadki brzegowe, kalibracja over/belowFixedFloor i solver fitInventoryToTargetBill', () => {
  // 0 włączonych sprzętów
  const allOff = APPLIANCE_CATALOG.map((spec) => ({
    id: spec.id,
    enabled: false,
    tier: 'new',
    usage: spec.minUsage,
  }));
  const emptyAudit = runTwoPassAudit({
    items: allOff,
    housing: 'flat',
    targetMonthlyBillPln: 15,
  });
  assert.equal(emptyAudit.totalAnnualKwh, 0);
  assert.equal(emptyAudit.breakdown.fixedPct, 100);
  assert.equal(emptyAudit.topConsumers.length, 0);
  assert.equal(emptyAudit.flexibilityPct, 0);
  assert.equal(emptyAudit.tariffVerdict.recommendSwitch, 'stay_g11');
  assert.equal(Number.isNaN(emptyAudit.totalMonthlyPln), false);
  // Rachunek poniżej opłat stałych
  assert.equal(emptyAudit.calibration.belowFixedFloor, true);
  assert.equal(emptyAudit.calibration.overageCandidates.length, 0);

  // Przeszacowanie + solver z blokadą customAnnualKwh
  const familyWithCustomFridge = buildPresetInventory('flat_family').map((item) =>
    item.id === 'fridge' ? { ...item, customAnnualKwh: 199 } : item,
  );
  const overAudit = runTwoPassAudit({
    items: familyWithCustomFridge,
    housing: 'flat',
    targetMonthlyBillPln: 60,
  });
  assert.equal(overAudit.calibration.status, 'over');
  assert.ok(overAudit.calibration.overageCandidates.length >= 2);
  for (const c of overAudit.calibration.overageCandidates) {
    if (c.action === 'disable') {
      assert.equal(['fridge', 'lighting', 'standby'].includes(c.id), false);
    }
  }

  const fitted = fitInventoryToTargetBill({
    items: familyWithCustomFridge,
    targetMonthlyBillPln: 60,
    operatorG11VariableBrutto: 1.05,
    fixedFeeForKwh: (kwh) => estimateMonthlyFixedFeeBrutto('tauron', kwh, 1),
  });
  assert.ok(fitted.changedCount > 0);
  assert.ok(fitted.resultingMonthlyPln < overAudit.totalMonthlyPln);
  // Nigdy nie wyłącza włączonych urządzeń i nie rusza customAnnualKwh
  for (let i = 0; i < familyWithCustomFridge.length; i += 1) {
    assert.equal(fitted.items[i].enabled, familyWithCustomFridge[i].enabled);
  }
  assert.equal(
    fitted.items.find((i) => i.id === 'fridge')?.customAnnualKwh,
    199,
  );

  // Progi opłaty mocowej URE (500, 1 200, 2 800 kWh/rok)
  const makeAtKwh = (targetKwh) =>
    runTwoPassAudit({
      items: APPLIANCE_CATALOG.map((spec) => ({
        id: spec.id,
        enabled: spec.id === 'fridge',
        tier: 'new',
        usage: 1,
        ...(spec.id === 'fridge' ? { customAnnualKwh: targetKwh } : {}),
      })),
      housing: targetKwh >= 2800 ? 'house' : 'flat',
    });

  assert.ok(makeAtKwh(450).ureThresholdNote?.includes('500 kWh'));
  assert.ok(makeAtKwh(550).ureThresholdNote?.includes('500 kWh'));
  assert.ok(makeAtKwh(1100).ureThresholdNote?.includes('1 200 kWh'));
  assert.ok(makeAtKwh(2650).ureThresholdNote?.includes('2 800 kWh'));
  assert.ok(makeAtKwh(3000).ureThresholdNote?.includes('2 800 kWh'));
});

test('Appliances: computePlannerSavingsSummary wyklucza głośne sprzęty w nocy i używa rolling spread', () => {
  const res = computePlannerSavingsSummary({
    items: [
      {
        id: 'washer',
        kwh: 1,
        cyclesPerYear: 200,
        loudAtNight: true,
        hasWindow: true,
        todayWindowAvgBrutto: 0.4,
      },
      {
        id: 'dryer',
        kwh: 2,
        cyclesPerYear: 100,
        loudAtNight: true,
        hasWindow: true,
        todayWindowAvgBrutto: 0.4,
      },
      {
        id: 'dishwasher',
        kwh: 1.5,
        cyclesPerYear: 200,
        loudAtNight: false,
        hasWindow: true,
        todayWindowAvgBrutto: 0.5,
      },
    ],
    todayWorst3AvgBrutto: 1.5, // dzisiejszy szczyt ekstremalny (1.00 różnicy)
    rollingSpreadBrutto: 0.4, // stabilny spread roczny (0.40 różnicy)
    plannerMode: 'night',
    flatQuietHours: true,
  });

  // Głośne sprzęty w bloku w nocy mają 0 zł w sumie
  assert.equal(res.byId.washer.blockedByQuietHours, true);
  assert.equal(res.byId.washer.todayCycleSavingPln, 0);
  assert.equal(res.byId.washer.annualStableSavingPln, 0);
  assert.equal(res.byId.dryer.blockedByQuietHours, true);
  assert.equal(res.byId.dryer.annualStableSavingPln, 0);

  // Cicha zmywarka liczy dzisiaj = 1.5 * (1.5 - 0.5) = 1.50 zł/cykl
  // a rocznie ze stabilnego spreadu = 1.5 * 200 * 0.4 = 120 zł/rok (nie 300!)
  assert.equal(res.byId.dishwasher.blockedByQuietHours, false);
  assert.equal(res.byId.dishwasher.todayCycleSavingPln, 1.5);
  assert.equal(res.byId.dishwasher.annualStableSavingPln, 120);
  assert.equal(res.totalTodayCycleSavingPln, 1.5);
  assert.equal(res.totalAnnualStableSavingPln, 120);
  assert.equal(res.hasEligibleWindow, true);
});

test('Appliances: metraż m² dla heat_pump i electric_heating oraz migracja starego usage=1', () => {
  const studioEl = buildInventoryFromSurvey({
    housing: 'studio',
    residents: 1,
    heating: 'electric',
    waterHeating: 'non_electric',
    cooking: 'electric',
  }).find((i) => i.id === 'electric_heating');
  assert.equal(studioEl.usage, 30);
  assert.equal(
    computeApplianceAnnualKwh(APPLIANCE_MAP.electric_heating, studioEl),
    1800,
  );
  const studioElMid = { ...studioEl, tier: 'mid' };
  assert.equal(
    computeApplianceAnnualKwh(APPLIANCE_MAP.electric_heating, studioElMid),
    2700,
  );

  const houseHp = buildInventoryFromSurvey({
    housing: 'house',
    residents: 4,
    heating: 'heat_pump',
    waterHeating: 'non_electric',
    cooking: 'electric',
  }).find((i) => i.id === 'heat_pump');
  assert.equal(houseHp.usage, 140);
  assert.equal(
    computeApplianceAnnualKwh(APPLIANCE_MAP.heat_pump, houseHp),
    4760,
  );

  const migrated = migratePersistedAudit(
    {
      version: 2,
      presetId: 'custom',
      survey: {
        housing: 'house',
        residents: 4,
        heating: 'heat_pump',
        waterHeating: 'non_electric',
        cooking: 'electric',
      },
      items: [
        { id: 'heat_pump', enabled: true, tier: 'mid', usage: 1 },
        { id: 'electric_heating', enabled: false, tier: 'mid', usage: 1 },
      ],
      completedWizard: true,
    },
    null,
    null,
  );
  assert.equal(migrated.state.items.find((i) => i.id === 'heat_pump')?.usage, 140);
  assert.equal(
    migrated.state.items.find((i) => i.id === 'electric_heating')?.usage,
    50,
  );
});
