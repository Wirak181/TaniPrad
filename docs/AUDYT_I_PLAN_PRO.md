# Audyt Architektury, UX, Designu, Bezpieczeństwa i Plan Rozwoju — TaniPrąd.pl

Dokument przygotowany w standardzie produktu cyfrowego klasy bankowej / energetycznej (benchmark: ING, mBank, Tibber, Tauron). Zawiera szczerą analizę obecnych słabych punktów prototypu, konkretne cele (KPI), rozdzielone modele pracy (**Design**, **Psychologia Użytkownika / UX**, **Ułatwienia i Dostępność**, **SEO i Monetyzacja**) oraz wdrożone **procedury testowania, weryfikacji i bezpieczeństwa**.

---

## 1. Audyt obecnej struktury — co jest słabe i jak podszedłaby do tego profesjonalna firma

### Zidentyfikowane słabe punkty (Critical & High)
1. **Brak warstwy produkcyjnej dla SEO (SSR danych cenowych)**:
   - *Stan obecny*: Ceny PSE ładowane są po stronie przeglądarki (`fetch('/api/prices')`). W pierwszym HTML-u Google widzi `— zł / kWh`.
   - *Podejście profesjonalne*: Renderowanie cen po stronie serwera (SSR / ISR co 15 min) + dane strukturalne **JSON-LD (`FAQPage`, `WebApplication`)** + dynamiczne metadane z datą (np. *„Cena prądu dziś 22.12.2026”*).
2. **Pojedynczy punkt awarii (PSE API + pamięć RAM)**:
   - *Stan obecny*: Cache tylko w RAM; gdy PSE ma przerwę techniczną po restarcie serwera, użytkownik widzi błąd `502`.
   - *Podejście profesjonalne*: Timeout na zapytania zewnętrzne, mechanizm **stale-while-revalidate** (zwrócenie ostatniej poprawnej ceny zamiast błędu) oraz zapis historii 365 dni w darmowej bazie (SQLite / Supabase / Cloudflare KV), dzięki czemu kalkulator liczy oszczędności na **całym roku prawdziwych danych**, a nie tylko na jednym dniu!
3. **Uproszczona mapa Polski i przybliżone kody pocztowe**:
   - *Stan obecny*: Schematyczna mapa 5 stref i przybliżone przedziały 2-cyfrowe kodów pocztowych (w Polsce granice OSD bywają nieregularne, np. na styku Mazowsza i Łódzkiego).
   - *Podejście profesjonalne*: Prawdziwy obrys 16 województw (GeoJSON/SVG) + tabela mapowania 5-cyfrowych kodów pocztowych (lub wybór gminy) + jasny komunikat: *„Najczęstszy operator w Twoim regionie — sprawdź na górze faktury”*.
4. **Monolityczny plik `index.html` (~450 linii CSS+HTML+JS)**:
   - *Stan obecny*: Świetny do szybkiego prototypu, trudniejszy w utrzymaniu przy 30+ podstronach i testach regresji.
   - *Podejście profesjonalne*: Podział na komponenty (Next.js App Router + TypeScript), osobny moduł matematyczny `lib/energyMath.ts` pokryty w 100% testami jednostkowymi.
5. **Brak formalnych nagłówków bezpieczeństwa, rate-limitingu i testów automatycznych**:
   - *Stan obecny*: Brak `Content-Security-Policy`, brak ochrony przed zalaniem `/api/prices`, brak testów regresji przed wdrożeniem.
   - *Status*: **Wdrożone już teraz** w `server.mjs` oraz `tests/verify.mjs` (`npm test`).

---

## 2. Wyznaczone cele produktu (OKR / KPI)

### Cele techniczne (Quality Gates — wymagane przed każdym wdrożeniem)
- **Lighthouse Performance**: `>= 95/100` (Mobile & Desktop)
- **Lighthouse Accessibility (WCAG 2.1 AA)**: `>= 95/100`
- **Lighthouse SEO**: `100/100`
- **Dostępność API (Uptime)**: `>= 99.9%` (dzięki fallbackowi z cache)
- **Czas odpowiedzi strony (TTFB)**: `< 200 ms`
- **Testy automatyczne (`npm test`)**: `100% PASS` przed każdym commitem/deployem

