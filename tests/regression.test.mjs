import test from 'node:test';
import assert from 'node:assert/strict';

import {
  aggregateQuarterHoursToHourly,
  detectOperatorByZip,
  findBestNightWindow,
  findBestWindow,
  findBestWindowInRange,
  findWorstWindow,
  getPriceStatusTier,
  isG12wOffPeakDay,
  isPolishPublicHoliday,
  parseQuarterHours,
} from '../src/lib/energy.ts';

// Uwaga: polandDateString z src/lib/pse.ts nie jest tu testowana — pse.ts ma
// extensionless import ('./energy'), na którym goły Node pada przy imporcie.
// Po zmianie importu na './energy.ts' (poza zakresem tego pliku) warto dopisać
// test strefy Europe/Warsaw.

const H = (hour, netto) => ({
  hour,
  label: `${String(hour).padStart(2, '0')}:00`,
  rce_mwh: netto * 1000,
  netto_kwh: netto,
  brutto_kwh: netto * 1.23,
});

const fullDay = (priceForHour) =>
  Array.from({ length: 24 }, (_, h) => H(h, priceForHour(h)));

test('Regresja: święta ruchome G12w (Poniedziałek Wielkanocny, Boże Ciało, Wigilia)', () => {
  // Poniedziałek Wielkanocny i Boże Ciało
  for (const date of ['2025-04-21', '2025-06-19', '2026-04-06', '2026-06-04']) {
    assert.equal(isPolishPublicHoliday(date), true, `${date} ma być świętem`);
    assert.equal(isG12wOffPeakDay(date), true, `${date} ma być dniem pozaszczytowym G12w`);
  }
  // Dni sąsiednie (zwykłe dni robocze) nie są świętami
  for (const date of ['2025-04-22', '2025-06-20', '2026-04-07', '2026-06-05']) {
    assert.equal(isPolishPublicHoliday(date), false, `${date} nie jest świętem`);
    assert.equal(isG12wOffPeakDay(date), false, `${date} nie jest dniem pozaszczytowym G12w`);
  }
  // Wigilia ustawowo wolna dopiero od 2025 r.
  assert.equal(isPolishPublicHoliday('2024-12-24'), false);
  assert.equal(isG12wOffPeakDay('2024-12-24'), false); // wtorek
  assert.equal(isPolishPublicHoliday('2025-12-24'), true);
  assert.equal(isG12wOffPeakDay('2025-12-24'), true); // środa
});

test('Regresja: okna z minStartHour nie rekomendują godzin z przeszłości', () => {
  // Najtaniej w nocy (godz. 0–2), drożej im później
  const hourly = fullDay((h) => 0.1 + h * 0.05);

  assert.equal(findBestWindow(hourly, 3).start, 0);
  assert.equal(findBestWindow(hourly, 3, { minStartHour: 20 }).start, 20);
  // Za późno na ciągłe 3h przed końcem doby — brak okna zamiast okna z przeszłości
  assert.equal(findBestWindow(hourly, 3, { minStartHour: 22 }), null);

  // Planer dzienny 07–22 z bieżącą godziną
  assert.equal(
    findBestWindowInRange(hourly, 2, 7, 22, { minStartHour: 20 }).start,
    20,
  );
  assert.equal(
    findBestWindowInRange(hourly, 2, 7, 22, { minStartHour: 21 }),
    null,
  );

  // Planer nocny ma osobne testy findBestNightWindow poniżej — zakres
  // 22–7 na samych danych dzisiejszych rekomendował minioną noc.
});

test('Regresja: planer nocny przed 22:00 nie rekomenduje minionej nocy i używa cen jutra', () => {
  // Dziś najtaniej było po północy (miniona noc), wieczór drogi;
  // jutro po północy tanio. O 15:00 okno ma pochodzić z jutra,
  // a nie z dzisiejszych godzin 00:00–03:00.
  const today = fullDay((h) => (h < 3 ? 0.01 : h >= 22 ? 1 : 0.5));
  const tomorrow = fullDay((h) => (h < 3 ? 0.2 : 0.5));

  const win = findBestNightWindow(today, tomorrow, 3, 15);
  assert.equal(win.start, 0);
  assert.equal(win.end, 3);
  assert.equal(win.startDayOffset, 1); // jutro, nie dziś
  assert.equal(win.endDayOffset, 1);
  assert.equal(win.crossesMidnight, false);
  assert.equal(win.avgNetto, 0.2); // ceny jutra, nie dzisiejsze 0,01

  // Okno przechodzące przez północ: dziś 22–23 + jutro 00.
  const todayCheapEvening = fullDay((h) => (h >= 22 ? 0.1 : 0.5));
  const tomorrowCheapMidnight = fullDay((h) => (h === 0 ? 0.1 : 1));
  const crossing = findBestNightWindow(todayCheapEvening, tomorrowCheapMidnight, 3, 15);
  assert.equal(crossing.start, 22);
  assert.equal(crossing.end, 1);
  assert.equal(crossing.startDayOffset, 0);
  assert.equal(crossing.endDayOffset, 1);
  assert.equal(crossing.crossesMidnight, true);
  assert.equal(crossing.avgNetto, 0.1);
});

