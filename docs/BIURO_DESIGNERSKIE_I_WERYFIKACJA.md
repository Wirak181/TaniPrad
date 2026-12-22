# Biuro Designerskie TaniPrąd.pl — Badania UX, Architektura 5 Widoków i Weryfikacja Jakości

Dokument podsumowuje wyniki badań nad przewijaniem stron (jeden duży „wall” vs aplikacja wielowidokowa), strukturę 7-osobowego biura designerskiego, plan realizacji oraz twarde kryteria odbioru (*Quality Gates*) dla każdej roli.

---

## 1. Dane statystyczne: jeden długi „wall” vs 5 czystych widoków

Według badań eyetrackingowych **Nielsen Norman Group (NNg)** (ponad 130 000 fiksacji wzroku) oraz benchmarków użyteczności UX (m.in. Baymard Institute):
- **57% czasu** użytkownik spędza **powyżej linii zgięcia (above the fold)**, a **74% w obrębie pierwszych dwóch ekranów**.
- **42% uwagi** przypada na górne **20% strony**, a **65% na górne 40%** — niezależnie od długości strony.
- Na przeładowanych, wielotematycznych stronach typu „jeden wielki wall” ok. **70% użytkowników odpada** przed dotarciem do dolnej części strony (przeciążenie poznawcze — *cognitive overload*).

**Decyzja architektoniczna dla TaniPrąd.pl**:
Zamiast jednego długiego ekranu łączącego 7 różnych zadań, wdrażamy **App Shell w stylu bankowości elektronicznej (ING / mBank)** z **5 skupionymi widokami** (każdy mieści się w 1,5–2 ekranach wysokości) + dolnym paskiem zakładek na telefonach (`<= 768px`), przy jednoczesnym zachowaniu indeksowalnych tras SSR dla Google.

---

## 2. Struktura Biura Designerskiego (7 ról)

| Rola | Zakres odpowiedzialności | Główny produkt (Deliverable) |
| :--- | :--- | :--- |
| **1. Product Strategist & UX Researcher** | Psychologia użytkownika (Kowalski G11, PV, EV, senior 65+), redukcja tarcia, priorytet informacji. | Persony, ścieżki użytkownika, hipotezy konwersji. |
| **2. Information Architect (IA)** | Rozbicie „walla” na 5 niezależnych widoków i prosta nawigacja. | Sitemap / App Shell, reguła „1 zadanie = 1 ekran”. |
| **3. Senior UI / Visual Designer** | System wizualny klasy bankowej (Zero AI Slop): typografia, kontrast WCAG, wykresy SVG, mobile 360px i desktop 1440px. | Design System, tokeny CSS, komponenty. |
| **4. UX Copywriter** | Przełożenie żargonu energetycznego (`RCE`, `BESS`, `OSD`) na prosty język korzyści i skali rocznej. | Nagłówki, komunikaty, podpowiedzi, FAQ. |
| **5. Frontend & Performance Engineer** | Next.js 15 App Router (TypeScript strict, SSR/ISR), lekkie komponenty i wykresy SVG. | Kod produkcyjny, `First Load JS < 125 kB`. |
| **6. SEO & Growth Specialist** | Struktura URL, metadane, `JSON-LD`, `sitemap.xml`, `robots.txt` i przygotowanie pod organiczny ruch z Google. | Konfiguracja SSR SEO i tras operatorów. |
| **7. QA, Accessibility & Security Auditor** | Niezależna kontrola jakości: testy automatyczne, WCAG, nagłówki bezpieczeństwa, odporność API. | Raport odbioru (*Sign-off*). |

---

## 3. Architektura 5 widoków (App Shell)

1. **Dzisiaj i Jutro (`today`)** — pasek operatora, Szybki Test Rachunku (5 sek.), Czerwony Radar Szczytu, pasek kontekstu taryfowego oraz interaktywny wykres 24h.
2. **Planer domu (`planner`)** — Ludzki Planer Dnia (domyślnie `07:00–22:00`, opcjonalnie opóźniony start w nocy `22:00–07:00`, oszczędności w skali roku) + kontekst taryfowy + FAQ.
3. **PV i Magazyn (`bess_pv`)** — karta Fotowoltaiki (net-billing `10:00–16:00`, alert cen ujemnych) + pełny Kalkulator oszczędności (profile, PV kWp, BESS kWh, porównanie słupkowe, metodologia, druk PDF).
4. **Auto EV (`ev`)** — Planer ładowarki EV (`2,3 / 3,7 / 7,4 / 11 kW`, ilość kWh, najtańsze ciągłe okno, koszt 100 km vs benzyna) + referencyjny wykres 24h (Dziś / Jutro).
5. **Operatorzy i Mapa (`map`)** — stonowana mapa Polski OSD, wyszukiwarka po kodzie pocztowym, linki do dedykowanych podstron operatorów SEO + FAQ.

---

## 4. Procedura weryfikacji pracy biura (Quality Gates)

| Rola | Metoda weryfikacji | Kryterium zaliczenia (Pass/Fail) |
| :--- | :--- | :--- |
| **Architekt Informacji** | Test głębokości przewijania i „Test 3 kliknięć”. | Każdy widok ≤ 2 ekrany wysokości; dowolne narzędzie w 1 kliknięciu. |
| **Senior UI Designer** | Audyt Zero AI Slop + kontrast WCAG + mobile 360px / desktop 1440px. | Zero emotikon/neonów, kontrast ≥ `4.5:1`, przyciski ≥ `44×44 px` (tabbar mobile), brak poziomego scrolla. |
| **UX Copywriter** | Test 5 sekund. | Użytkownik po 5 sek. wie, kiedy jest najdrożej i czy opłaca mu się zmieniać taryfę. |
| **Frontend Engineer** | `npm test` + `npm run build` (strict TypeScript). | 0 błędów TS, 100% testów PASS, `First Load JS < 125 kB`. |
| **SEO Specialist** | Audyt tras SSR (`curl`), `sitemap.xml`, `robots.txt`, `JSON-LD`. | `HTTP 200`, unikalny `<title>` i `<h1>`, obecne ceny PSE w HTML SSR. |
| **Security Auditor** | Weryfikacja nagłówków w `next.config.ts`. | `CSP`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`. |
