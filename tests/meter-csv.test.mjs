import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_METER_CSV_BYTES,
  buildSampleMeterCsv,
  evaluateMeterTariffs,
  parseMeterCsv,
} from '../src/lib/meterCsv.ts';

test('MeterCsv: Tauron eLicznik preferuje kolumnę "po zbilansowaniu" i korektę godziny końcowej (1..24)', () => {
  const csv = [
    'Data;Godzina;Pobór przed bilansowaniem [kWh];Pobór po zbilansowaniu [kWh];Oddanie po zbilansowaniu [kWh]',
    // Godzina 14 = 13:00–14:00 (tania strefa G12!)
    '2026-03-10;14;9,00;2,50;0,00',
    // Godzina 16 = 15:00–16:00 (droga strefa G12!)
    '2026-03-10;16;9,00;1,50;0,00',
    // Godzina 13 = 12:00–13:00 (droga strefa G12, oddanie PV)
    '2026-03-10;13;9,00;0,00;3,20',
  ].join('\n');

  const res = parseMeterCsv(csv, 'tauron');
  assert.equal(res.ok, true);
  assert.equal(res.profile.detectedSource, 'tauron');
  assert.equal(res.profile.timeConvention, 'hour_ending');
  assert.equal(res.profile.totalImportKwh, 4);
  assert.equal(res.profile.totalExportKwh, 3.2);
  assert.equal(res.profile.hasPvExport, true);
  // Tylko godzina 14 (-> slot 13:00) jest w taniej strefie G12
  assert.equal(res.profile.g12OffPeakKwh, 2.5);
  assert.equal(res.profile.g12PeakKwh, 1.5);
  assert.equal(res.profile.g12OffPeakSharePct, 62.5);
  assert.equal(res.profile.isShortPeriod, true);
});

test('MeterCsv: Energa 15-min anonimizuje PPE, ignoruje energię bierną (kvarh) i sumuje kwadranse', () => {
  const secretPpe = '590123456789012345';
  const rows = [
    'PPE;Data i czas;Energia czynna pobrana A+ [kWh];Energia bierna indukcyjna [kvarh]',
    // 13:15, 13:30, 13:45, 14:00 -> wszystkie należą do godziny 13:00–14:00 (tania G12!)
    `${secretPpe};2026-05-12 13:15:00;0,50;99,00`,
    `${secretPpe};2026-05-12 13:30:00;0,50;99,00`,
    `${secretPpe};2026-05-12 13:45:00;0,50;99,00`,
    `${secretPpe};2026-05-12 14:00:00;0,50;99,00`,
    // 00:00 kolejnego dnia -> należy do 23:00–24:00 dnia 2026-05-12 (tania G12!)
    `${secretPpe};2026-05-13 00:00:00;1,00;50,00`,
    // 15:15 -> należy do 15:00–16:00 (droga G12!)
    `${secretPpe};2026-05-12 15:15:00;1,00;50,00`,
  ].join('\n');

  const res = parseMeterCsv(rows, 'energa');
  assert.equal(res.ok, true);
  assert.equal(res.profile.resolutionMinutes, 15);
  assert.equal(res.profile.strippedSensitiveColumns, true);
  assert.equal(JSON.stringify(res).includes(secretPpe), false);
  assert.equal(res.profile.totalImportKwh, 4);
  assert.equal(res.profile.g12OffPeakKwh, 3);
  assert.equal(res.profile.g12PeakKwh, 1);
  assert.equal(res.profile.daysCount, 1);
  assert.equal(res.profile.startDate, '2026-05-12');
  assert.equal(res.profile.endDate, '2026-05-12');
});

test('MeterCsv: PGE macierzowy format (H01..H24) parsuje poprawnie i usuwa PPE', () => {
  const secretPpe = '590999888777666555';
  const headers = ['Data', 'PPE', ...Array.from({ length: 24 }, (_, i) => `H${String(i + 1).padStart(2, '0')}`)];
  const values = ['2026-02-11', secretPpe, ...Array(24).fill('0,00')];
  values[2 + 0] = '1,25'; // H01 -> 00:00–01:00 (tania G12)
  values[2 + 13] = '0,75'; // H14 -> 13:00–14:00 (tania G12)
  values[2 + 18] = '2,00'; // H19 -> 18:00–19:00 (droga G12)

  const csv = [headers.join(';'), values.join(';')].join('\n');
  const res = parseMeterCsv(csv, 'pge');
  assert.equal(res.ok, true);
  assert.equal(res.profile.detectedSource, 'pge');
  assert.equal(res.profile.strippedSensitiveColumns, true);
  assert.equal(JSON.stringify(res).includes(secretPpe), false);
  assert.equal(res.profile.totalImportKwh, 4);
  assert.equal(res.profile.g12OffPeakKwh, 2);
  assert.equal(res.profile.g12PeakKwh, 2);
});

