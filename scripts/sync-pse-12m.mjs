import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  aggregateQuarterHoursToHourly,
  getSolarWindowStats,
  summarizeHourlyDay,
} from '../src/lib/energy.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '..', 'src', 'data', 'pse-12m-profile.json');
const PSE_TIMEOUT_MS = 10000;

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

async function fetchDayRows(dateStr) {
  const filter = encodeURIComponent(`business_date eq '${dateStr}'`);
  const url = `https://api.raporty.pse.pl/api/rce-pln?$filter=${filter}&$first=100`;
  const resp = await fetch(url, {
    signal: AbortSignal.timeout(PSE_TIMEOUT_MS),
    headers: {
      'User-Agent': 'TaniPradLive/1.0 (12m seasonal sync)',
      Accept: 'application/json',
    },
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${dateStr}`);
  }
  const json = await resp.json();
  return Array.isArray(json.value) ? json.value : [];
}

async function main() {
  const year = 2026;
  const months = [];
  let totalSampleDays = 0;

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const days = m === 12 ? ['05', '12', '20'] : ['05', '15', '25'];
    const dates = days.map((d) => `${year}-${mm}-${d}`);

    const results = await Promise.all(
      dates.map(async (dateStr) => {
        try {
          const rows = await fetchDayRows(dateStr);
          const hourly = aggregateQuarterHoursToHourly(rows);
          if (hourly.length < 20) return null;
          const day = summarizeHourlyDay(dateStr, hourly, rows[0]?.publication_ts || null);
          const solar = getSolarWindowStats(hourly);
          return {
            dateStr,
            avgBrutto: day.summary.avg_brutto_kwh,
            cheapBrutto: day.summary.best_3h_window?.avgBrutto ?? day.summary.avg_brutto_kwh,
            peakBrutto: day.summary.worst_3h_window?.avgBrutto ?? day.summary.avg_brutto_kwh,
            solarNetto: solar?.netBillingAvgSellNetto ?? Math.max(0, day.summary.avg_netto_kwh),
          };
        } catch (err) {
          console.warn(`  [WARN] ${dateStr}: ${err.message}`);
          return null;
        }
      }),
    );

    const valid = results.filter(Boolean);
    if (valid.length === 0) {
      throw new Error(`Brak danych PSE dla miesiąca ${year}-${mm}`);
    }

    totalSampleDays += valid.length;
    const avg = (fn) =>
      Number((valid.reduce((acc, item) => acc + fn(item), 0) / valid.length).toFixed(4));

    const entry = {
      month: m,
      label: MONTH_LABELS[m - 1],
      avgBrutto: avg((x) => x.avgBrutto),
      cheapBrutto: avg((x) => x.cheapBrutto),
      peakBrutto: avg((x) => x.peakBrutto),
      solarNetto: avg((x) => x.solarNetto),
      sampleDays: valid.length,
    };
    months.push(entry);
    console.log(
      `  ${entry.label} (${year}-${mm}): avg=${entry.avgBrutto.toFixed(3)} cheap=${entry.cheapBrutto.toFixed(3)} peak=${entry.peakBrutto.toFixed(3)} solarNetto=${entry.solarNetto.toFixed(3)} (${entry.sampleDays} dni)`,
    );
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'Polskie Sieci Elektroenergetyczne (api.raporty.pse.pl/api/rce-pln)',
    totalSampleDays,
    months,
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`\nZapisano ${months.length} miesięcy (${totalSampleDays} dób) do ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
