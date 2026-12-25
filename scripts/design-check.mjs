import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function walkFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

const errors = [];

const cssFiles = [
  path.join(rootDir, 'src', 'app', 'globals.css'),
  ...walkFiles(path.join(rootDir, 'src', 'styles'), '.css'),
];
const tsxFiles = walkFiles(path.join(rootDir, 'src', 'components'), '.tsx');
const iconsPath = path.join(rootDir, 'src', 'components', 'Icons.tsx');
const icons = fs.readFileSync(iconsPath, 'utf8');
const logo = fs.readFileSync(path.join(rootDir, 'public', 'logo.svg'), 'utf8');

const cssNoCommentsAll = cssFiles
  .map((f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))
  .join('\n');

// 1. Zero surowych hexów, emotikon, fontWeight 800 i <pattern w src/components/**/*.tsx
for (const file of tsxFiles) {
  const rel = path.relative(rootDir, file);
  const content = fs.readFileSync(file, 'utf8');

  const hexMatches = content.match(/#[0-9a-fA-F]{3,8}\b/g);
  if (hexMatches && hexMatches.length > 0) {
    errors.push(`Surowe hexy w ${rel}: ${[...new Set(hexMatches)].join(', ')}`);
  }

  if (/[⚡🧺🍽️🔋🚗🖨️📤🏢🏠☀️]/.test(content)) {
    errors.push(`Znaleziono niedozwoloną emotikonę w ${rel}`);
  }

  if (/fontWeight\s*=\s*["']?\{?\s*["']?800\b|fontWeight\s*:\s*["']?800\b/.test(content)) {
    errors.push(`Niedozwolona waga fontWeight 800 w ${rel}`);
  }

  if (/<pattern\b/i.test(content)) {
    errors.push(`Niedozwolony znacznik <pattern> w wykresie (${rel})`);
  }
}

// 2. Strażniki CSS (wszystkie pliki w src/app/globals.css + src/styles/*.css)
for (const file of cssFiles) {
  const rel = path.relative(rootDir, file);
  const content = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  const pxFontSizes = content.match(/font-size:\s*[0-9.]+px\b/g);
  if (pxFontSizes && pxFontSizes.length > 0) {
    errors.push(`Sztywne font-size w px w ${rel}: ${pxFontSizes.join(', ')}`);
  }

  if (/font-weight:\s*800\b/.test(content)) {
    errors.push(`Niedozwolona waga font-weight: 800 w ${rel}`);
  }

  if (/repeating-linear-gradient\s*\(/i.test(content)) {
    errors.push(`Niedozwolony repeating-linear-gradient w ${rel}`);
  }

  if (/scale\(\s*0\.985\s*\)/.test(content)) {
    errors.push(`Niedozwolony scale(0.985) w ${rel}`);
  }

  const outlineNoneBlocks = [
    ...content.matchAll(/([^{}]+)\{([^{}]*outline:\s*none[^{}]*)\}/g),
  ];
  for (const [, selector] of outlineNoneBlocks) {
    const sel = selector.trim();
    if (!sel.includes(':focus-visible') && sel !== '.page-wrap:focus' && sel !== '.chart-bar:focus') {
      errors.push(`Gołe outline: none poza :focus-visible w ${rel}: ${sel}`);
    }
  }
}

// 3. Spójny strokeWidth w Icons.tsx (zero strokeWidth="2")
if (/strokeWidth\s*=\s*["']?\{?\s*2\s*\}?["']?/.test(icons)) {
  errors.push('src/components/Icons.tsx zawiera strokeWidth="2" (wymagane 1.75)');
}

// 4. Fokus, reduced motion, wymagane klasy i brak martwych klas
if (!cssNoCommentsAll.includes(':focus-visible')) {
  errors.push('Brak reguł :focus-visible w CSS');
}
if (!cssNoCommentsAll.includes('prefers-reduced-motion')) {
  errors.push('Brak @media (prefers-reduced-motion: reduce) w CSS');
}
for (const req of ['.kpi-value', '.kpi-sub', '.mobile-tabbar']) {
  if (!cssNoCommentsAll.includes(req)) {
    errors.push(`Brak wymaganej klasy ${req} w CSS`);
  }
}
for (const dead of [
  'nav-link',
  'price-display',
  'price-figure',
  'price-unit',
  'hero-summary-text',
  'quick-list',
  'quick-row',
  'quick-right',
  'quick-cost',
]) {
  const re = new RegExp(`\\.${dead}(?![a-zA-Z0-9_-])`);
  if (re.test(cssNoCommentsAll)) {
    errors.push(`Powrót martwej klasy CSS: .${dead}`);
  }
}

// 5. Płaskie geometryczne logo.svg bez gradientów i błyskawicy
if (/<linearGradient|<radialGradient|<defs/i.test(logo)) {
  errors.push('public/logo.svg zawiera niedozwolony gradient/<defs>');
}
if (logo.includes('M36 12L18 34')) {
  errors.push('public/logo.svg nadal zawiera starą ikonę błyskawicy');
}

// 6. Kanoniczna paleta AGENTS.md w tokenach
for (const token of ['#FFFFFF', '#F5F7FA', '#0B2545', '#0057B8']) {
  if (!cssNoCommentsAll.includes(token)) {
    errors.push(`Brak kanonicznego koloru AGENTS.md (${token}) w CSS`);
  }
}

if (errors.length > 0) {
  console.error('design:check FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `design:check OK — Swiss Modernism, ${cssFiles.length} plików CSS, ${tsxFiles.length} plików TSX, 0 hexów, 0 weight 800, 0 pattern/gradient, 0 emotikon, geometryczne logo.svg.`,
);