test('MeterCsv: dekoduje Windows-1250 i zachowuje 100% kWh w jesiennej dobie 25h (DST)', () => {
  const lines = [
    'Data;Godzina;Pobór [kWh]',
    '2026-10-25;1;1,00',
    '2026-10-25;2A;1,00',
    '2026-10-25;2B;1,50',
    '2026-10-25;3;1,00',
    '2026-10-25;18;2,00',
  ].join('\n');

  // Ręczne kodowanie Windows-1250 (znak 'ó' -> 0xF3)
  const bytes = Uint8Array.from(lines, (ch) =>
    ch === 'ó' ? 0xf3 : ch.charCodeAt(0) & 0x7f,
  );

  const res = parseMeterCsv(bytes, 'tauron');
  assert.equal(res.ok, true);
  assert.equal(res.profile.encoding, 'windows-1250');
  assert.equal(res.profile.totalImportKwh, 6.5);
  // 2026-10-25 to niedziela -> 100% zużycia w G12w
  assert.equal(res.profile.g12wOffPeakSharePct, 100);
});

test('MeterCsv: G12w rozpoznaje polskie święta ruchome i evaluateMeterTariffs działa dla każdego OSD', () => {
  const csv = [
    'Data;Godzina;Pobór [kWh]',
    // Poniedziałek Wielkanocny 2026 (2026-04-06) godz. 18:00 -> tania G12w, droga G12!
    '2026-04-06;19;10,00',
    // Boże Ciało 2026 (2026-06-04) godz. 18:00 -> tania G12w, droga G12!
    '2026-06-04;19;10,00',
  ].join('\n');

  const res = parseMeterCsv(csv, 'tauron');
  assert.equal(res.ok, true);
  assert.equal(res.profile.g12OffPeakSharePct, 0);
  assert.equal(res.profile.g12wOffPeakSharePct, 100);

  const pge = evaluateMeterTariffs(res.profile, 'pge');
  const eon = evaluateMeterTariffs(res.profile, 'eon');
  assert.equal(pge.operatorId, 'pge');
  assert.equal(eon.operatorId, 'eon');
  assert.notEqual(pge.annualCostG11, eon.annualCostG11);
  assert.ok(pge.breakEvenOffPeakPct > 38 && pge.breakEvenOffPeakPct < 43);
  assert.equal(pge.safetyStatus, 'safe');
  assert.ok(pge.g12wMarginPct > 50);

  // Profil z dużym poborem wyłącznie w szczycie roboczym -> safetyStatus: 'risk'
  const peakCsv = [
    'Data;Godzina;Pobór [kWh]',
    '2026-03-11;19;20,00', // środa 18:00–19:00 -> 0% w taniej G12 i G12w
  ].join('\n');
  const peakRes = parseMeterCsv(peakCsv, 'tauron');
  assert.equal(peakRes.ok, true);
  assert.equal(peakRes.tariffs.safetyStatus, 'risk');
  assert.ok(peakRes.tariffs.g12MarginPct < -35);
  assert.ok(peakRes.tariffs.g12wMarginPct < -35);
});

test('MeterCsv: obsługa błędów (pusty, nie-CSV, >15 MB) oraz pełny przykład 365 dni', () => {
  assert.equal(parseMeterCsv('', 'tauron').ok, false);
  assert.equal(parseMeterCsv('to nie jest plik pomiarowy', 'tauron').ok, false);
  assert.equal(
    parseMeterCsv('foo;bar\n1;2\n', 'tauron').ok,
    false,
  );
  const oversized = new Uint8Array(MAX_METER_CSV_BYTES + 1);
  assert.equal(parseMeterCsv(oversized, 'tauron').ok, false);

  const sample = buildSampleMeterCsv(2026);
  const res = parseMeterCsv(sample, 'tauron');
  assert.equal(res.ok, true);
  assert.equal(res.profile.daysCount, 365);
  assert.equal(res.profile.monthsCount, 12);
  assert.equal(res.profile.isShortPeriod, false);
  assert.equal(res.profile.hourlyProfile24h.length, 24);
  const shareSum = res.profile.hourlyProfile24h.reduce((s, h) => s + h.sharePct, 0);
  assert.ok(Math.abs(shareSum - 100) <= 0.5, `Suma udziałów 24h = ${shareSum}`);
  assert.ok(
    res.profile.annualizedImportKwh > 3000 &&
      res.profile.annualizedImportKwh < 4600,
    `Roczne zużycie próbki poza zakresem: ${res.profile.annualizedImportKwh}`,
  );
});
