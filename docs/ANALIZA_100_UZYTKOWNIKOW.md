# Analiza rynkowa: Symulacja 100 zwykłych użytkowników TaniPrąd.pl & Plan Ulepszeń

Analiza oparta na obecnej, działającej wersji aplikacji (`src/components/EnergyDashboard.tsx`) z perspektywy 100 typowych użytkowników z Polski trafiających na stronę z Google lub z polecenia.

---

## 1. Podział 100 użytkowników na realne grupy (kohorty)

| Grupa (kohorta) | Udział | Główny cel wejścia na stronę | Poziom wiedzy technicznej |
| :--- | :---: | :--- | :--- |
| **1. Zwykły domownik (G11 / G12)** | 35 osób | „Kiedy włączyć pralkę/zmywarkę, żeby płacić mniej za prąd?” | Niski |
| **2. Prosument PV (Net-billing)** | 25 osób | „Po ile dziś sprzedaję prąd z paneli? Czy są ceny ujemne?” | Średni / Wysoki |
| **3. Planujący magazyn energii / zmianę taryfy** | 15 osób | „Czy taryfa dynamiczna i bateria 10 kWh mi się w ogóle zwrócą?” | Średni |
| **4. Kierowca auta elektrycznego (EV / PHEV)** | 15 osób | „O której podłączyć auto do gniazdka/wallboxa i ile to wyjdzie?” | Średni / Wysoki |
| **5. Senior 65+ / Użytkownik mobilny** | 10 osób | „Szybko zerknąć na telefonie, czy dziś jest tanio czy drogo.” | Niski |

---

## 2. Co użytkownicy z tego wyciągają dzisiaj (Mocne strony)
1. **Natychmiastowy brak irytacji (92/100 pozytywnych reakcji)**: brak formularza na numer telefonu, brak pop-upów, brak rejestracji. To daje ogromną przewagę zaufania nad stronami firm OZE.
2. **Czytelność pierwszego ekranu (84/100)**: od razu widać stawkę bieżącą, zielone/czerwone godziny oraz gotowe okno dla pralki/zmywarki bez przewijania.
3. **Mapa Polski i kod pocztowy (88/100)**: rozwiązuje realny problem (*„nie pamiętam, czy mam PGE czy Energę”*).
4. **Wizualne paski w kalkulatorze (81/100)**: od razu widać proporcję między G11 a taryfą z magazynem bez czytania skomplikowanych tabel.

---

## 3. Krytyczne braki i tarcia — na co zwrócą uwagę i gdzie się pogubią

### Problem #1 (KRYTYCZNY — dotyka 35/100 osób): „Czy to w ogóle dotyczy mojego rachunku?!”
- **Obserwacja**: Zwykły użytkownik w stałej taryfie **G11** wchodzi, widzi *„Pralka: najlepiej 03:00–05:00”*, nastawia pralkę w nocy... a na fakturze nic się nie zmienia, bo w G11 cena jest stała całą dobę!
- **Ryzyko**: Użytkownik poczuje się wprowadzony w błąd i więcej nie wróci.
- **Rozwiązanie**: Wyraźna, przyjazna ramka informacyjna **„Ważne: dla kogo są te godziny?”** (3 proste kropki: Taryfa dynamiczna = tak; Taryfa G12/G12w = masz stałe tańsze godziny nocne i 13:00–15:00; Taryfa G11 = cena stała 24h) + przycisk **„Sprawdź, czy opłaca Ci się zmienić taryfę”**.

### Problem #2 (KRYTYCZNY — dotyka 60/100 osób): Sprzeczność ceny „na górze” vs „w planerze”
- **Obserwacja**: W głównej karcie Hero pokazujemy **samą cenę RCE** (np. `1,02 zł/kWh`), natomiast w Planerze urządzeń tuż obok automatycznie doliczamy dystrybucję (`+0,43 zł`) i marżę (`+0,06 zł`). Użytkownik widzi na górze `0,82 zł/kWh`, a za pralkę (1,5 kWh) widzi `1,97 zł` i myśli: *„Ten kalkulator źle liczy!”*.
- **Rozwiązanie**: Jeden globalny przełącznik u góry strony:
  - **„Pełna cena na rachunku (z przesyłem)”** *(domyślny dla zwykłych ludzi!)*
  - **„Sama energia rynkowa (RCE)”** *(dla prosumentów PV i zaawansowanych)*

### Problem #3 (WYSOKI — dotyka 25/100 osób): Brak trybu dla Fotowoltaiki (Net-billing) i alertu cen ujemnych
- **Obserwacja**: W Polsce jest ponad milion właścicieli PV. Część z nich wchodzi na stronę codziennie, żeby wiedzieć **po ile dziś sprzedają prąd (RCE netto)** i czy w południe wystąpią **ceny ujemne / bliskie zera** (kiedy lepiej nagrzać wodę w bojlerze niż oddać prąd za darmo).
- **Rozwiązanie**:
  - Dedykowana karta / zakładka **„Dla Fotowoltaiki (Net-billing)”**: średnia cena sprzedaży w godzinach słonecznych (`10:00–16:00`) + automatyczny **Alert Cen Ujemnych / Bliskich Zera**, gdy cena spada poniżej `0,05 zł/kWh`.
  - Dodanie suwaka **„Moc fotowoltaiki (kWp)”** w kalkulatorze oszczędności (obok magazynu energii), żeby zwrot baterii był policzony realistycznie (z autokonsumpcją PV, a nie tylko samym arbitrażem!).

