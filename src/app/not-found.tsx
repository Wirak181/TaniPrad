import Link from 'next/link';

export default function NotFound() {
  return (
    <>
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

      <main className="state-page-wrap">
        <p className="state-code">BŁĄD 404</p>
        <h1 className="doc-title">Nie znaleziono strony</h1>
        <p className="doc-lead">
          Ten adres nie istnieje lub został przeniesiony. Poniżej znajdziesz
          najważniejsze widoki kalkulatora TaniPrąd.pl.
        </p>

        <div className="doc-actions">
          <Link className="doc-btn-primary" href="/">
            Wróć do cen prądu na dziś
          </Link>
          <Link className="doc-btn-secondary" href="/kalkulator-zuzycia-pradu">
            Kalkulator zużycia prądu
          </Link>
        </div>

        <nav className="state-quick-links" aria-label="Szybkie linki">
          <Link className="footer-link" href="/kalkulator-magazynu-energii">
            Magazyn energii
          </Link>
          <Link className="footer-link" href="/ladowanie-auta-elektrycznego">
            Ładowanie EV
          </Link>
          <Link className="footer-link" href="/moje-rachunki">
            Moje rachunki
          </Link>
          <Link className="footer-link" href="/metodologia">
            Metodologia
          </Link>
        </nav>
      </main>
    </>
  );
}
