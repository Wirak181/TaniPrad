import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticDocLayout } from '@/components/StaticDocLayout';
import {
  buildStaticDocJsonLd,
  buildStaticDocMetadata,
  type StaticDocSeoConfig,
} from '@/lib/seo';

const PAGE_CONFIG: StaticDocSeoConfig = {
  slug: 'polityka-prywatnosci',
  title: 'Polityka prywatności — TaniPrąd.pl',
  description:
    'Jak TaniPrąd.pl chroni prywatność użytkowników: architektura Local-First, brak cookies śledzących, brak zbierania numerów telefonu i pełna kontrola nad danymi w przeglądarce.',
  h1: 'Polityka prywatności',
};

export const metadata: Metadata = buildStaticDocMetadata(PAGE_CONFIG);

export default function PolitykaPrywatnosciPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildStaticDocJsonLd(PAGE_CONFIG)),
        }}
      />
      <StaticDocLayout
        breadcrumbLabel="Polityka prywatności"
        title={PAGE_CONFIG.h1}
        lead="TaniPrąd.pl działa w modelu Local-First: nie wymagamy konta, nie zbieramy numerów telefonów i nie wysyłamy Twoich rachunków na zewnętrzne serwery."
        meta="Ostatnia aktualizacja: grudzień 2026"
      >
        <section className="doc-section">
          <h2 className="doc-h2">1. Czego NIE zbieramy</h2>
          <ul className="doc-list">
            <li>Nie wymagamy rejestracji, logowania ani podawania imienia.</li>
            <li>Nie zbieramy numerów telefonów ani adresów korespondencyjnych.</li>
            <li>
              Nie stosujemy ciasteczek reklamowych, śledzących ani narzędzi do
              profilowania użytkowników.
            </li>
            <li>
              Polityka bezpieczeństwa przeglądarki (CSP:{' '}
              <code>connect-src &apos;self&apos;</code>) blokuje łączenie się
              aplikacji z zewnętrznymi systemami reklamowymi i trackerami.
            </li>
          </ul>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">
            2. Dane przechowywane lokalnie w Twojej przeglądarce
          </h2>
          <p className="doc-p">
            Aby kalkulator pamiętał wybranego operatora, skalę czcionki, wynik
            audytu urządzeń oraz wpisane faktury, zapisujemy te dane wyłącznie
            lokalnie w pamięci Twojej przeglądarki (<code>localStorage</code> i{' '}
            <code>sessionStorage</code>). Nie są one przesyłane na nasz serwer.
          </p>
          <ul className="doc-list">
            <li>
              <strong>Ustawienia widoku:</strong> wybrany operator OSD, kod
              pocztowy (używany tylko lokalnie do rozpoznania regionu) oraz
              rozmiar czcionki.
            </li>
            <li>
              <strong>Audyt urządzeń i ankieta:</strong> zaznaczone sprzęty,
              czasy pracy oraz tymczasowy szkic niedokończonej ankiety.
            </li>
            <li>
              <strong>Moje Rachunki:</strong> wprowadzone ręcznie kwoty i
              zużycia z faktur. Możesz je w dowolnym momencie wyeksportować do
              pliku JSON albo trwale wyczyścić.
            </li>
          </ul>
          <p className="doc-p">
            Aby usunąć wszystkie lokalne dane serwisu, wyczyść dane witryny w
            ustawieniach przeglądarki (lub użyj przycisku czyszczenia w zakładce{' '}
            <strong>Moje Rachunki</strong>).
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">3. Dane techniczne po stronie serwera</h2>
          <p className="doc-p">
            Dane o cenach prądu PSE są pobierane przez nasz serwer (endpoint{' '}
            <code>/api/pse</code>), dzięki czemu przeglądarka użytkownika nie
            wysyła zapytań bezpośrednio do zewnętrznych usług. Hosting może
            przetwarzać standardowe, krótkotrwałe logi techniczne HTTP (np. kod
            odpowiedzi, czas żądania, skrócony adres IP) wyłącznie w celu
            utrzymania ciągłości działania i ochrony przed nadużyciami.
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">4. Ewentualne linki partnerskie</h2>
          <p className="doc-p">
            Obecna wersja serwisu nie wyświetla reklam sieciowych. Jeśli w
            przyszłości w porównywarce ofert lub poradnikach pojawią się linki
            partnerskie (afiliacyjne), każdy taki link będzie wyraźnie
            oznaczony etykietą „Link partnerski” i nie będzie wymagał
            przekazywania nam numeru telefonu ani danych rachunków.
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">5. Kontakt</h2>
          <p className="doc-p">
            W sprawach związanych z prywatnością lub działaniem serwisu możesz
            napisać na adres: <strong>kontakt@taniprad.pl</strong>.
          </p>
          <div className="doc-actions">
            <Link className="doc-btn-secondary" href="/regulamin">
              Przeczytaj regulamin
            </Link>
            <Link className="doc-btn-secondary" href="/metodologia">
              Zobacz metodologię
            </Link>
          </div>
        </section>
      </StaticDocLayout>
    </>
  );
}