### Cele biznesowe i ruchowe (horyzont 12 miesięcy)
- **Miesiąc 1–2 (Start & Indeksacja)**: Własna domena + Vercel + Google Search Console + 25 podstron SEO (operatorzy + najpopularniejsze auta EV + magazyny 5/10/15 kWh). Cel: `100%` stron zaindeksowanych.
- **Miesiąc 3–4 (Pierwszy ruch organiczny)**: `2 000 – 5 000` unikalnych użytkowników/mies., wpięcie Google AdSense + pierwszych linków afiliacyjnych.
- **Miesiąc 6 (Walidacja powracalności)**: `15 000 – 30 000` odsłon/mies., min. `20%` użytkowników powracających codziennie po 14:30.
- **Miesiąc 12 (Skala pasywna)**: `80 000 – 120 000` odsłon/mies. + rozszerzenie o moduł B2B (kalkulator energii biernej z faktury) → stabilny pasywny przychód z reklam i afiliacji.

---

## 3. Osobny Model Designu (Design System — styl Bank / Tauron)

Profesjonalna firma nie „maluje ekranów na wyczucie”, tylko stosuje spójny system projektowy:

### Hierarchia wizualna (zasada 60–30–10)
- **60% Baza (Spokój i zaufanie)**: czysta biel `#FFFFFF` na kartach + delikatne tło `#F4F7FB`.
- **30% Struktura (Autorytet bankowy)**: głęboki granat `#0B2545` dla nagłówków, cen i nawigacji.
- **10% Akcenty funkcjonalne (wyłącznie znaczenie!)**:
  - Kobalt `#0057B8` — przyciski akcji i elementy interaktywne.
  - Zieleń `#15803D` — wyłącznie status „TANIO / OSZCZĘDNOŚĆ”.
  - Bursztyn `#B45309` — status „ŚREDNIO / UWAGA”.
  - Czerwień `#B91C1C` — wyłącznie status „DROGO / SZCZYT”.

### Zasady typografii i komponentów
- **Liczby tabelaryczne (`font-variant-numeric: tabular-nums`)**: ceny i godziny nie „skaczą” w bok podczas przesuwania suwaków.
- **Minimalny rozmiar tekstu**: `16px` dla treści głównej (w trybie `A+`: `18.5px`), kontrast tekstu min. `7:1` (WCAG AAA) dla seniorów.
- **Strefy klikalne (Touch Targets)**: każdy przycisk i suwak ma wysokość min. `44×44 px` (standard Apple/Google dla wygodnej obsługi kciukiem na telefonie).
- **Zero agresywnych pop-upów**: brak wyskakujących okienek „zostaw numer telefonu” — to główny wyróżnik zaufania wobec konkurencji.

---

## 4. Model Analizy Podejścia Ludzkiego (Psychologia i Ścieżki Użytkownika)

Strona obsługuje **3 zupełnie różne grupy ludzi** — każda musi dostać odpowiedź w mniej niż 5 sekund:

| Persona | Kim jest i czego szuka? | Co musi zobaczyć w pierwszych 5 sekundach? |
| :--- | :--- | :--- |
| **1. Osoba 55+ / Domownik** | Chce po prostu wiedzieć, kiedy puścić pralkę lub zmywarkę, żeby nie przepłacić. Boi się skomplikowanych wykresów. | Duży zielony/czerwony status **„TERAZ JEST TANIO/DROGO”**, prosty kafelek **„Pralka: najlepiej 03:00–05:00”** oraz przycisk **Czcionka A+**. |
| **2. Właściciel PV / Magazynu / EV** | Zna pojęcia kWh i RCE, wchodzi codziennie o 14:35 sprawdzić ceny na jutro i zaplanować ładowanie baterii. | Zakładka **„Jutro”**, dokładny wykres 24h, okno 3h/4h oraz różnica (spread) do arbitrażu. |
| **3. Osoba planująca zakup magazynu / zmianę taryfy** | Trafia z Google z hasłem *„czy opłaca się taryfa dynamiczna Tauron”*. Nie ufa handlowcom. | Gotowe profile 1-klik (`Dom z rodziną`, `Dom + EV`), przejrzysty wynik w zł/rok i **Wydruk PDF** do pokazania żonie/mężowi. |

### Zasady redukcji tarcia (Cognitive Load)
- **Zasada 1 pytania na ekran**: najpierw odpowiedź (*ile kosztuje teraz?*), potem działanie (*kiedy włączyć urządzenia?*), dopiero na dole szczegóły (*wykres i kalkulator*).
- **Język korzyści zamiast żargonu**: zamiast „Spread arbitrażowy RCE brutto” → „Różnica między najtańszą a najdroższą godziną”.
- **Natychmiastowa informacja zwrotna**: przesunięcie suwaka lub wpisanie 2 cyfr kodu pocztowego natychmiast zmienia liczby (bez szukania przycisku „Przelicz”).

---

