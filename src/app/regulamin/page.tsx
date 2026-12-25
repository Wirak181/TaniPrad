import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticDocLayout } from '@/components/StaticDocLayout';
import {
  buildStaticDocJsonLd,
  buildStaticDocMetadata,
  type StaticDocSeoConfig,
} from '@/lib/seo';

const PAGE_CONFIG: StaticDocSeoConfig = {
  slug: 'regulamin',
  title: 'Regulamin serwisu — TaniPrąd.pl',
  description:
    'Zasady korzystania z kalkulatora cen prądu TaniPrąd.pl, charakter informacyjny wyliczeń, odpowiedzialność za kopie zapasowe lokalnych danych oraz kontakt.',
  h1: 'Regulamin serwisu',
};

export const metadata: Metadata = buildStaticDocMetadata(PAGE_CONFIG);

export default function RegulaminPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildStaticDocJsonLd(PAGE_CONFIG)),
        }}
      />
      <StaticDocLayout
        breadcrumbLabel="Regulamin"
        title={PAGE_CONFIG.h1}
        lead="Krótkie i przejrzyste zasady korzystania z niezależnego serwisu informacyjnego i kalkulatorów TaniPrąd.pl."
        meta="Ostatnia aktualizacja: grudzień 2026"
      >
        <section className="doc-section">
          <h2 className="doc-h2">1. Charakter serwisu</h2>
          <p className="doc-p">
            TaniPrąd.pl jest bezpłatnym, niezależnym narzędziem informacyjnym
            umożliwiającym przeglądanie publicznych cen energii elektrycznej
            (PSE RCE) oraz wykonywanie szacunkowych symulacji kosztów w taryfach
            gospodarstw domowych.
          </p>
          <p className="doc-p">
            Korzystanie z serwisu nie wymaga zakładania konta ani zawierania
            umowy płatnej. Prezentowane wyliczenia nie stanowią oferty w
            rozumieniu Kodeksu cywilnego ani porady prawnej, podatkowej czy
            inwestycyjnej.
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">2. Dane rynkowe i dokładność obliczeń</h2>
          <p className="doc-p">
            Ceny godzinowe i 15-minutowe pochodzą z publicznego API Polskich
            Sieci Elektroenergetycznych (PSE). Dokładamy starań, aby dane i
            wzory były aktualne, jednak nie możemy zagwarantować nieprzerwanej
            dostępności zewnętrznego API PSE ani identyczności symulacji z
            fakturą końcową Twojego sprzedawcy.
          </p>
          <p className="doc-p">
            Przed podpisaniem umowy na taryfę dynamiczną lub zakupem magazynu
            energii należy zawsze zweryfikować aktualną taryfę OSD, opłatę
            handlową oraz szczegółowe warunki umowy u wybranego sprzedawcy.
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">3. Kopie zapasowe w zakładce Moje Rachunki</h2>
          <p className="doc-p">
            Wpisy dodane w zakładce <strong>Moje Rachunki</strong> są
            przechowywane wyłącznie w pamięci lokalnej przeglądarki użytkownika.
            Serwis nie utrzymuje ich kopii w chmurze, dlatego użytkownik
            samodzielnie odpowiada za wykonywanie kopii zapasowych (przycisk
            eksportu do pliku JSON).
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">4. Dozwolone korzystanie</h2>
          <p className="doc-p">
            Zabronione jest podejmowanie działań zakłócających działanie serwisu
            (w tym nadmierne automatyczne odpytywanie endpointów serwera) oraz
            wykorzystywanie kodu lub układu serwisu z naruszeniem praw
            właściciela. Źródłowe dane publiczne PSE podlegają warunkom
            publikacji ich wydawcy.
          </p>
        </section>

        <section className="doc-section">
          <h2 className="doc-h2">5. Zmiany i kontakt</h2>
          <p className="doc-p">
            Zastrzegamy sobie prawo do aktualizacji niniejszego regulaminu wraz
            z rozwojem funkcji serwisu. Zgłoszenia błędów i pytania dotyczące
            działania TaniPrąd.pl można kierować na adres:{' '}
            <strong>kontakt@taniprad.pl</strong>.
          </p>
          <div className="doc-actions">
            <Link className="doc-btn-secondary" href="/polityka-prywatnosci">
              Polityka prywatności
            </Link>
            <Link className="doc-btn-secondary" href="/metodologia">
              Metodologia obliczeń
            </Link>
          </div>
        </section>
      </StaticDocLayout>
    </>
  );
}
