import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  aggregateQuarterHoursToHourly,
  getSolarWindowStats,
  isG12wOffPeakDay,
  summarizeHourlyDay,
} from '../src/lib/energy.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '..', 'src', 'data', 'pse-12m-profile.json');
const PSE_TIMEOUT_MS = 15000;

const MONTH_LABELS = [
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
  'Cze',
  'Lip',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
];

function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

async function fetchJson(url) {
  const resp = await fetch(url, {
    signal: AbortSignal.timeout(PSE_TIMEOUT_MS),
    headers: {
      'User-Agent': 'TaniPradLive/1.0 (365d seasonal sync)',
      Accept: 'application/json',
    },
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${url}`);
  }
  return resp.json();
}

async function fetchMonthRowsRange(year, month) {
  const mm = String(month).padStart(2, '0');
  const startStr = `${year}-${mm}-01`;
  const endDay = String(lastDayOfMonth(year, month)).padStart(2, '0');
  const endStr = `${year}-${mm}-${endDay}`;
  const filter = encodeURIComponent(
    `business_date ge '${startStr}' and business_date le '${endStr}'`,
  );
  let nextUrl = `https://api.raporty.pse.pl/api/rce-pln?$filter=${filter}&$first=5000`;
  const allRows = [];
  let guard = 0;

  while (nextUrl && guard < 10) {
    guard += 1;
    const json = await fetchJson(nextUrl);
    const chunk = Array.isArray(json.value) ? json.value : [];
    allRows.push(...chunk);
    nextUrl = typeof json.nextLink === 'string' && json.nextLink.length > 0
      ? json.nextLink
      : null;
  }

  return allRows;
}

function summarizeMonthFromRows(year, month, rows) {
  const byDate = new Map();
  for (const row of rows) {
    const dateStr = String(row?.business_date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    if (!byDate.has(dateStr)) byDate.set(dateStr, []);
    byDate.get(dateStr).push(row);
  }

  const validDays = [];
  for (const [dateStr, dayRows] of byDate.entries()) {
    const hourly = aggregateQuarterHoursToHourly(dayRows);
    if (hourly.length < 20) continue;
    const day = summarizeHourlyDay(dateStr, hourly, dayRows[0]?.publication_ts || null);
    if (!day.summary) continue;
    const solar = getSolarWindowStats(hourly);
    validDays.push({
      dateStr,
      isOffPeak: isG12wOffPeakDay(dateStr),
      avgBrutto: day.summary.avg_brutto_kwh,
      cheapBrutto: day.summary.best_3h_window?.avgBrutto ?? day.summary.avg_brutto_kwh,
      peakBrutto: day.summary.worst_3h_window?.avgBrutto ?? day.summary.avg_brutto_kwh,
      solarNetto: solar?.netBillingAvgSellNetto ?? Math.max(0, day.summary.avg_netto_kwh),
    });
  }

  if (validDays.length === 0) {
    return null;
  }

  const avg = (list, fn) =>
    Number((list.reduce((acc, item) => acc + fn(item), 0) / list.length).toFixed(4));

  const workdays = validDays.filter((d) => !d.isOffPeak);
  const offPeakDays = validDays.filter((d) => d.isOffPeak);

  return {
    month,
    label: MONTH_LABELS[month - 1],
    avgBrutto: avg(validDays, (x) => x.avgBrutto),
    cheapBrutto: avg(validDays, (x) => x.cheapBrutto),
    peakBrutto: avg(validDays, (x) => x.peakBrutto),
    solarNetto: avg(validDays, (x) => x.solarNetto),
    workdayAvgBrutto:
      workdays.length > 0 ? avg(workdays, (x) => x.avgBrutto) : avg(validDays, (x) => x.avgBrutto),
    offPeakDayAvgBrutto:
      offPeakDays.length > 0
        ? avg(offPeakDays, (x) => x.avgBrutto)
        : avg(validDays, (x) => x.avgBrutto),
    sampleDays: validDays.length,
    dates: validDays.map((d) => d.dateStr).sort(),
  };
}

async function main() {
  const year = 2026;
  const previous = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : null;
  const prevTotal = Number(previous?.totalSampleDays || 0);

  const months = [];
  let totalSampleDays = 0;
  let globalMinDate = null;
  let globalMaxDate = null;

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    let summary = null;
    try {
      const rows = await fetchMonthRowsRange(year, m);
      summary = summarizeMonthFromRows(year, m, rows);
    } catch (err) {
      console.warn(`  [WARN] ${year}-${mm}: ${err.message}`);
    }

    if (!summary) {
      throw new Error(`Brak pełnych danych PSE dla miesiąca ${year}-${mm} — nie nadpisano ${OUT_PATH}`);
    }

    totalSampleDays += summary.sampleDays;
    if (summary.dates.length > 0) {
      const first = summary.dates[0];
      const last = summary.dates[summary.dates.length - 1];
      if (!globalMinDate || first < globalMinDate) globalMinDate = first;
      if (!globalMaxDate || last > globalMaxDate) globalMaxDate = last;
    }

    const { dates: _dates, ...entry } = summary;
    months.push(entry);
    console.log(
      `  ${entry.label} (${year}-${mm}): avg=${entry.avgBrutto.toFixed(3)} cheap=${entry.cheapBrutto.toFixed(3)} peak=${entry.peakBrutto.toFixed(3)} work=${entry.workdayAvgBrutto.toFixed(3)} off=${entry.offPeakDayAvgBrutto.toFixed(3)} (${entry.sampleDays} dni)`,
    );
  }

  if (months.length !== 12 || totalSampleDays <= prevTotal) {
    throw new Error(
      `Pobrano za mało dni (${totalSampleDays} vs obecne ${prevTotal}) — zachowano dotychczasowy plik.`,
    );
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'Polskie Sieci Elektroenergetyczne (api.raporty.pse.pl/api/rce-pln)',
    periodStart: globalMinDate,
    periodEnd: globalMaxDate,
    totalSampleDays,
    months,
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(
    `\nZapisano ${months.length} miesięcy (${totalSampleDays} dób, ${globalMinDate}..${globalMaxDate}) do ${OUT_PATH}`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
