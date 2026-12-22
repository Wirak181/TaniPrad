# Zespół ds. Danych Długoterminowych, Predykcji i Ryzyka — TaniPrąd.pl

Dokument opisuje 5-osobowy zespół odpowiedzialny za wyeliminowanie błędu krótkookresowej ekstrapolacji (liczenia roku na podstawie 7 dni grudnia) oraz za wdrożenie uczciwego, 12-miesięcznego modelu sezonowego z 3 scenariuszami i notą prawno-metodologiczną.

---

## 1. Dlaczego 7 dni grudnia przekłamuje cały rok

Porównanie rzeczywistych danych z archiwum PSE (`api.raporty.pse.pl/api/rce-pln`):
- **Zima (`2026-12-22`, godz. 00:00)**: `621,95 zł/MWh` (mało słońca, wysokie obciążenie zimowe).
- **Lato (`2026-06-15`, godz. 00:00)**: `432,70 zł/MWh` (w słoneczne południe stawki spadają w okolice `0 zł`).

Ekstrapolowanie 7 dni jednej pory roku na 12 miesięcy potrafi przekłamać roczną oszczędność o **±40% do ±70%**.

---

## 2. Skład zespołu (5 ról)

| Rola | Zakres odpowiedzialności | Wynik pracy |
| :--- | :--- | :--- |
| **1. Data Engineer (ETL PSE)** | Pobieranie i okresowa aktualizacja reprezentatywnego profilu 12 miesięcy z PSE do lekkiego pliku `src/data/pse-12m-profile.json`. | Skrypt `scripts/sync-pse-12m.mjs` (`npm run sync-pse-12m`). |
| **2. Quantitative Energy Modeler** | Model sezonowości miesięcznej (12 miesięcy): rozkład produkcji PV w Polsce (lipiec `14,5%`, grudzień `1,8%`), profil zużycia domu, sprawność `RTE 86%` oraz net-billing z obcięciem ujemnych cen. | `calculateSeasonalSavings(...)` w `src/lib/energy.ts`. |
| **3. Statistical Forecaster** | Zastąpienie pojedynczej obietnicy przedziałem **3 scenariuszy** (**Ostrożny / Bazowy / Aktywny**). | Uczciwy zakres `conservative <= base <= optimistic`. |
| **4. Risk & Legal / Compliance** | Eliminacja języka gwarancji, czytelna **Nota prawno-metodologiczna** w standardzie bankowym oraz oznaczenie zakresu danych historycznych. | Klauzula pod kalkulatorem i w widoku startowym. |
| **5. Backtest & Validation Auditor** | Automatyczne testy niezmienników sezonowych (`tests/engineering.test.mjs`). | Audit #6 (sumy wag = `1.00`, lipiec > `5×` grudzień) i Audit #7 (12 mies. + porządek scenariuszy). |

---

## 3. Architektura rozwiązania (100% za darmo)

1. **Snapshot 12 miesięcy PSE** (`src/data/pse-12m-profile.json`): 3 reprezentatywne doby z każdego miesiąca 2026 roku (`36` pełnych dób z wszystkich 4 pór roku) zapisane lokalnie (~2–3 KB). Zero dodatkowego obciążenia API PSE przy wejściu użytkownika.
2. **Silnik sezonowy (`calculateSeasonalSavings`)**: liczy każdy miesiąc (`Sty–Gru`) osobno przy użyciu polskich wag PV (`POLISH_PV_MONTHLY_WEIGHTS`) i zużycia (`POLISH_LOAD_MONTHLY_WEIGHTS`).
3. **Prezentacja 3 scenariuszy + wykres 12 miesięcy**:
   - **Ostrożny (bez pilnowania)**: `× 0,65` (dla oszczędności dodatnich)
   - **Bazowy (12 mies. PSE)**: `× 1,00`
   - **Aktywny (automatyka EMS)**: `× 1,25`
4. **Nota prawno-metodologiczna**: jasny komunikat, że wyliczenia są symulacją historyczną na podstawie 12 miesięcy danych PSE i nie stanowią gwarancji przyszłych wyników.
