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
    'Jak TaniPrąd.pl pobiera ceny PSE (RCE), liczy opłaty dystrybucyjne i progi opłaty mocowej URE 2026 oraz modeluje taryfy G11, G12w, BESS, PV i ładowanie EV.',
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
        lead="Wszystkie wyliczenia w TaniPrąd.pl opierają się na jawnych, weryfikowalnych danych publicznych. Poniżej wyjaśniamy dokładnie, skąd pochodzą ceny, jakie założenia stosujemy i gdzie leżą granice modelu."
        meta="Aktualizacja taryf i progów: 2026 (URE / PSE API v2)"
      >
        <section className="doc-section">
          <h2 className="doc-h2">1. Źródło cen rynkowych (PSE RCE)</h2>
          <p className="doc-p">
            Notowania pobieramy automatycznie z oficjalnego, publicznego
            interfejsu Polskich Sieci Elektroenergetycznych (
            <code>api.raporty.pse.pl/api/rce-pln</code>). Raport zawiera
            15-minutowe wartości Rynkowej Ceny Energii (RCE) wyrażone w zł/MWh
            netto.
          </p>
          <ul className="doc-list">
            <li>
              <strong>Przeliczenie na kWh:</strong> cenę netto dzielimy przez
              1 000, a cenę brutto uzyskujemy przez doliczenie 23% podatku VAT.
            </li>
            <li>
              <strong>Publikacja cen na jutro:</strong> PSE publikuje stawki na
              kolejną dobę zazwyczaj między 13:30 a 14:30 czasu polskiego
              (<code>Europe/Warsaw</code>). Do tego czasu pokazujemy dane z
              bieżącego dnia.
            </li>
            <li>
              <strong>Zmiany czasu (DST):</strong> obsługujemy pełne doby
              96-kwadransowe oraz doby przejściowe — 92 kwadranse wiosną i 100
              kwadransów jesienią (rozróżnienie pierwszej i drugiej godziny
              02:00).
            </li>
            <li>
              <strong>Niepełne godziny:</strong> jeżeli dla danej godziny PSE
              udostępniło mniej niż 4 kwadranse, oznaczamy średnią jako
              orientacyjną.
            </li>
          </ul>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">2. Operatorzy OSD i opłaty stałe URE 2026</h2>
          <p className="doc-p">
            Cena giełdowa RCE to tylko część rachunku. W trybie „Pełna cena (z
            przesyłem)” doliczamy zmienną stawkę dystrybucyjną właściwą dla
            wybranego operatora sieci dystrybucyjnej (OSD). Opłaty stałe
            modelujemy osobno dla przyłącza 1-fazowego i 3-fazowego (opłata
            przejściowa została zniesiona od 1 stycznia 2026 r.).
          </p>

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
          <h2 className="doc-h2">3. Model 12-miesięczny i kalkulatory</h2>
          <ul className="doc-list">
            <li>
              <strong>Profil sezonowy 12 mies.:</strong> roczne symulacje
              korzystają z historycznych średnich miesięcznych PSE oraz typowych
              polskich wag sezonowych produkcji PV i zużycia domowego (wyższe
              zużycie zimą, szczyt generacji PV latem).
            </li>
            <li>
              <strong>Taryfy G11, G12 i G12w:</strong> w G12w uwzględniamy
              weekendy oraz pełny kalendarz polskich świąt ustawowych, w tym
              święta ruchome (Poniedziałek Wielkanocny, Boże Ciało, Wigilia).
            </li>
            <li>
              <strong>Fotowoltaika (net-billing):</strong> sprzedaż do sieci
              liczymy w cenach RCE netto z obcięciem wartości ujemnych do 0,00
              zł/kWh zgodnie z ustawą o OZE.
            </li>
            <li>
              <strong>Magazyn energii (BESS):</strong> uwzględniamy sprawność
              cyklu AC–DC–AC (86%) oraz orientacyjny koszt degradacji ogniw LFP.
              Ładowanie z sieci uznajemy za opłacalne wyłącznie wtedy, gdy spread
              między dołkiem a szczytem pokrywa te straty.
            </li>
            <li>
              <strong>Ładowanie auta elektrycznego (EV):</strong> doliczamy
              straty ładowarki pokładowej (OBC) zależne od mocy oraz
              ostrzegamy przy długim ładowaniu mocą 11 kW na typowym przyłączu.
            </li>
            <li>
              <strong>Audyt urządzeń i kalibracja rachunku:</strong> katalog 30
              sprzętów domowych buduje 24-godzinny profil obciążenia. Przy
              rozbieżności względem rzeczywistej faktury kalkulator wylicza
              zbieżnie próg opłaty mocowej i pozwala dopasować intensywność
              użycia do podanej kwoty miesięcznej.
            </li>
          </ul>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">4. Ograniczenia i nota informacyjna</h2>
          <div className="doc-callout">
            <strong>Ważne:</strong> wszystkie kalkulacje mają charakter
            orientacyjnej symulacji opartej na danych historycznych i uśrednionych
            stawkach OSD. Rzeczywisty rachunek zależy od dokładnego zapisu Twojej
            umowy, opłaty handlowej sprzedawcy oraz przyszłych cen giełdowych.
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