## 5. Model Ułatwień i Weryfikacji pod Użytkownika (Usability Testing)

Jak sprawdzić, czy strona naprawdę jest prosta dla każdego (bez budżetu na agencję UX):
1. **Test 5 sekund (test mamy/taty)**: pokazujesz stronę osobie nietechnicznej na 5 sekund i pytasz: *„O której godzinie najlepiej dziś włączyć pralkę?”*. Jeśli nie potrafi odpowiedzieć od razu → upraszczamy górę strony.
2. **Test na starym telefonie (ekran 360px szerokości)**: zero poziomego przewijania całej strony, czytelne suwaki, łatwe kliknięcie mapy.
3. **Test klawiatury i czytnika ekranu**: przejście całej strony samym klawiszem `Tab`, sprawdzenie atrybutów `aria-label` i kontrastu kolorów (w tym dla daltonistów — statusy mają nie tylko kolor, ale też wyraźny tekst `TANIO / ŚREDNIO / DROGO`).
4. **Darmowa analityka bez ciasteczek (np. Plausible / Umami / Cloudflare Web Analytics)**: sprawdzamy, w co ludzie klikają najczęściej (np. który operator, który przycisk profilu) i usuwamy elementy, których nikt nie używa.

---

## 6. Wdrożone Procedury Testowania, Weryfikacji i Bezpieczeństwa

### A. Bezpieczeństwo (Security Hardening — wdrożone w `server.mjs`)
- **Strict Security Headers** na każdej odpowiedzi:
  - `Content-Security-Policy` (blokuje wstrzykiwanie obcych skryptów XSS i nieautoryzowane połączenia)
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` (ochrona przed clickjackingiem)
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy` (wyłączone kamera, mikrofon, geolokalizacja)
- **Ochrona przed nadużyciem (Rate Limiting)**: limit 60 zapytań/min na jedno IP dla `/api/prices` → `429 Too Many Requests`.
- **Restrykcja metod HTTP**: wyłącznie `GET` i `HEAD` (wszystko inne zwraca `405 Method Not Allowed`).
- **Odporność na awarie PSE (Resilience)**: timeout `8s` na zapytania do PSE + automatyczny fallback na ostatnie zapisane dane w cache (zero błędów `502` przy chwilowym przestoju PSE).
- **Zero PII (RODO by Design)**: aplikacja nie zbiera adresów e-mail, numerów telefonów ani kont użytkowników — minimalizuje to ryzyko wycieku danych praktycznie do zera.

### B. Procedura Testowania i Weryfikacji (`npm test`)
Przed każdą zmianą lub publikacją uruchamiamy automatyczny pakiet testów (`tests/verify.mjs`):
1. **Testy jednostkowe matematyki energetycznej**:
   - poprawność agregacji 96 kwadransów PSE do 24 godzin,
   - poprawność przeliczenia `PLN/MWh → PLN/kWh` (netto i +23% VAT),
   - poprawność wyszukiwania najtańszego okna 2h/3h/4h i najdroższego okna 3h,
   - poprawność wykrywania operatora OSD na podstawie kodu pocztowego.
2. **Testy integracyjne HTTP i SEO**:
   - wszystkie 8 tras SEO zwracają `HTTP 200` z unikalnym `<title>` i `<h1>`,
   - `/sitemap.xml`, `/robots.txt`, `/logo.svg` działają poprawnie,
   - nieznana ścieżka zwraca `404`, metoda `POST` zwraca `405`.
3. **Automatyczny audyt nagłówków bezpieczeństwa**:
   - weryfikacja obecności `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`.

---

## 7. Roadmapa wdrożenia produkcyjnego (4 sprinty)

- **Sprint 1 (Zrobione teraz)**: Design bankowy, mapa Polski + kody pocztowe, planer urządzeń, gotowe profile, security hardening, automatyczne testy (`npm test`).
- **Sprint 2 (Historia 365 dni + Next.js)**: Migracja na Next.js (SSR + JSON-LD pod Google) + darmowa baza historycznych stawek PSE z ostatnich 12 miesięcy (dokładny kalkulator roczny, nie tylko z 1 dnia).
- **Sprint 3 (Publikacja i Google)**: Kupno domeny (~\$12/rok), darmowy deploy na Vercel, zgłoszenie `sitemap.xml` w Google Search Console, dodanie 15–20 podstron pod konkretne modele aut EV i pojemności magazynów.
- **Sprint 4 (Monetyzacja pasywna)**: Wpięcie Google AdSense + nienachalnych linków afiliacyjnych pod wynikami kalkulatora + obserwacja fraz w Search Console.
