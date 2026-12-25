import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Reguła Zero AI Slop jest zapisana w AGENTS.md i brak emotikon w UI Next.js', () => {
  const agents = fs.readFileSync(path.join(rootDir, 'AGENTS.md'), 'utf8');
  assert.ok(agents.includes('Zero AI Slop'));

  const dashboardTsx = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'EnergyDashboard.tsx'),
    'utf8',
  );
  // Sprawdzenie, że w głównym komponencie UI nie ma losowych emotikon AI slop
  assert.equal(/[⚡🧺🍽️🔋🚗🖨️📤🏢🏠☀️]/.test(dashboardTsx), false);
});

test('Konfiguracja Next.js zawiera wszystkie wymagane nagłówki bezpieczeństwa', () => {
  const nextConfig = fs.readFileSync(path.join(rootDir, 'next.config.ts'), 'utf8');
  assert.ok(nextConfig.includes('Content-Security-Policy'));
  assert.ok(nextConfig.includes('X-Frame-Options'));
  assert.ok(nextConfig.includes('X-Content-Type-Options'));
  assert.ok(nextConfig.includes('Referrer-Policy'));
  assert.ok(nextConfig.includes('Permissions-Policy'));
  assert.ok(nextConfig.includes('poweredByHeader: false'));
});

test('Plik logo.svg oraz manifest.json (PWA) istnieją i są poprawne', () => {
  const svg = fs.readFileSync(path.join(rootDir, 'public', 'logo.svg'), 'utf8');
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('</svg>'));

  const manifest = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'public', 'manifest.json'), 'utf8'),
  );
  assert.equal(manifest.short_name, 'TaniPrąd');
  assert.equal(manifest.display, 'standalone');
});

test('Wszystkie podstrony SEO i JSON-LD są zdefiniowane', () => {
  const seoTs = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'seo.ts'), 'utf8');
  for (const slug of [
    'taryfa-dynamiczna-tauron',
    'taryfa-dynamiczna-pge',
    'taryfa-dynamiczna-enea',
    'taryfa-dynamiczna-energa',
    'taryfa-dynamiczna-eon',
    'kalkulator-magazynu-energii',
    'kalkulator-zuzycia-pradu',
    'ladowanie-auta-elektrycznego',
    'moje-rachunki',
  ]) {
    assert.ok(seoTs.includes(slug), `Brak trasy SEO: ${slug}`);
  }
});

test('Architektura 6 widoków (App Shell) jest skonfigurowana dla desktopu i mobile', () => {
  const seoTs = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'seo.ts'), 'utf8');
  assert.ok(seoTs.includes('export type DashboardTab'));
  assert.ok(seoTs.includes("defaultTab: 'today'"));
  assert.ok(seoTs.includes("defaultTab: 'planner'"));
  assert.ok(seoTs.includes("defaultTab: 'bess_pv'"));
  assert.ok(seoTs.includes("defaultTab: 'ev'"));
  assert.ok(seoTs.includes("defaultTab: 'bills'"));

  const css = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'globals.css'),
    'utf8',
  );
  assert.ok(css.includes('.mobile-tabbar'));

  const dashboardTsx = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'EnergyDashboard.tsx'),
    'utf8',
  );
  assert.ok(dashboardTsx.includes('aria-current='));
  assert.ok(dashboardTsx.includes('mobile-tabbar'));
});

test('Brak natrętnych okien przeglądarki (window.alert/confirm/prompt) w src/', () => {
  function walkSrc(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkSrc(full));
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
        out.push(full);
      }
    }
    return out;
  }

  for (const file of walkSrc(path.join(rootDir, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /\bwindow\.(alert|confirm|prompt)\s*\(/.test(content),
      false,
      `Znaleziono window.alert/confirm/prompt w ${path.relative(rootDir, file)}`,
    );
  }
});

test('Kontrakt UX (Etapy A–D): NextStepBar, stabilne popovery i bezpieczne potwierdzenia', () => {
  const nextStepBarPath = path.join(
    rootDir,
    'src',
    'components',
    'dashboard',
    'NextStepBar.tsx',
  );
  assert.ok(fs.existsSync(nextStepBarPath), 'Brak komponentu NextStepBar.tsx');

  const viewsDir = path.join(rootDir, 'src', 'components', 'dashboard', 'views');
  for (const file of [
    'TodayView.tsx',
    'PlannerView.tsx',
    'PvBessView.tsx',
    'EvView.tsx',
    'BillsView.tsx',
    'MapView.tsx',
  ]) {
    const content = fs.readFileSync(path.join(viewsDir, file), 'utf8');
    assert.ok(content.includes('NextStepBar'), `Brak NextStepBar w ${file}`);
  }

  const wizard = fs.readFileSync(
    path.join(viewsDir, 'planner', 'AuditWizard.tsx'),
    'utf8',
  );
  assert.ok(wizard.includes('openRooms'));
  assert.equal(wizard.includes("'' as ApplianceRoom"), false);

  const chart = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'dashboard', 'PsePriceChart.tsx'),
    'utf8',
  );
  assert.ok(chart.includes('chart-more-popover'));
  assert.equal(chart.includes('<details className="chart-more-options">'), false);

  const bills = fs.readFileSync(path.join(viewsDir, 'BillsView.tsx'), 'utf8');
  assert.ok(bills.includes('inline-confirm-bar'));
  assert.ok(bills.includes('UndoIcon'));
});
