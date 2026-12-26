import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticDocLayout } from '@/components/StaticDocLayout';
import {
  buildStaticDocJsonLd,
  buildStaticDocMetadata,
  type StaticDocSeoConfig,
} from '@/lib/seo';

const PAGE_CONFIG: StaticDocSeoConfig = {
  slug: 'metodologia',
  title: 'Metodologia obliczeń i źródła danych — TaniPrąd.pl',
  description:
    'Różnica między PSE RCE a TGE RDN Fixing I, pełna struktura ceny 1 kWh (URE 2026), jawne wzory BESS, net-billingu, G12/G12w i EV oraz zasady analizy faktur i CSV.',
  h1: 'Metodologia obliczeń i źródła danych',
};

export const metadata: Metadata = buildStaticDocMetadata(PAGE_CONFIG);

export default function MetodologiaPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildStaticDocJsonLd(PAGE_CONFIG)),
        }}
      />
      <StaticDocLayout
        breadcrumbLabel="Metodologia"
        title={PAGE_CONFIG.h1}
        lead="Wszystkie wyliczenia w TaniPrąd.pl opierają się na jawnych, weryfikowalnych danych publicznych i prostych równaniach bilansowych. Poniżej przedstawiamy źródła, wzory oraz granice modelu — zarówno dla odbiorcy domowego, jak i recenzji inżynierskiej."
        meta="Aktualizacja taryf i progów: 2026 (URE / PSE API v2 / cenniki 2026-12)"
      >
        <section className="doc-section">
          <h2 className="doc-h2">
            1. Źródło cen rynkowych: PSE RCE a giełda TGE RDN (Fixing I)
          </h2>
          <p className="doc-p">
            Notowania pobieramy automatycznie z oficjalnego, publicznego
            interfejsu Polskich Sieci Elektroenergetycznych (
            <code>api.raporty.pse.pl/api/rce-pln</code>). Raport zawiera
            15-minutowe wartości Rynkowej Ceny Energii (RCE) wyrażone w zł/MWh
            netto.
          </p>
          <ul className="doc-list">
            <li>
              <strong>RCE a TGE RDN Fixing I:</strong> formalnie{' '}
              <strong>RCE</strong> to rynkowa cena energii dla rozliczeń
              net-billingu prosumentów, natomiast oferty dynamiczne sprzedawców
              (Tauron, Pstryk, Enea, Energa, PGE, E.ON) rozliczają się zwykle w
              oparciu o notowania giełdy <strong>TGE RDN Fixing I</strong> (
              <code>TGeBase</code> / <code>TGe15</code>). W większości godzin
              różnice między RCE a TGE RDN wynoszą 0–3 gr/kWh, dlatego w
              otwartym kalkulatorze RCE służy jako bezpłatne, publiczne
              przybliżenie cen dla umów dynamicznych.
            </li>
            <li>
              <strong>Przeliczenie na brutto i marża bazowa:</strong> cenę
              netto dzielimy przez 1 000 i mnożymy przez 1,23 (23% VAT). W
              symulacjach rocznych i ładowaniu EV przyjmujemy jednolitą bazową
              marżę sprzedawcy <strong>0,10 zł/kWh brutto</strong> (spójną z
              zakresem 0,098–0,123 zł/kWh w naszej porównywarce ofert).
            </li>
            <li>
              <strong>Publikacja cen na jutro:</strong> PSE publikuje stawki na
              kolejną dobę zazwyczaj między 13:30 a 14:30 czasu polskiego (
              <code>Europe/Warsaw</code>). Do tego czasu pokazujemy dane z
              bieżącego dnia.
            </li>
            <li>
              <strong>Zmiany czasu (DST) i niepełne godziny:</strong> obsługujemy
              doby 96-kwadransowe, 92 kwadranse wiosną oraz 100 kwadransów
              jesienią (rozróżnienie pierwszej i drugiej godziny 02:00). Jeśli
              dla godziny dostępnych jest mniej niż 4 kwadranse, oznaczamy
              średnią jako orientacyjną.
            </li>
          </ul>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">
            2. Pełna struktura ceny 1 kWh, operatorzy OSD i opłaty stałe URE 2026
          </h2>
          <p className="doc-p">
            Rachunek za energię elektryczną w Polsce składa się z trzech grup
            składników — sama cena giełdowa to tylko część kosztu:
          </p>
          <ul className="doc-list">
            <li>
              <strong>Obrót (sprzedawca energii):</strong> cena energii czynnej
              (RCE / TGE / taryfa G11), <strong>akcyza</strong> (5 zł/MWh, tj.
              0,005 zł/kWh netto), marża sprzedawcy i ewentualna opłata handlowa
              plus 23% VAT.
            </li>
            <li>
              <strong>Dystrybucja zmienna (operator sieci OSD):</strong>{' '}
              składnik zmienny stawki sieciowej (w G12/G12w zależny od strefy),
              opłata jakościowa, opłata OZE oraz opłata kogeneracyjna plus 23%
              VAT. W trybie „Pełna cena (z przesyłem)” przyjmujemy uśrednioną
              wartość brutto dla wybranego OSD.
            </li>
            <li>
              <strong>Opłaty stałe miesięczne (niezależne od godziny):</strong>{' '}
              opłata abonamentowa, składnik stały stawki sieciowej (osobny dla
              przyłącza 1-fazowego i 3-fazowego) oraz progowa opłata mocowa URE
              na 2026 r. (opłata przejściowa została zniesiona od 1 stycznia
              2026 r.).
            </li>
          </ul>

          <div className="doc-table-wrap">
            <table className="doc-table">
              <thead>
                <tr>
                  <th>Operator (OSD)</th>
                  <th>Dystrybucja zmienna (brutto)</th>
                  <th>Podstawa stała 1-f (brutto/mies.)</th>
                  <th>Podstawa stała 3-f (brutto/mies.)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Tauron</td>
                  <td>0,43 zł/kWh</td>
                  <td>13,50 zł</td>
                  <td>20,00 zł</td>
                </tr>
                <tr>
                  <td>PGE</td>
                  <td>0,45 zł/kWh</td>
                  <td>14,50 zł</td>
                  <td>21,00 zł</td>
                </tr>
                <tr>
                  <td>Enea</td>
                  <td>0,41 zł/kWh</td>
                  <td>12,50 zł</td>
                  <td>19,00 zł</td>
                </tr>
                <tr>
                  <td>Energa</td>
                  <td>0,46 zł/kWh</td>
                  <td>14,50 zł</td>
                  <td>21,00 zł</td>
                </tr>
                <tr>
                  <td>E.ON (Warszawa)</td>
                  <td>0,39 zł/kWh</td>
                  <td>15,00 zł</td>
                  <td>22,00 zł</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="doc-p">
            Do podstawy stałej doliczamy progową opłatę mocową URE na 2026 r.
            zależną od rocznego zużycia energii:
          </p>
          <div className="doc-table-wrap">
            <table className="doc-table">
              <thead>
                <tr>
                  <th>Roczny próg zużycia</th>
                  <th>Opłata mocowa brutto / mies.</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>poniżej 500 kWh</td>
                  <td>5,28 zł</td>
                </tr>
                <tr>
                  <td>500 – 1 199 kWh</td>
                  <td>12,68 zł</td>
                </tr>
                <tr>
                  <td>1 200 – 2 799 kWh</td>
                  <td>21,13 zł</td>
                </tr>
                <tr>
                  <td>2 800 kWh i więcej</td>
                  <td>29,58 zł</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">
            3. Wzory modelu elektroenergetycznego (BESS, PV, G12/G12w, EV)
          </h2>

          <p className="doc-p">
            <strong>Arbitraż magazynu energii (BESS) z sieci:</strong> aby oddać
            do domu 1 kWh po stronie AC przy sprawności cyklu{' '}
            <code>RTE = 0,86</code>, bateria pobiera z sieci{' '}
            <code>1 / RTE ≈ 1,163 kWh</code>. Za straty konwersji użytkownik
            płaci nie tylko energię czynną, ale również dystrybucję{' '}
            <code>D</code> i marżę sprzedawcy <code>M</code> (bazowo{' '}
            <code>0,10 zł/kWh brutto</code>):
          </p>
          <pre className="doc-formula">
            {`Zysk_netto       = (P_szczyt + D + M) − (P_tani + D + M) / RTE − Degradacja_LFP\nMinimalny_spread = (P_tani + D + M) × (1 / RTE − 1) + Degradacja_LFP\nDegradacja_LFP   = Koszt_magazynu / (Pojemność_kWh × 0,8 × 4 500 cykli)`}
          </pre>

          <p className="doc-p">
            <strong>Fotowoltaika (net-billing wg ustawy o OZE):</strong> ujemne
            ceny godzinowe RCE obcinamy do 0,00 zł/kWh, a wartość depozytu
            prosumenckiego podnosimy ustawowym współczynnikiem korekcyjnym{' '}
            <code>1,23</code> (dla rozliczenia godzinowego od VII 2024). Depozyt
            może pokryć <strong>wyłącznie energię czynną</strong> — opłat
            dystrybucyjnych za pobrane kWh nie wolno nim zerować. Bez magazynu
            pasywna autokonsumpcja miesięczna jest ograniczona sufitem{' '}
            <code>min(45% zużycia; 30% produkcji PV)</code>:
          </p>
          <pre className="doc-formula">
            {`Depozyt_roczny = Σ [Eksport_m × max(0; RCE_solar,netto) × 1,23]\nKoszt_roczny   = max(0; Energia_czynna_pobrana − Depozyt_roczny) + Dystrybucja_zmienna_pobrana`}
          </pre>
          <p className="doc-p">
            Dla prosumentów uruchomionych przed 1 kwietnia 2022 r. (system
            opustów net-metering 0,8/0,7) aplikacja jawnie ostrzega, że przejście
            na net-billing lub taryfę dynamiczną jest nieodwracalne.
          </p>

          <p className="doc-p">
            <strong>Taryfy G12 i G12w — próg opłacalności (próg zera):</strong>{' '}
            zmiana ze stałej G11 na dwustrefową G12/G12w opłaca się dopiero
            wtedy, gdy udział zużycia w tańszych strefach przekroczy próg zera{' '}
            <code>s_zero</code>:
          </p>
          <pre className="doc-formula">
            {`s_zero = (C_G11 − C_szczyt) / (C_dolina − C_szczyt)   ≈ 40,3% dla Tauronu`}
          </pre>
          <p className="doc-p">
            W G12w uwzględniamy weekendy oraz pełny kalendarz polskich świąt
            ustawowych, w tym święta ruchome (Poniedziałek Wielkanocny, Boże
            Ciało) i Wigilię (wolną od pracy od 2025 r.). Dokładne godziny
            doliny dziennej (np. 13:00–15:00 vs 15:00–17:00) zależą od oddziału
            OSD. Bezpłatna zmiana grupy taryfowej przysługuje raz na 12 miesięcy.
          </p>

          <p className="doc-p">
            <strong>Ładowanie auta elektrycznego (EV):</strong> doliczamy straty
            ładowarki pokładowej OBC zależne od mocy (<code>2,3 kW: +16%</code>,{' '}
            <code>3,7 kW: +12%</code>, <code>7,4 kW: +9%</code>,{' '}
            <code>11 kW: +7%</code>) oraz średnie zużycie{' '}
            <code>18 kWh/100 km</code> (lato ~15, zima ~22–25 kWh). Rozróżniamy
            obciążenie prądowe faz: <code>7,4 kW</code> to{' '}
            <strong>32 A na 1 fazie</strong> (przekracza typowe zabezpieczenie
            przedlicznikowe 25 A), natomiast <code>11 kW</code> to{' '}
            <strong>3×16 A</strong> (wymaga uwagi przy jednoczesnej pracy
            piekarnika, płyty lub pompy ciepła — zalecany moduł DLB).
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">
            4. Audyt 30 urządzeń, prognozy operatorów i lokalna analiza CSV (LZO)
          </h2>
          <ul className="doc-list">
            <li>
              <strong>Katalog 30 urządzeń:</strong> buduje 24-godzinny modelowy
              profil obciążenia. Pompa ciepła (<code>25 / 34 / 48 kWh/m²/rok</code>
              ) i ogrzewanie elektryczne (<code>60 / 90 / 125 kWh/m²/rok</code>)
              skalują się po metrażu <code>m²</code>; przy kalibracji do faktury
              solver zbiega iteracyjnie na progach opłaty mocowej URE 2026.
            </li>
            <li>
              <strong>Prognozy i wyrównania operatorów:</strong> w rejestrze
              rachunków oddzielamy faktury z rzeczywistego odczytu od wpisów{' '}
              <strong>prognozowanych</strong> i wyrównawczych, aby nie psuły
              średniej stawki zł/kWh. Stawki spoza zakresu{' '}
              <code>0,70–2,20 zł/kWh</code> oznaczamy jako podejrzenie nadpłaty
              lub dopłaty wyrównawczej. Dostępny jest też kalkulator realnego
              zużycia z 2 stanów licznika.
            </li>
            <li>
              <strong>Import CSV z licznika zdalnego odczytu (LZO):</strong>{' '}
              analiza plików z Tauron eLicznik (po zbilansowaniu), Energa Mój
              Licznik (15/60 min, bez energii biernej <code>kvarh</code>), PGE
              eBOK, Enea oraz Stoen/E.ON odbywa się w 100% lokalnie w
              przeglądarce, z natychmiastową anonimizacją numeru PPE i
              przeliczeniem marginesu bezpieczeństwa względem progu G12/G12w.
            </li>
          </ul>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">5. Źródła oficjalne i granice modelu</h2>
          <ul className="doc-list">
            <li>
              <strong>PSE API v2:</strong> raport <code>rce-pln</code> (
              <code>api.raporty.pse.pl</code>) — 15-minutowe notowania RCE i
              12-miesięczny profil historyczny.
            </li>
            <li>
              <strong>Taryfy OSD (URE 2026):</strong> stawki dystrybucyjne i
              progi opłaty mocowej zatwierdzone przez Prezesa URE.
            </li>
            <li>
              <strong>Ustawa o OZE (net-billing):</strong> zasady obcinania cen
              ujemnych do 0 zł, współczynnik korekcyjny 1,23 i rozdzielenie
              depozytu od dystrybucji.
            </li>
            <li>
              <strong>Porównywarka ofert:</strong> publiczne cenniki i taryfy
              sprzedawców (Tauron, Pstryk, Enea, Energa, PGE, E.ON) weryfikowane
              na <code>2026-12</code>. Sortowanie odbywa się wyłącznie po
              najniższym koszcie rocznym.
            </li>
          </ul>
          <div className="doc-callout">
            <strong>Ważne:</strong> wszystkie kalkulacje mają charakter
            orientacyjnej symulacji opartej na danych historycznych i uśrednionych
            stawkach OSD. Rzeczywisty rachunek zależy od dokładnych zapisów Twojej
            umowy, stawek konkretnego oddziału OSD, opłaty handlowej sprzedawcy
            oraz przyszłych cen giełdowych.
          </div>
          <div className="doc-actions">
            <Link className="doc-btn-primary" href="/">
              Sprawdź dzisiejsze ceny PSE
            </Link>
            <Link className="doc-btn-secondary" href="/kalkulator-zuzycia-pradu">
              Otwórz kalkulator zużycia
            </Link>
          </div>
        </section>
      </StaticDocLayout>
    </>
  );
}
