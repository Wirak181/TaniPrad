import fs from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { getLivePseBundle } from '@/lib/pse';

export const alt =
  'TaniPrąd.pl — Ceny prądu PSE na żywo i kalkulator oszczędności';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 900;

function formatPln(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

async function loadFonts() {
  try {
    const fontsDir = path.join(process.cwd(), 'src', 'assets', 'fonts');
    const [regular, semibold] = await Promise.all([
      fs.readFile(path.join(fontsDir, 'IBMPlexSans-Regular.ttf')),
      fs.readFile(path.join(fontsDir, 'IBMPlexSans-SemiBold.ttf')),
    ]);
    return [
      {
        name: 'IBM Plex Sans',
        data: regular,
        weight: 400 as const,
        style: 'normal' as const,
      },
      {
        name: 'IBM Plex Sans',
        data: semibold,
        weight: 600 as const,
        style: 'normal' as const,
      },
    ];
  } catch {
    return undefined;
  }
}

export default async function OpenGraphImage() {
  const [fonts, bundle] = await Promise.all([
    loadFonts(),
    getLivePseBundle().catch(() => null),
  ]);

  const summary =
    bundle?.today?.available && bundle.today.summary
      ? bundle.today.summary
      : null;
  const hourly =
    bundle?.today?.available && bundle.today.hourly.length > 0
      ? bundle.today.hourly
      : [];

  const maxAbs =
    hourly.length > 0
      ? Math.max(...hourly.map((h) => Math.max(h.brutto_kwh, 0)), 0.1)
      : 1;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FFFFFF',
          color: '#0B2545',
          fontFamily: fonts ? 'IBM Plex Sans, sans-serif' : 'sans-serif',
          padding: '56px 64px',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #E5E9F0',
            paddingBottom: '28px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '6px',
                backgroundColor: '#0B2545',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                fontWeight: 600,
                letterSpacing: '-0.04em',
              }}
            >
              tP
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: '30px',
                fontWeight: 600,
                letterSpacing: '-0.02em',
                color: '#0B2545',
              }}
            >
              TaniPrąd
              <span style={{ fontWeight: 400, color: '#5A6577' }}>.pl</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 16px',
              border: '1px solid #CBD5E1',
              borderRadius: '3px',
              backgroundColor: '#F5F7FA',
              fontSize: '18px',
              fontWeight: 400,
              color: '#334155',
            }}
          >
            Oficjalne dane PSE (RCE)
          </div>
        </div>

        {/* Main body */}
        {summary ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '28px',
              flex: 1,
              justifyContent: 'center',
              padding: '24px 0',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontSize: '42px',
                  fontWeight: 600,
                  letterSpacing: '-0.025em',
                  color: '#0B2545',
                }}
              >
                {`Ceny prądu na dziś (${bundle?.today.date})`}
              </div>
              {summary.best_3h_window ? (
                <div
                  style={{
                    display: 'flex',
                    fontSize: '20px',
                    fontWeight: 600,
                    color: '#0E6245',
                  }}
                >
                  {`Najtaniej 3h: ${formatHour(summary.best_3h_window.start)}–${formatHour(summary.best_3h_window.end)}`}
                </div>
              ) : null}
            </div>

            {/* 3 KPI tiles */}
            <div style={{ display: 'flex', gap: '20px' }}>
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '22px 26px',
                  backgroundColor: '#F5F7FA',
                  border: '1px solid #E5E9F0',
                  borderRadius: '4px',
                }}
              >
                <div
                  style={{
                    fontSize: '16px',
                    color: '#5A6577',
                    textTransform: 'uppercase',
                  }}
                >
                  Najtaniej
                </div>
                <div
                  style={{
                    display: 'flex',
                    fontSize: '44px',
                    fontWeight: 600,
                    color: '#0E6245',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {`${formatPln(summary.min.brutto_kwh)} zł`}
                </div>
                <div style={{ display: 'flex', fontSize: '16px', color: '#334155' }}>
                  {`kWh brutto · godz. ${formatHour(summary.min.hour)}`}
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '22px 26px',
                  backgroundColor: '#F5F7FA',
                  border: '1px solid #E5E9F0',
                  borderRadius: '4px',
                }}
              >
                <div
                  style={{
                    fontSize: '16px',
                    color: '#5A6577',
                    textTransform: 'uppercase',
                  }}
                >
                  Średnia dobowa
                </div>
                <div
                  style={{
                    display: 'flex',
                    fontSize: '44px',
                    fontWeight: 600,
                    color: '#0B2545',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {`${formatPln(summary.avg_brutto_kwh)} zł`}
                </div>
                <div style={{ fontSize: '16px', color: '#334155' }}>
                  kWh brutto (energia RCE)
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '22px 26px',
                  backgroundColor: '#F5F7FA',
                  border: '1px solid #E5E9F0',
                  borderRadius: '4px',
                }}
              >
                <div
                  style={{
                    fontSize: '16px',
                    color: '#5A6577',
                    textTransform: 'uppercase',
                  }}
                >
                  Szczyt
                </div>
                <div
                  style={{
                    display: 'flex',
                    fontSize: '44px',
                    fontWeight: 600,
                    color: '#991B1B',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {`${formatPln(summary.max.brutto_kwh)} zł`}
                </div>
                <div style={{ display: 'flex', fontSize: '16px', color: '#334155' }}>
                  {`kWh brutto · godz. ${formatHour(summary.max.hour)}`}
                </div>
              </div>
            </div>

            {/* Minimal 24-bar chart */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: '6px',
                height: '128px',
                padding: '16px 20px 12px',
                border: '1px solid #E5E9F0',
                borderRadius: '4px',
                backgroundColor: '#FFFFFF',
              }}
            >
              {hourly.map((item) => {
                const isBest =
                  summary.best_3h_window !== null &&
                  ((summary.best_3h_window.start < summary.best_3h_window.end &&
                    item.hour >= summary.best_3h_window.start &&
                    item.hour < summary.best_3h_window.end) ||
                    (summary.best_3h_window.start > summary.best_3h_window.end &&
                      (item.hour >= summary.best_3h_window.start ||
                        item.hour < summary.best_3h_window.end)));
                const isWorst =
                  summary.worst_3h_window !== null &&
                  ((summary.worst_3h_window.start <
                    summary.worst_3h_window.end &&
                    item.hour >= summary.worst_3h_window.start &&
                    item.hour < summary.worst_3h_window.end) ||
                    (summary.worst_3h_window.start >
                      summary.worst_3h_window.end &&
                      (item.hour >= summary.worst_3h_window.start ||
                        item.hour < summary.worst_3h_window.end)));

                const barColor =
                  item.brutto_kwh < 0
                    ? '#0057B8'
                    : isBest
                      ? '#1E7A52'
                      : isWorst
                        ? '#A62B2B'
                        : '#CBD5E1';
                const heightPct = Math.max(
                  10,
                  Math.round((Math.max(item.brutto_kwh, 0) / maxAbs) * 100),
                );
                return (
                  <div
                    key={item.hour}
                    style={{
                      flex: 1,
                      height: `${heightPct}%`,
                      backgroundColor: barColor,
                      borderRadius: '2px 2px 0 0',
                    }}
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '24px',
              flex: 1,
              justifyContent: 'center',
              padding: '24px 0',
            }}
          >
            <div
              style={{
                fontSize: '50px',
                fontWeight: 600,
                letterSpacing: '-0.025em',
                lineHeight: 1.15,
                color: '#0B2545',
                maxWidth: '920px',
              }}
            >
              Ceny prądu PSE na żywo i kalkulator oszczędności
            </div>
            <div
              style={{
                fontSize: '24px',
                color: '#334155',
                lineHeight: 1.45,
                maxWidth: '880px',
              }}
            >
              Porównaj taryfy G11, G12w i dynamiczną. Sprawdź opłacalność
              magazynu energii, ładowania auta elektrycznego i zużycie urządzeń
              w domu.
            </div>
            <div style={{ display: 'flex', gap: '20px', marginTop: '12px' }}>
              {[
                { title: 'Dane PSE co 15 min', sub: 'RCE na dziś i jutro' },
                { title: 'Progi URE 2026', sub: 'Przyłącze 1-f i 3-f' },
                { title: 'Zero numerów telefonu', sub: '100% prywatności' },
              ].map((tile) => (
                <div
                  key={tile.title}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    padding: '20px 24px',
                    backgroundColor: '#F5F7FA',
                    border: '1px solid #E5E9F0',
                    borderRadius: '4px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '22px',
                      fontWeight: 600,
                      color: '#0B2545',
                    }}
                  >
                    {tile.title}
                  </div>
                  <div style={{ fontSize: '18px', color: '#5A6577' }}>
                    {tile.sub}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #E5E9F0',
            paddingTop: '20px',
            fontSize: '18px',
            color: '#5A6577',
          }}
        >
          <span>taniprad.pl · Bez rejestracji · Bez cookies śledzących</span>
          <span style={{ color: '#0057B8', fontWeight: 600 }}>
            Kalkulator cen energii
          </span>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts ? { fonts } : {}),
    },
  );
}