test('Regresja: planer nocny o 23:00 liczy okno 23:00–02:00 z cen jutra, nie dzisiejszych 00–01', () => {
  // Dzisiejsze 00:00–01:00 były bardzo tanie (przeszłość), jutrzejsze
  // są droższe — średnia okna przez północ ma użyć jutra.
  const today = fullDay((h) => (h < 2 ? 0.01 : h === 23 ? 0.9 : 0.5));
  const tomorrow = fullDay((h) => (h < 2 ? 0.3 : 2));

  const win = findBestNightWindow(today, tomorrow, 3, 23);
  assert.equal(win.start, 23);
  assert.equal(win.end, 2);
  assert.equal(win.startDayOffset, 0);
  assert.equal(win.endDayOffset, 1);
  assert.equal(win.crossesMidnight, true);
  // (0,9 + 0,3 + 0,3) / 3 = 0,5; z cenami dzisiejszymi byłoby ~0,31.
  assert.equal(win.avgNetto, 0.5);
});

test('Regresja: planer nocny bez cen na jutro ogranicza się do dziś 22:00–24:00', () => {
  const today = fullDay((h) => (h < 3 ? 0.01 : h >= 22 ? 0.4 : 0.5));

  // Przed publikacją cen na jutro (pusta lista / brak danych) dłuższe
  // okna nie istnieją zamiast korzystać z minionej nocy.
  for (const tomorrow of [[], null, undefined]) {
    const win2h = findBestNightWindow(today, tomorrow, 2, 15);
    assert.equal(win2h.start, 22);
    assert.equal(win2h.end, 0);
    assert.equal(win2h.startDayOffset, 0);
    assert.equal(win2h.endDayOffset, 1);
    assert.equal(win2h.avgNetto, 0.4);
    assert.equal(findBestNightWindow(today, tomorrow, 3, 15), null);
    assert.equal(findBestNightWindow(today, tomorrow, 4, 15), null);
  }

  // O 23:00 bez jutra zostaje tylko jedna godzina — brak okna 2h.
  assert.equal(findBestNightWindow(today, [], 2, 23), null);
});

test('Regresja: planer nocny po północy używa reszty dzisiejszej nocy', () => {
  // O 03:00 godziny 00–02 już minęły, a jutro jest nieistotne.
  const today = fullDay((h) => (h < 3 ? 0.01 : h < 6 ? 0.4 : 1));
  const tomorrow = fullDay(() => 0.01);

  const win = findBestNightWindow(today, tomorrow, 3, 3);
  assert.equal(win.start, 3);
  assert.equal(win.end, 6);
  assert.equal(win.startDayOffset, 0);
  assert.equal(win.endDayOffset, 0);
  assert.equal(win.crossesMidnight, false);
  assert.equal(win.avgNetto, 0.4);

  // O 06:00 do końca nocy została godzina — brak okna 2h.
  assert.equal(findBestNightWindow(today, tomorrow, 2, 6), null);
  // O północy cała dzisiejsza noc jest jeszcze przed nami.
  const fromMidnight = findBestNightWindow(today, tomorrow, 3, 0);
  assert.equal(fromMidnight.start, 0);
  assert.equal(fromMidnight.startDayOffset, 0);
  assert.equal(fromMidnight.avgNetto, 0.01);
});

