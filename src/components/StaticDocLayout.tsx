import type { ReactNode } from 'react';
import Link from 'next/link';

interface StaticDocLayoutProps {
  breadcrumbLabel: string;
  title: string;
  lead: string;
  meta?: string;
  children: ReactNode;
}

export function StaticDocLayout({
  breadcrumbLabel,
  title,
  lead,
  meta,
  children,
}: StaticDocLayoutProps) {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Przejdź do treści
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Link className="logo" href="/">
              <img
                src="/logo.svg"
                alt=""
                width={28}
                height={28}
                className="logo-img"
              />
              <span>
                TaniPrąd<span className="logo-domain">.pl</span>
              </span>
            </Link>
          </div>
          <div className="topbar-actions">
            <Link className="op-dropdown-trigger" href="/">
              ← Kalkulator cen
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="doc-wrap">
        <nav className="doc-breadcrumb" aria-label="Ścieżka nawigacji">
          <Link href="/">Strona główna</Link>
          <span aria-hidden="true">/</span>
          <span>{breadcrumbLabel}</span>
        </nav>

        <header className="doc-header">
          <h1 className="doc-title">{title}</h1>
          <p className="doc-lead">{lead}</p>
          {meta ? <p className="doc-meta">{meta}</p> : null}
        </header>

        {children}
      </main>

      <p className="privacy-foot-note">
        Prywatność: nie używamy cookies śledzących, nie zbieramy danych osobowych
        ani numerów telefonów. Twój operator, ustawienia i rachunki pozostają
        wyłącznie lokalnie w przeglądarce (localStorage).
      </p>

      <footer className="site-footer">
        <nav className="footer-links" aria-label="Kalkulatory i dokumenty">
          <Link className="footer-link" href="/">
            Ceny dziś i jutro
          </Link>
          <Link className="footer-link" href="/kalkulator-zuzycia-pradu">
            Kalkulator zużycia prądu
          </Link>
          <Link className="footer-link" href="/kalkulator-magazynu-energii">
            Magazyn energii
          </Link>
          <Link className="footer-link" href="/ladowanie-auta-elektrycznego">
            Ładowanie EV
          </Link>
          <Link className="footer-link" href="/moje-rachunki">
            Moje rachunki
          </Link>
          <Link className="footer-link" href="/porownanie-taryf-dynamicznych">
            Porównanie taryf dynamicznych
          </Link>
          <Link className="footer-link" href="/metodologia">
            Metodologia
          </Link>
          <Link className="footer-link" href="/polityka-prywatnosci">
            Polityka prywatności
          </Link>
          <Link className="footer-link" href="/regulamin">
            Regulamin
          </Link>
        </nav>
        <strong>TaniPrąd.pl</strong> — niezależny kalkulator cen energii w
        Polsce. Źródło danych: Polskie Sieci Elektroenergetyczne (PSE).
      </footer>
    </>
  );
}