### Problem #4 (ŚREDNI — dotyka 15/100 osób): Zbyt prosty kalkulator ładowania auta EV
- **Obserwacja**: Właściciel auta elektrycznego nie ładuje „zawsze +25 kWh w 4h”. Jedna osoba ma gniazdko 2,3 kW (ładuje 10h), inna Wallbox 11 kW (ładuje 2,5h).
- **Rozwiązanie**: Prosty mini-kalkulator w sekcji EV: wybierz moc ładowarki (`2,3 kW / 3,7 kW / 7,4 kW / 11 kW`) + ile kWh chcesz doładować → strona wskaże dokładne okno start–stop na dziś/jutro i dokładny koszt w zł.

### Problem #5 (ŚREDNI — dotyka 20/100 osób): „Skąd te liczby?” (Zaufanie i przejrzystość metodologii)
- **Obserwacja**: Świadomi użytkownicy pytają: *„Dlaczego G11 liczycie po 0,62 zł? Czy uwzględniacie sprawność magazynu 90%, opłatę mocową i ulgę termomodernizacyjną?”*
- **Rozwiązanie**: Rozwijany akordeon pod kalkulatorem: **„Jak to policzyliśmy? (Pełne założenia i wzory)”** — buduje ogromne zaufanie klasy bankowej i poprawia wiarygodność strony w oczach Google (E-E-A-T).

### Problem #6 (ŚREDNI — użytkownicy mobilni i powracający): Kontekst „Dziś vs Tydzień” i skrót na telefon
- **Obserwacja**: Sama liczba `1,02 zł/kWh` nie mówi laikowi, czy dzisiejszy dzień jest nietypowo drogi, czy normalny. Dodatkowo na małym ekranie wykres 24h trzeba przesuwać palcem w bok.
- **Rozwiązanie**:
  - Porównanie w nagłówku: *„Dziś prąd jest o X% tańszy/droższy niż średnia z ostatnich 7 dni”*.
  - Responsywny widok mobilny wykresu (skrócone etykiety co 2h na telefonie, żeby cały dzień mieścił się na ekranie bez przewijania!).
  - Prosty przycisk/podpowiedź **„Dodaj do ekranu głównego telefonu”** (manifest PWA) — buduje nawyk codziennego sprawdzania po 14:30.

---

## 4. Szczegółowy Plan Ulepszeń (3 Fazy priorytetowe)

### Faza 1 — Poprawki Krytyczne Zaufania i Jasności (Największy wpływ na zwykłego człowieka)
1. **Przełącznik globalny**: `Pełny koszt z przesyłem (na rachunku)` vs `Sama energia (RCE PSE)` — likwiduje sprzeczność między ceną u góry a kosztami pralki/zmywarki.
2. **Czytelny kontekst taryfowy**: krótki, nienachalny pasek wyjaśniający różnicę między G11, G12 i taryfą dynamiczną (żeby użytkownik G11 od razu wiedział, jak interpretować godziny).
3. **Porównanie z 7-dniową średnią**: badge *„Dziś o X% drożej/taniej niż średnia z tygodnia”*.
4. **Rozwijana sekcja „Jak to policzyliśmy?”** pod kalkulatorem (pełna transparentność wzorów, sprawności magazynu 90%, stawek operatorów i źródła PSE).

### Faza 2 — Moduły dla Powracających Użytkowników (PV Net-billing + EV + Mobile)
5. **Karta dla Fotowoltaiki (Net-billing)**: średnia cena sprzedaży prądu w godzinach 10:00–16:00 + automatyczny baner alarmowy przy cenach ujemnych / bliskich zera + suwak **„Moc instalacji PV (kWp)”** w kalkulatorze.
6. **Inteligentny planer ładowania EV**: wybór mocy ładowarki (`2,3 / 3,7 / 7,4 / 11 kW`) + żądanej energii (kWh) → dokładne najtańsze ciągłe okno godzinowe z dzisiejszych/jutrzejszych stawek PSE.
7. **Wykres 24h w 100% bez przewijania na telefonie** + **PWA Manifest** (ikona aplikacji na ekranie głównym iOS/Android).

### Faza 3 — Skala SEO i Pasywna Monetyzacja (Po wdrożeniu na Vercel)
8. **10–15 nowych podstron „długiego ogona”**: konkretne modele aut EV (Tesla Model 3, Dacia Spring, MG4, Skoda Enyaq), konkretne pojemności magazynów (5 kWh, 10 kWh, 15 kWh) i podstrona `/ceny-ujemne-pradu-dzisiaj`.
9. **Dyskretne, bankowe miejsca pod afiliację i AdSense** (z poszanowaniem reguły Zero AI Slop — zero migających banerów, tylko czyste, dopasowane rekomendacje pod wynikiem kalkulatora).
