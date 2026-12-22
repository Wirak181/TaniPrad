# Psychologia Użytkownika i Plan Zmiany Koncepcji — Jak dać „Kowalskiemu” prawdziwy impuls

Ten dokument diagnozuje, dlaczego wcześniejsza wersja strony (mimo czystego wyglądu) **nie dawała użytkownikowi emocjonalnego impulsu do korzystania i wracania**, oraz przedstawia wdrożony plan przebudowy oparty na psychologii behawioralnej.

---

## 1. Diagnoza psychologiczna — trzy główne blokery

### Bloker 1: „Efekt 50 groszy” (mikro-zysk zniechęca zamiast zachęcać)
- Gdy człowiek widzi: *„Pralka o 04:00 — oszczędzisz 0,50 zł”*, jego mózg natychmiast porównuje wysiłek z nagrodą: **„Mam się męczyć dla 50 groszy? Bez sensu!”** i zamyka kartę.
- **Zasada psychologii (awersja do straty — D. Kahneman)**: ludzie reagują **2,5× silniej na informację o STRACIE** niż o drobnym zysku i myślą w **skali rocznej**, nie w groszach.
- **Rozwiązanie**: zamiast drobnych kwot za pojedyncze pranie pokazujemy **skumulowany wynik roczny** oraz **liczbę miesięcy prądu gratis** (np. *„Możesz zatrzymać ok. 960 zł/rok — to 2,7 miesiąca Twoich rachunków za prąd”*).

### Bloker 2: „Nikt normalny nie wstaje o 4:00 rano”
- Algorytm szukający absolutnego minimum z całej doby `00:00–24:00` zimą zawsze wskazuje `03:00–05:00`. Dla zwykłego człowieka brzmi to oderwanie od rzeczywistości.
- **Rozwiązanie**:
  - Domyślnie pokazujemy **najtańsze godziny W CIĄGU DNIA (`07:00–22:00`)** — kiedy człowiek faktycznie jest w domu i nie śpi.
  - Osobno dajemy tryb **„Opóźniony start w nocy (`22:00–07:00`)”** z gotową podpowiedzią: *„Przed snem (22:00) ustaw w pralce/zmywarce opóźnienie +Xh — nic nie musisz nastawiać w nocy”*.

### Bloker 3: Chłodny raport urzędowy zamiast osobistego „obrońcy portfela”
- Pierwszy ekran przypominał tablicę kursów z PSE (`1,51 zł/kWh`), zamiast od razu odpowiadać na dwa pytania Kowalskiego:
  1. **„Czy ja przepłacam na moim rachunku za prąd i ile tracę rocznie?”**
  2. **„W jakich normalnych godzinach dnia włączać sprzęty, a jakich godzin dzisiaj unikać?”**

---

## 2. Cztery impulsy psychologiczne zastosowane na stronie

| Impuls psychologiczny | Wcześniejsze podejście | Nowe podejście |
| :--- | :--- | :--- |
| **1. Osobisty werdykt w 5 sekund (Hook)** | Tabela PSE na górze, kalkulator w połowie strony | **Na samej górze: 1 suwak „Ile płacisz miesięcznie?” + 3 profile → natychmiastowy werdykt w zł/rok i miesiącach gratis** |
| **2. Awersja do straty (Czerwony Radar)** | „Oszczędzisz 0,50 zł na praniu” | **„Jakich godzin dziś unikać: 17:00–20:00 (+XX% drożej niż w tanim oknie dnia)”** |
| **3. Wygoda bez poświęceń** | „Włącz pralkę o 03:00–05:00” | **Domyślnie `07:00–22:00`, a tryb nocny jako „Opóźniony start przed snem (+Xh)”** |
| **4. Uczciwość i zaufanie** | Każdy dostawał sugestię oszczędności | **Dla małych rachunków G11 (≤ 180 zł/mies.) strona uczciwie radzi: „Zostań przy G11”** |

---

## 3. Plan przebudowy (5 kroków)

1. **Haczyk na samej górze (0–5 sek.)** — pasek wyboru operatora + „Sprawdź w 5 sekund, czy przepłacasz za prąd” (suwak 100–1500 zł/mies., 3 profile, uczciwy werdykt, bieżąca cena PSE i porównanie z 7-dniową średnią).
2. **Czerwony Radar Szczytu (5–15 sek.)** — blok ostrzegający przed najdroższym 3-godzinnym oknem dnia (`worst_3h_window`), z dokładną stawką, premią % względem taniego okna dnia i prostym zaleceniem dla suszarki, piekarnika i zmywarki.
3. **Ludzki Planer Dnia (`#urzadzenia`)** — domyślnie godziny dzienne `07:00–22:00` + przełącznik `Opóźniony start w nocy (22:00–07:00)` + roczne oszczędności dla typowej częstotliwości (pralka 4×/tydz., zmywarka 5×/tydz., magazyn 300 cykli/rok, auto EV 1×/tydz.).
4. **Dowód i duże oszczędności (15–60 sek.)** — moduły Fotowoltaika (net-billing i ceny ujemne), Planer ładowarki EV, interaktywny wykres 24h oraz pełny kalkulator z metodologią.
5. **Zero AI Slop** — brak emotikon, spokojna paleta bankowa (biel, granat `#0C1F3F`, kobalt `#0052CC`, znaczeniowe zieleń/bursztyn/czerwień), liczby tabelaryczne (`tabular-nums`).
