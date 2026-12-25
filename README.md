# TaniPrąd.pl

Niezależny kalkulator cen energii elektrycznej w Polsce oparty na oficjalnych, publicznych danych Polskich Sieci Elektroenergetycznych (PSE — Rynkowa Cena Energii RCE). Bez rejestracji, bez zbierania numerów telefonu i bez płatnych kluczy API.

## Zakres funkcji (6 widoków)

- **Dzisiaj i Jutro** — zegar czasu rzeczywistego (`Europe/Warsaw`), szybki test rachunku z progami opłaty mocowej URE 2026 (1-f / 3-f), Czerwony Radar Szczytu oraz interaktywny wykres cen (`1h` / `15 min`) z automatycznym odświeżaniem przez `/api/pse`.
- **Planer domu i audyt urządzeń** — 6-krokowa ankieta domowa, katalog 30 sprzętów, 24-godzinny profil obciążenia, kalibracja do realnego rachunku oraz najtańsze okna pracy urządzeń (z uwzględnieniem ciszy nocnej).
- **PV i Magazyn** — stawki sprzedaży net-billing (RCE netto z obcięciem cen ujemnych do 0,00 zł zgodnie z ustawą o OZE), próg opłacalności cyklu BESS (sprawność AC–DC–AC 86%, degradacja LFP) oraz 12-miesięczny kalkulator oszczędności z trzema scenariuszami (ostrożny, bazowy, aktywny).
- **Auto EV** — dobór najtańszego ciągłego okna ładowania z uwzględnieniem strat ładowarki pokładowej (OBC), porównania z taryfą G11 oraz ostrzeżenia dla mocy 11 kW.
- **Moje Rachunki (Local-First)** — prywatny dziennik faktur przechowywany wyłącznie lokalnie (`localStorage`), z porównaniem do taryfy G11/G12w/dynamicznej, prognozą roczną, trendem zużycia, cofaniem zmian oraz eksportem/importem kopii zapasowej JSON.
- **Operatorzy i Mapa** — interaktywna mapa OSD (Tauron, PGE, Enea, Energa, E.ON) i dopasowanie po kodzie pocztowym.

Dodatkowe strony informacyjne i prawne: `/metodologia`, `/polityka-prywatnosci`, `/regulamin` oraz dynamiczny obrazek udostępniania `/opengraph-image`.

## Stos technologiczny

- **Framework**: Next.js 15 (App Router, SSR/ISR co 15 min + endpoint `/api/pse`)
- **UI & Design**: React 19, TypeScript (strict), system tokenów Swiss Modernism (`src/styles/`), ikony `lucide-react` + własne geometryczne SVG (`stroke-width: 1.75`)
- **Dane rynkowe**: PSE API v2 (`https://api.raporty.pse.pl/api/rce-pln`) oraz 12-miesięczny profil historyczny w `src/data/pse-12m-profile.json`
- **Jakość i CI**: wbudowany runner `node:test`, kontroler spójności wizualnej `scripts/design-check.mjs`, workflow GitHub Actions (`.github/workflows/ci.yml` i comiesięczny `sync-pse-12m.yml`)

## Jak uruchomić lokalnie

```bash
npm install
npm run dev
```

Aplikacja uruchomi się pod adresem `http://127.0.0.1:3001`.

Pozostałe polecenia:

```bash
npm run design:check  # weryfikacja zasad Swiss Modernism i Zero AI Slop
npm test              # testy jednostkowe, inżynierskie i regresyjne (node:test)
npx tsc --noEmit      # sprawdzenie typów TypeScript
npm run build         # build produkcyjny Next.js
npm start             # uruchomienie zbudowanej aplikacji na porcie 3001
npm run sync-pse-12m  # odświeżenie 12-miesięcznego profilu historycznego PSE
```

## Prywatność i nota metodologiczna

- Aplikacja nie zbiera danych osobowych, adresów ani numerów telefonów i nie wysyła wpisanych rachunków na żaden serwer. Wszystkie wpisy w zakładce **Moje Rachunki** pozostają wyłącznie lokalnie w `localStorage` przeglądarki.
- Szczegółowy opis źródeł danych i założeń obliczeń znajduje się na stronie `/metodologia`, a zasady prywatności na `/polityka-prywatnosci`.
