# TaniPrąd.pl

Niezależny kalkulator cen energii elektrycznej w Polsce oparty na oficjalnych, publicznych danych Polskich Sieci Elektroenergetycznych (PSE — Rynkowa Cena Energii RCE). Bez rejestracji, bez podawania numeru telefonu i bez płatnych kluczy API.

## Zakres funkcji (6 widoków)

- **Dzisiaj i Jutro** — szybki test rachunku z uczciwym przedziałem oszczędności, Czerwony Radar Szczytu oraz interaktywny wykres cen (`1h` / `15 min`) na dziś i jutro.
- **Planer domu** — najtańsze okna w ciągu dnia (`07:00–22:00`) oraz tryb opóźnionego startu w nocy (`22:00–07:00`).
- **PV i Magazyn** — stawki sprzedaży net-billing (RCE netto z obcięciem cen ujemnych do 0,00 zł zgodnie z ustawą o OZE), próg opłacalności cyklu BESS (sprawność AC–DC–AC 86%, degradacja LFP) oraz 12-miesięczny kalkulator oszczędności z trzema scenariuszami (ostrożny, bazowy, aktywny).
- **Auto EV** — dobór najtańszego ciągłego okna ładowania z uwzględnieniem strat ładowarki pokładowej (OBC) oraz ostrzeżenia dla mocy 11 kW.
- **Moje Rachunki (Local-First)** — prywatny dziennik faktur przechowywany wyłącznie w pamięci przeglądarki (`localStorage`), z porównaniem do taryfy G11 operatora, prognozą roczną, trendem zużycia oraz eksportem i importem kopii zapasowej JSON.
- **Operatorzy i Mapa** — interaktywna mapa OSD (Tauron, PGE, Enea, Energa, E.ON) i dopasowanie po kodzie pocztowym.

## Stos technologiczny

- **Framework**: Next.js 15 (App Router, SSR/ISR co 15 min)
- **UI**: React 19, TypeScript (strict), czysty CSS bez zewnętrznych bibliotek ikon
- **Dane rynkowe**: PSE API v2 (`https://api.raporty.pse.pl/api/rce-pln`) oraz 12-miesięczny profil historyczny z 2026 r. w `src/data/pse-12m-profile.json`
- **Testy**: wbudowany runner `node:test` (`tests/verify.mjs` oraz `tests/engineering.test.mjs`)

## Jak uruchomić lokalnie

```bash
npm install
npm run dev
```

Aplikacja uruchomi się pod adresem `http://127.0.0.1:3001`.

Pozostałe polecenia:

```bash
npm run build         # build produkcyjny i sprawdzenie typów TypeScript
npm start             # uruchomienie zbudowanej aplikacji na porcie 3001
npm test              # testy weryfikacyjne i inżynierskie (13 testów)
npm run sync-pse-12m  # odświeżenie 12-miesięcznego profilu historycznego PSE
```

## Prywatność i nota metodologiczna

- Aplikacja nie zbiera danych osobowych, adresów ani numerów telefonów i nie wysyła wpisanych rachunków na żaden serwer. Wszystkie wpisy w zakładce **Moje Rachunki** pozostają wyłącznie lokalnie w `localStorage` przeglądarki.
- Wyliczenia oszczędności mają charakter symulacji historycznej na bazie danych PSE i nie stanowią gwarancji przyszłych wyników.