test('Regresja: luka w godzinach przerywa okno (brak przejścia przez dziurę)', () => {
  // Brak godz. 12:00 — nie ma ciągłych 3 godzin mimo niskich cen po obu stronach
  const gap = [H(10, 0.1), H(11, 0.1), H(13, 0.1), H(14, 0.1)];
  assert.equal(findBestWindow(gap, 3), null);
  assert.equal(findWorstWindow(gap, 3), null);

  // Okno nie „przeskakuje” dziury: wygrywa ciągły blok 13–15, nie 10,11,13
  const gapWithBlock = [H(10, 0.1), H(11, 0.1), H(13, 0.01), H(14, 0.01), H(15, 0.01)];
  const win = findBestWindow(gapWithBlock, 3);
  assert.equal(win.start, 13);
  assert.equal(win.end, 16);

  // minStartHour NaN traktujemy jak brak opcji, a nie ciche wyłączenie
  // ograniczenia przez porównania z NaN.
  const rising = fullDay((h) => 0.1 + h * 0.05);
  assert.equal(findBestWindow(rising, 3, { minStartHour: NaN }).start, 0);

  // Okna z ceną NaN są pomijane (best i worst), a same NaN dają null.
  const withNaN = [H(10, NaN), H(11, 0.01), H(12, 0.01), H(13, 0.5), H(14, 0.5), H(15, 0.5)];
  assert.equal(findBestWindow(withNaN, 3).start, 11);
  assert.equal(findWorstWindow(withNaN, 3).start, 13);
  assert.equal(findBestWindow([H(10, NaN), H(11, NaN)], 2), null);
  assert.equal(findWorstWindow([H(10, NaN), H(11, NaN)], 2), null);

  // Puste / za krótkie dane
  assert.equal(findBestWindow([], 2), null);
  assert.equal(findBestWindow([H(10, 0.1)], 2), null);
  assert.equal(findBestWindowInRange([], 2, 7, 22), null);
});

test('Regresja: parseQuarterHours odrzuca nieprawidłowe minuty (:99, :07) i śmieci na końcu okresu', () => {
  const rows = [
    { period: '12:00', rce_pln: 400 },
    { period: '12:15', rce_pln: 410 },
    { period: '12:99', rce_pln: 100 },
    { period: '12:07', rce_pln: 100 },
    { period: '12:60', rce_pln: 100 },
    { period: '24:00', rce_pln: 100 },
    { period: '14:00abc', rce_pln: 100 },
    { period: '14:15 - 14:30xyz', rce_pln: 100 },
    { period: '13:00 - 13:15', rce_pln: 420 },
  ];
  const parsed = parseQuarterHours(rows);
  assert.deepEqual(
    parsed.map((q) => q.period),
    ['12:00', '12:15', '13:00 - 13:15'],
  );
});

test('Regresja: deduplikacja kwadransów (z wyjątkiem jesiennej zmiany czasu)', () => {
  // Zwykła doba: duplikat okresu odrzucany, zostaje pierwszy wiersz
  const dup = parseQuarterHours([
    { period: '10:00', rce_pln: 400 },
    { period: '10:00', rce_pln: 999 },
    { period: '10:15', rce_pln: 410 },
  ]);
  assert.equal(dup.length, 2);
  assert.equal(dup[0].rce_mwh, 400);

  const fullDayRows = Array.from({ length: 24 }, (_, h) =>
    [0, 15, 30, 45].map((m) => ({
      period: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      rce_pln: 400,
    })),
  ).flat();

  // Doba 25h: dokładnie 100 wierszy i 96 unikalnych okresów — godz. 02:00
  // występuje legalnie dwa razy (8 kwadransów, średnia z obu wystąpień).
  const repeatedHour2 = [0, 15, 30, 45].map((m) => ({
    period: `02:${String(m).padStart(2, '0')}`,
    rce_pln: 500,
  }));
  const fallDayRows = [...fullDayRows, ...repeatedHour2];
  assert.equal(fallDayRows.length, 100);
  const fallDay = parseQuarterHours(fallDayRows);
  assert.equal(fallDay.length, 100);
  assert.equal(fallDay.filter((q) => q.period === '02:00').length, 2);
  const fallHour2 = aggregateQuarterHoursToHourly(fallDayRows).find((h) => h.hour === 2);
  assert.equal(fallHour2.quartersCount, 8);
  assert.equal(fallHour2.rce_mwh, 450);

  // Regresja: duplikat 02:00 w zwykłej dobie (96 + 1 = 97 wierszy) NIE jest
  // dobą 25h — duplikat odrzucany (pierwszy wygrywa), godzina ma 4 kwadranse,
  // a nie średnią z 5 wartości.
  const ordinaryDayDupRows = [...fullDayRows, { period: '02:00', rce_pln: 999 }];
  assert.equal(ordinaryDayDupRows.length, 97);
  const ordinaryDayDup = parseQuarterHours(ordinaryDayDupRows);
  assert.equal(ordinaryDayDup.length, 96);
  assert.equal(ordinaryDayDup.filter((q) => q.period === '02:00').length, 1);
  assert.equal(ordinaryDayDup.find((q) => q.period === '02:00').rce_mwh, 400);
  const ordinaryHour2 = aggregateQuarterHoursToHourly(ordinaryDayDupRows).find(
    (h) => h.hour === 2,
  );
  assert.equal(ordinaryHour2.quartersCount, 4);
  assert.equal(ordinaryHour2.rce_mwh, 400);

  // 100 wierszy, ale tylko 95 unikalnych okresów (brak 05:00, nadmiar
  // duplikatów 02:00) to też nie doba 25h — deduplikacja normalna.
  const notDstRows = [
    ...fullDayRows.filter((row) => row.period !== '05:00'),
    ...repeatedHour2,
    { period: '02:00', rce_pln: 500 },
  ];
  assert.equal(notDstRows.length, 100);
  assert.equal(parseQuarterHours(notDstRows).length, 95);

  // ...a duplikat innej godziny też jest odrzucany
  const fallDayBadDup = parseQuarterHours([
    ...fullDayRows,
    { period: '03:00', rce_pln: 500 },
  ]);
  assert.equal(fallDayBadDup.length, 96);
});

