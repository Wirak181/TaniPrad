# Zasady projektu TaniPrąd.pl (OBOWIĄZKOWE)

## 1. Zakaz „AI Slopu” (Zero AI Slop Policy)
Strona **nie może zawierać absolutnie żadnych elementów kojarzących się z generycznym „AI slopem”**:
- **ZERO fioletowo-neonowych gradientów**, świecących ramek, przesadzonych cieni, pseudo-futurystycznych teł ani „kosmicznych” kart.
- **ZERO spamu emotikonami** w nagłówkach, przyciskach i nawigacji — zamiast emotikon używamy oszczędnych, spójnych ikon liniowych SVG (`stroke-width: 1.75`) w stylu bankowości elektronicznej (ING, mBank, PKO, Tauron).
- **ZERO sztucznego marketingowego lania wody** (*„Odkryj rewolucyjną moc AI!”, „Zmień swoje życie już dziś!”*). Piszemy krótko, konkretnie, naturalną polszczyzną zrozumiałą dla osoby w wieku 25 i 70 lat.
- **Spokojna paleta bankowa (60-30-10)**: czysta biel (`#FFFFFF`), chłodna jasna szarość (`#F5F7FA`), głęboki granat (`#0B2545`), kobalt (`#0057B8`), a zieleń/bursztyn/czerwień wyłącznie jako czytelne znaczniki statusu ceny.
- **Liczby tabelaryczne (`tabular-nums`)**, wysoki kontrast (WCAG AA/AAA) i dużo białej przestrzeni (*whitespace*).

## 2. Standardy jakości przed każdym wdrożeniem
- `npm test` musi przejść w 100%.
- `npm run build` (Next.js) musi przejść bez błędów TypeScript i ESLint.
- Każda podstrona SEO musi mieć unikalny `<title>`, `<meta description>`, `<h1>` oraz dane strukturalne JSON-LD.
- Zero zbierania numerów telefonów, zero natrętnych pop-upów, pełne nagłówki bezpieczeństwa w `next.config.ts`.
