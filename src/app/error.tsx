'use client';

import Link from 'next/link';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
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
        <p className="state-code">CHWILOWY PROBLEM</p>
        <h1 className="doc-title">Wystąpił nieoczekiwany błąd</h1>
        <p className="doc-lead">
          Nie udało się poprawnie wczytać tego widoku. Dane zapisane lokalnie w
          przeglądarce (operator, audyt urządzeń, rachunki) nie zostały
          usunięte.
        </p>

        <div className="doc-actions">
          <button
            type="button"
            className="doc-btn-primary"
            onClick={() => reset()}
          >
            Spróbuj ponownie
          </button>
          <Link className="doc-btn-secondary" href="/">
            Strona główna
          </Link>
        </div>
      </main>
    </>
  );
}
