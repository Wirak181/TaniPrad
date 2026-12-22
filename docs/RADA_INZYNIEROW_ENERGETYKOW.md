# Rada Inżynierów Energetyków TaniPrąd.pl — Konsultacja Techniczna i Audyt Modeli

Dokument zbiera wyniki konsultacji 6 specjalizacji inżynierii energetycznej, wnioski z polskich projektów open-source na GitHubie, przyjęte wzory akademickie oraz automatyczne kryteria weryfikacji (*Engineering Audit Gates*).

---

## 1. Skład Rady Inżynierów (6 ról)

| Rola | Obszar nadzoru (czego laik nie zauważy) | Podstawa akademicka / normowa |
| :--- | :--- | :--- |
| **1. Inżynier Rynku Energii i Taryf (URE / OSD)** | Różnica między RCE 15-min (PSE) a RDN (TGE); taryfa **G12w** (noce, 13–15, weekendy i polskie święta ustawowe); opłata mocowa (ryczałt domowy vs firmowa `0,2194 zł/kWh netto` pn.–pt. 7:00–22:00). | Kirschen & Strbac — *Fundamentals of Power System Economics*; taryfy zatwierdzane przez Prezesa URE. |
| **2. Inżynier Elektrochemik / Ekspert BESS (LFP)** | **LCOS** (*Levelized Cost of Storage*), degradacja ogniw LFP (`4500` cykli, `80%` DoD), realna sprawność AC–DC–AC (**RTE = 86%**). Chroni przed nieopłacalnym ładowaniem baterii z sieci przy zbyt małym spreadzie. | Lazard *Levelized Cost of Storage*; Wood & Wollenberg — *Power Generation, Operation, and Control*. |
| **3. Inżynier Fotowoltaiki i OZE** | Efekt kanibalizacji PV (**Capture Price**) w godzinach 10:00–16:00 oraz ustawowa zasada obcinania ujemnych cen RCE do **`0,00 zł`** w rozliczeniu net-billingu. | J. Paska — *Wytwarzanie rozproszone energii elektrycznej*; raporty PSE o profilach OZE. |
| **4. Inżynier Systemów Elektroenergetycznych (KSE)** | Rozdzielczość **15-minutowa (96 kwadransów)**, obsługa zmiany czasu (**DST**: doba 23h = 92 kwadransy, doba 25h = 100 kwadransów) oraz ostrzeżenia przed przeciążeniem zabezpieczenia przedlicznikowego (`25A`) przy ładowaniu 11 kW. | PN-HD 60364; IRiESP (PSE). |
| **5. Inżynier Elektromobilności i Pomp Ciepła** | Realne straty ładowarki pokładowej **OBC**: gniazdko `2,3 kW` → `+16%`, `3,7 kW` → `+12%`, Wallbox `7,4 kW` → `+9%`, Wallbox `11 kW` → `+7%`. | Testy ADAC strat ładowania AC; fizyka COP pomp ciepła. |
| **6. Inżynier Matematyk / Audytor Modeli** | Niezmienniki fizyczne i testy automatyczne (`tests/engineering.test.mjs`): bilans energii, VAT 23%, obsługa cen ujemnych i brak błędów na zmianie czasu. | Metody optymalizacji dyskretnej dla pracy BESS. |

---

## 2. Wykorzystane wzorce open-source z GitHuba

- **`AllonGit/energy_hub_poland`** — równoległe porównanie G11 / G12w (z kalendarzem polskich świąt) / taryfy dynamicznej.
- **`jchrzaniuk/PolishEnergyPrices`** — składniki dystrybucyjne 5 głównych OSD (Tauron, PGE, Enea, Energa, E.ON).
- **`jacek2511/ha_rce` / `Lewa-Reka/ha-rce-pse`** — pełna obsługa 96 kwadransów z `api.raporty.pse.pl/api/rce-pln`.
- **`kwwaleszczynski-del/pl-bess-revenue-stack` / `pl-capture-price`** — polskie modele ekonomiki arbitrażu BESS i Capture Price PV.

---

## 3. Wdrożone wzory inżynierskie (`src/lib/energy.ts`)

1. **Próg opłacalności cyklu BESS (LCOS + RTE 86% + degradacja LFP)**:
   - `degradationPerKwh = bessCostPln / (bessKwh * 0.80 * 4500)` (domyślnie `0,40 zł/kWh` przy braku podanej pojemności)
   - `effectiveSpread = peakBrutto - cheapBrutto / 0.86`
   - `netProfitPerKwh = effectiveSpread - degradationPerKwh`
   - `breakEvenSpreadPln = (cheapBrutto / 0.86 - cheapBrutto) + degradationPerKwh`
   - Ładowanie z sieci jest rekomendowane wyłącznie wtedy, gdy `netProfitPerKwh > 0.02 zł/kWh`.
2. **Straty ładowarki pokładowej EV (OBC)**:
   - Pobór z licznika: `gridKwh = needKwh * lossFactor` (`1.16` dla `<=2,5 kW`, `1.12` dla `<=4,0 kW`, `1.09` dla `<=7,5 kW`, `1.07` dla `>7,5 kW`).
   - Ostrzeżenie o zabezpieczeniu przedlicznikowym przy `chargerKw >= 11`.
3. **Net-billing i ceny ujemne**:
   - `netBillingAvgSellNetto = avg(max(0, netto_kwh))` dla godzin słonecznych `10:00–15:59`.
4. **Taryfa G12w (Polskie święta i weekendy)**:
   - Dni wolne: sobota, niedziela oraz święta ustawowe (`01-01`, `01-06`, `05-01`, `05-03`, `08-15`, `11-01`, `11-11`, `12-25`, `12-26`).
   - Szacunek roczny G12w: udział strefy pozaszczytowej ok. `55%` (dom) lub `68%` (dom z EV).
5. **Obsługa 15-min (96 kwadransów) i DST (23h / 25h)**:
   - Bezpieczne parsowanie paczek 92, 96 i 100 kwadransów z PSE przez `parseQuarterHours`.

---

## 4. Engineering Audit Gates (`tests/engineering.test.mjs`)

1. **Fizyka EV**: `gridKwh(2.3 kW) > gridKwh(11 kW)`, `highPowerWarning` aktywne przy `11 kW` i wyłączone przy `3.7 kW`.
2. **Ekonomia BESS (LCOS)**: mały spread (`0,15 zł/kWh`) → `profitableToChargeFromGrid === false`; duży spread (`0,95 zł/kWh`) → `true`.
3. **Net-billing i ceny ujemne**: `rce_pln = -120 zł/MWh` → `hasNegativeOrZero === true` oraz `netBillingAvgSellNetto >= 0`.
4. **Taryfa G12w i święta**: `2026-05-01`, `2026-11-11`, sobota i niedziela → `true`; zwykła środa `2026-06-10` → `false`.
5. **Zmiana czasu (DST)**: poprawne parsowanie i agregacja 92 kwadransów (23h) i 100 kwadransów (25h) bez błędów.