test('Regresja: niepełna godzina ma complete=false i quartersCount', () => {
  const rows = [
    { period: '10:00', rce_pln: 400 },
    { period: '10:15', rce_pln: 440 },
    { period: '11:00', rce_pln: 400 },
    { period: '11:15', rce_pln: 400 },
    { period: '11:30', rce_pln: 400 },
    { period: '11:45', rce_pln: 400 },
  ];
  const hourly = aggregateQuarterHoursToHourly(rows);
  const h10 = hourly.find((h) => h.hour === 10);
  const h11 = hourly.find((h) => h.hour === 11);
  assert.equal(h10.quartersCount, 2);
  assert.equal(h10.complete, false);
  assert.equal(h10.rce_mwh, 420);
  assert.equal(h11.quartersCount, 4);
  assert.equal(h11.complete, true);
});

test('Regresja: getPriceStatusTier — brak danych to unavailable, nie „tani”', () => {
  assert.equal(getPriceStatusTier(0, 0), 'unavailable');
  assert.equal(getPriceStatusTier(null, 1), 'unavailable');
  assert.equal(getPriceStatusTier(1, null), 'unavailable');
  assert.equal(getPriceStatusTier(undefined, undefined), 'unavailable');
  assert.equal(getPriceStatusTier(NaN, 1), 'unavailable');
  assert.equal(getPriceStatusTier(1, NaN), 'unavailable');

  assert.equal(getPriceStatusTier(0.8, 1), 'cheap');
  assert.equal(getPriceStatusTier(0.9, 1), 'cheap');
  assert.equal(getPriceStatusTier(1, 1), 'mid');
  assert.equal(getPriceStatusTier(1.1, 1), 'high');
  assert.equal(getPriceStatusTier(1.2, 1), 'high');
  // Ujemna średnia RCE: kierunek porównania zachowany
  assert.equal(getPriceStatusTier(-0.2, -0.1), 'cheap');
  assert.equal(getPriceStatusTier(0, -0.1), 'high');
});

test('Regresja: detectOperatorByZip wymaga pełnego kodu pocztowego', () => {
  // Sam prefiks w trakcie pisania nie przełącza operatora
  assert.equal(detectOperatorByZip('00'), null);
  assert.equal(detectOperatorByZip('0'), null);
  assert.equal(detectOperatorByZip('00-1'), null);
  assert.equal(detectOperatorByZip(''), null);
  assert.equal(detectOperatorByZip('abc'), null);

  // Pełny kod XX-XXX i 5 cyfr działają
  assert.equal(detectOperatorByZip('00-120'), 'eon');
  assert.equal(detectOperatorByZip('00120'), 'eon');
  assert.equal(detectOperatorByZip('30-001'), 'tauron');
  assert.equal(detectOperatorByZip('60-001'), 'enea');
  assert.equal(detectOperatorByZip('80-210'), 'energa');
  assert.equal(detectOperatorByZip('20-001'), 'pge');
});
