'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import type { OperatorInfo } from '@/lib/energy';
import {
  METER_PROFILE_STORAGE_KEY,
  OSD_CSV_GUIDES,
  buildSampleMeterCsv,
  evaluateMeterTariffs,
  isG12OffPeakHour,
  parseMeterCsv,
  type MeterCsvProfile,
} from '@/lib/meterCsv';
import { ArrowRightIcon, ChevronDownIcon, UndoIcon } from '../../Icons';
import { fmtPln } from '../formatters';

interface MeterCsvPanelProps {
  operator: OperatorInfo;
  onTransferToPvBess: (profile: MeterCsvProfile) => void;
  onSwitchToManualBills: () => void;
  onProfileStateChange?: (hasProfile: boolean) => void;
}

type DaySplitMode = 'all' | 'workday' | 'weekend';

interface MeterUndoState {
  label: string;
  prevProfile: MeterCsvProfile | null;
}

function isValidStoredProfile(raw: unknown): raw is MeterCsvProfile {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<MeterCsvProfile>;
  return (
    typeof candidate.totalImportKwh === 'number' &&
    typeof candidate.daysCount === 'number' &&
    typeof candidate.startDate === 'string' &&
    typeof candidate.endDate === 'string' &&
    Array.isArray(candidate.hourlyProfile24h) &&
    candidate.hourlyProfile24h.length === 24 &&
    Array.isArray(candidate.monthlySummary)
  );
}

function fmtKwh(val: number): string {
  return `${Math.round(val).toLocaleString('pl-PL')} kWh`;
}

function fmtWholePln(val: number): string {
  return `${Math.round(val).toLocaleString('pl-PL')} zł`;
}

function fmtSignedYearPln(val: number): string {
  if (val === 0) return '0 zł/rok';
  return val > 0
    ? `+${Math.round(val).toLocaleString('pl-PL')} zł/rok taniej`
    : `−${Math.abs(Math.round(val)).toLocaleString('pl-PL')} zł/rok drożej`;
}

export function MeterCsvPanel({
  operator,
  onTransferToPvBess,
  onSwitchToManualBills,
  onProfileStateChange,
}: MeterCsvPanelProps) {
  const [profile, setProfile] = useState<MeterCsvProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [pendingProfile, setPendingProfile] = useState<MeterCsvProfile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [meterUndo, setMeterUndo] = useState<MeterUndoState | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [daySplit, setDaySplit] = useState<DaySplitMode>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(METER_PROFILE_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (isValidStoredProfile(parsed)) {
          setProfile(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    onProfileStateChange?.(profile !== null);
    try {
      if (profile) {
        window.localStorage.setItem(
          METER_PROFILE_STORAGE_KEY,
          JSON.stringify(profile),
        );
      } else {
        window.localStorage.removeItem(METER_PROFILE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [profile, hydrated, onProfileStateChange]);

  const tariffs = useMemo(
    () => (profile ? evaluateMeterTariffs(profile, operator.id) : null),
    [profile, operator.id],
  );

  const guide = OSD_CSV_GUIDES[operator.id];

  async function processFile(file: File) {
    setErrorMsg(null);
    setNoticeMsg(null);
    setConfirmClear(false);
    try {
      const buf = await file.arrayBuffer();
      const result = parseMeterCsv(buf, operator.id);
      if (!result.ok) {
        setPendingProfile(null);
        setErrorMsg(result.error);
        return;
      }
      setPendingProfile(result.profile);
    } catch {
      setPendingProfile(null);
      setErrorMsg('Nie udało się odczytać wybranego pliku w przeglądarce.');
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleLoadSample() {
    setErrorMsg(null);
    setNoticeMsg(null);
    setConfirmClear(false);
    const sample = buildSampleMeterCsv(2026);
    const result = parseMeterCsv(sample, operator.id);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setPendingProfile(result.profile);
  }

  function handleApplyPending() {
    if (!pendingProfile) return;
    setMeterUndo({
      label: profile
        ? `Zastąpiono profil danymi z okresu ${pendingProfile.startDate} – ${pendingProfile.endDate}.`
        : `Wczytano profil z licznika (${pendingProfile.daysCount} dni).`,
      prevProfile: profile,
    });
    setProfile(pendingProfile);
    setPendingProfile(null);
    setNoticeMsg(null);
    setErrorMsg(null);
  }

  function handleClearProfile() {
    if (!profile) return;
    setMeterUndo({
      label: 'Usunięto zapisany profil z licznika.',
      prevProfile: profile,
    });
    setProfile(null);
    setPendingProfile(null);
    setConfirmClear(false);
    setNoticeMsg('Profil z licznika został usunięty z pamięci tej przeglądarki.');
  }

  function handleUndo() {
    if (!meterUndo) return;
    setProfile(meterUndo.prevProfile);
    setMeterUndo(null);
    setNoticeMsg(null);
  }

  const hourlyValues = useMemo(() => {
    if (!profile) return [];
    return profile.hourlyProfile24h.map((pt) => {
      const value =
        daySplit === 'workday'
          ? pt.workdayAvgImportKwh
          : daySplit === 'weekend'
            ? pt.weekendAvgImportKwh
            : pt.avgImportKwh;
      return { hour: pt.hour, value };
    });
  }, [profile, daySplit]);

  const maxHourValue = useMemo(
    () => Math.max(...hourlyValues.map((v) => v.value), 0.01),
    [hourlyValues],
  );

  const tariffRows = useMemo(() => {
    if (!tariffs) return [];
    const minAnnual = Math.min(
      tariffs.annualCostG11,
      tariffs.annualCostG12,
      tariffs.annualCostG12w,
    );
    return [
      {
        id: 'G11' as const,
        label: 'G11 (stała cena całą dobę)',
        periodCost: tariffs.periodCostG11,
        annualCost: tariffs.annualCostG11,
        diffVsG11: 0,
        isBest: tariffs.annualCostG11 === minAnnual,
      },
      {
        id: 'G12' as const,
        label: 'G12 (noce 22–06 i 13–15)',
        periodCost: tariffs.periodCostG12,
        annualCost: tariffs.annualCostG12,
        diffVsG11: tariffs.annualSavingsG12VsG11,
        isBest: tariffs.annualCostG12 === minAnnual,
      },
      {
        id: 'G12w' as const,
        label: 'G12w (noce, 13–15, weekendy i święta)',
        periodCost: tariffs.periodCostG12w,
        annualCost: tariffs.annualCostG12w,
        diffVsG11: tariffs.annualSavingsG12wVsG11,
        isBest: tariffs.annualCostG12w === minAnnual,
      },
    ];
  }, [tariffs]);

  return (
    <section className="section-rule" aria-label="Analiza zużycia z pliku CSV licznika">
      <div className="section-head-row">
        <div>
          <h2 className="section-heading">Wgraj historię z licznika (plik CSV)</h2>
          <p className="section-sub">
            Z tego samego konta, gdzie sprawdzasz zużycie (eLicznik, Mój Licznik,
            eBOK). Plik jest przetwarzany wyłącznie lokalnie i nie opuszcza
            Twojego urządzenia.
          </p>
        </div>
      </div>

      {meterUndo && (
        <div className="undo-banner" role="status">
          <span>{meterUndo.label}</span>
          <div className="inline-confirm-actions">
            <button type="button" className="text-link-btn" onClick={handleUndo}>
              <UndoIcon size={14} />
              Cofnij
            </button>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setMeterUndo(null)}
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="accent-note peak" role="alert">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="accent-note ok" role="status">
          {noticeMsg}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="sr-only"
        aria-label="Wybierz plik CSV z danymi licznika"
        onChange={handleFileChange}
      />

      {!profile && (
        <div
          className={`meter-dropzone ${isDragOver ? 'is-dragover' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          <p className="meter-dropzone-title">
            Przeciągnij plik CSV z licznika lub wybierz z dysku
          </p>
          <p className="meter-dropzone-sub">
            Obsługujemy eksporty Tauron eLicznik, Energa Mój Licznik (15-min i
            60-min), PGE eBOK (w tym układ H01–H24), Enea oraz Stoen/E.ON. Numer
            PPE jest automatycznie pomijany.
          </p>
          <div className="meter-dropzone-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              Wybierz plik CSV
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleLoadSample}
            >
              Przetestuj na przykładowym pliku (12 mies.)
            </button>
          </div>
        </div>
      )}

      {pendingProfile && (
        <div className="meter-preview-card" role="status">
          <p className="meter-preview-title">
            Podgląd przed zastosowaniem: {pendingProfile.sourceLabel} (
            {pendingProfile.resolutionMinutes} min)
          </p>
          <p className="meter-preview-meta tabular">
            Okres: <strong>{pendingProfile.startDate}</strong> –{' '}
            <strong>{pendingProfile.endDate}</strong> ({pendingProfile.daysCount}{' '}
            dni) · Pobór: <strong>{fmtKwh(pendingProfile.totalImportKwh)}</strong>
            {pendingProfile.hasPvExport
              ? ` · Oddanie PV: ${fmtKwh(pendingProfile.totalExportKwh)}`
              : ''}
            {pendingProfile.strippedSensitiveColumns
              ? ' · Kolumna PPE/licznika pominięta (anonimizacja)'
              : ''}
          </p>
          <div className="meter-preview-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleApplyPending}
            >
              Zastosuj analizę
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setPendingProfile(null)}
            >
              Anuluj
            </button>
          </div>
        </div>
      )}

      <div className="meter-guide-box">
        <button
          type="button"
          className="meter-guide-toggle"
          aria-expanded={guideOpen}
          onClick={() => setGuideOpen((prev) => !prev)}
        >
          <span>Skąd pobrać plik CSV w {guide.portalName}? (3 kroki)</span>
          <ChevronDownIcon size={16} />
        </button>
        {guideOpen && (
          <ol className="meter-guide-list">
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
      </div>

      {!profile && (
        <p className="meter-guide-note">
          Nie masz licznika zdalnego odczytu lub pliku CSV?{' '}
          <button
            type="button"
            className="text-link-btn"
            onClick={onSwitchToManualBills}
          >
            Zostań przy prostym wpisywaniu kwot z faktur
          </button>
          .
        </p>
      )}

      {profile && tariffs && (
        <>
          <div
            className={`verdict-strip ${tariffs.recommendedTariff !== 'G11' ? 'is-save' : ''}`}
            style={{ marginTop: '1.5rem' }}
          >
            <div className="verdict-strip-head">
              <span className="verdict-strip-kicker">
                <span
                  className={`status-sq ${tariffs.recommendedTariff !== 'G11' ? 'cheap' : 'neutral'}`}
                  aria-hidden="true"
                />
                Wynik z Twojego licznika ({profile.sourceLabel})
              </span>
              <span className="offers-offer-sub tabular">
                {profile.startDate} – {profile.endDate} ({profile.daysCount} dni)
              </span>
            </div>
            <div className="verdict-strip-val tabular">{tariffs.verdictTitle}</div>
            <p className="verdict-strip-note">{tariffs.verdictNote}</p>
          </div>

          {profile.isShortPeriod && (
            <div className="accent-note warn" role="status">
              <strong>Uwaga o krótkim okresie:</strong> plik obejmuje tylko{' '}
              {profile.daysCount} dni. Aby wynik dobrze oddawał cały rok (zima vs
              lato), wgraj zestawienie z co najmniej 90 dni (najlepiej 12
              miesięcy).
            </div>
          )}

          <div className="meter-kpi-grid tabular">
            <div className="meter-kpi-card">
              <div className="meter-kpi-label">Pobór z sieci</div>
              <div className="meter-kpi-val">
                {fmtKwh(profile.totalImportKwh)}
              </div>
              <div className="meter-kpi-sub">
                ok. {fmtKwh(profile.annualizedImportKwh)}/rok
              </div>
            </div>
            <div className="meter-kpi-card">
              <div className="meter-kpi-label">Tania strefa G12</div>
              <div className="meter-kpi-val">
                {profile.g12OffPeakSharePct.toFixed(1).replace('.', ',')}%
              </div>
              <div className="meter-kpi-sub">
                {fmtKwh(profile.g12OffPeakKwh)} w tanich godz.
              </div>
            </div>
            <div className="meter-kpi-card">
              <div className="meter-kpi-label">Tania strefa G12w</div>
              <div className="meter-kpi-val">
                {profile.g12wOffPeakSharePct.toFixed(1).replace('.', ',')}%
              </div>
              <div className="meter-kpi-sub">noce, 13–15, weekendy i święta</div>
            </div>
            <div className="meter-kpi-card">
              <div className="meter-kpi-label">
                {profile.hasPvExport ? 'Oddanie PV do sieci' : 'Najwyższe zużycie'}
              </div>
              <div className="meter-kpi-val">
                {profile.hasPvExport
                  ? fmtKwh(profile.totalExportKwh)
                  : `${String(profile.peakHour).padStart(2, '0')}:00`}
              </div>
              <div className="meter-kpi-sub">
                {profile.hasPvExport
                  ? `ok. ${fmtKwh(profile.annualizedExportKwh)}/rok`
                  : `najciszej ok. ${String(profile.quietestHour).padStart(2, '0')}:00`}
              </div>
            </div>
          </div>

          <div className="section-rule-tight">
            <h3 className="col-heading">
              Porównanie taryf u obecnego operatora ({operator.name})
            </h3>
            <p className="section-sub">
              Bez zmiany firmy energetycznej — zmiana samej grupy taryfowej w
              eBOK. Zawiera szacowane opłaty stałe URE 2026 (
              {fmtPln(tariffs.fixedMonthlyBrutto)}/mies.).
            </p>
            <div
              className={`meter-safety-bar meter-safety-bar--${tariffs.safetyStatus}`}
              role="status"
            >
              <strong>
                Margines bezpieczeństwa względem progu opłacalności (
                {tariffs.breakEvenOffPeakPct.toFixed(1).replace('.', ',')}%
                tanich godz.):
              </strong>{' '}
              W G12w masz{' '}
              <span className="tabular">
                {profile.g12wOffPeakSharePct.toFixed(1).replace('.', ',')}%
              </span>{' '}
              (
              <span className="tabular">
                {tariffs.g12wMarginPct >= 0 ? '+' : '−'}
                {Math.abs(tariffs.g12wMarginPct).toFixed(1).replace('.', ',')}{' '}
                pkt proc.
              </span>
              ), a w G12 masz{' '}
              <span className="tabular">
                {profile.g12OffPeakSharePct.toFixed(1).replace('.', ',')}%
              </span>{' '}
              (
              <span className="tabular">
                {tariffs.g12MarginPct >= 0 ? '+' : '−'}
                {Math.abs(tariffs.g12MarginPct).toFixed(1).replace('.', ',')}{' '}
                pkt proc.
              </span>
              ).{' '}
              {tariffs.safetyStatus === 'safe'
                ? 'Twój obecny nawyk daje bezpieczny zapas nawet bez pilnowania zegarka.'
                : tariffs.safetyStatus === 'borderline'
                  ? 'Jesteś blisko progu zera — spadek dyscypliny może zjeść zysk.'
                  : 'Przy obecnym stylu życia taryfa dwustrefowa byłaby droższa niż G11.'}
            </div>
            <div className="offers-table-wrap" style={{ marginTop: '0.875rem' }}>
              <table className="offers-table">
                <thead>
                  <tr>
                    <th>Taryfa</th>
                    <th className="num">Koszt za okres</th>
                    <th className="num">Szacunek roczny</th>
                    <th className="num">Vs G11</th>
                  </tr>
                </thead>
                <tbody>
                  {tariffRows.map((row) => (
                    <tr
                      key={row.id}
                      className={row.isBest ? 'is-best' : undefined}
                    >
                      <td>
                        <div className="offers-seller-name">
                          <span>{row.label}</span>
                          {row.isBest && (
                            <span className="offers-badge offers-badge--best">
                              Najtaniej
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="num tabular">
                        {fmtWholePln(row.periodCost)}
                      </td>
                      <td className="num tabular">
                        <strong>{fmtWholePln(row.annualCost)}/rok</strong>
                      </td>
                      <td
                        className={`num tabular ${
                          row.diffVsG11 > 0
                            ? 'c-green'
                            : row.diffVsG11 < 0
                              ? 'c-red'
                              : ''
                        }`}
                      >
                        {row.id === 'G11'
                          ? 'baza'
                          : fmtSignedYearPln(row.diffVsG11)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="section-rule-tight">
            <div className="meter-chart-head">
              <div>
                <h3 className="col-heading">
                  Twój realny profil zużycia (24 godziny)
                </h3>
                <p className="section-sub">
                  Średni pobór z sieci na godzinę (kWh) na podstawie danych z
                  licznika.
                </p>
              </div>
              <div
                className="seg-group"
                role="group"
                aria-label="Typ dni na wykresie profilu"
              >
                <button
                  type="button"
                  className={`seg-btn ${daySplit === 'all' ? 'active' : ''}`}
                  onClick={() => setDaySplit('all')}
                >
                  Wszystkie dni
                </button>
                <button
                  type="button"
                  className={`seg-btn ${daySplit === 'workday' ? 'active' : ''}`}
                  onClick={() => setDaySplit('workday')}
                >
                  Dni robocze
                </button>
                <button
                  type="button"
                  className={`seg-btn ${daySplit === 'weekend' ? 'active' : ''}`}
                  onClick={() => setDaySplit('weekend')}
                >
                  Weekendy
                </button>
              </div>
            </div>

            <div
              className="meter-chart-24h"
              role="img"
              aria-label="Wykres średniego godzinowego zużycia energii z licznika"
            >
              {hourlyValues.map((pt) => {
                const heightPct = Math.max(
                  3,
                  Math.round((pt.value / maxHourValue) * 100),
                );
                const offPeak = isG12OffPeakHour(pt.hour);
                const isMax = pt.value >= maxHourValue * 0.999 && pt.value > 0;
                const label = `${String(pt.hour).padStart(2, '0')}:00`;
                return (
                  <div
                    key={pt.hour}
                    className="meter-bar-col"
                    title={`${label}: ${pt.value.toFixed(2).replace('.', ',')} kWh (${offPeak ? 'tania strefa G12' : 'szczyt G12'})`}
                  >
                    <div className="meter-bar-track">
                      <div
                        className={`meter-bar-fill ${offPeak ? 'meter-bar-fill--offpeak' : ''} ${isMax ? 'meter-bar-fill--max' : ''}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="meter-bar-lbl">
                      {pt.hour % 3 === 0 ? String(pt.hour).padStart(2, '0') : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="meter-chart-legend">
              <span className="meter-legend-item">
                <span className="meter-legend-swatch meter-legend-swatch--offpeak" />
                Tania strefa G12 (22:00–06:00 oraz 13:00–15:00)
              </span>
              <span className="meter-legend-item">
                <span className="meter-legend-swatch meter-legend-swatch--peak" />
                Strefa dzienna / szczytowa G12
              </span>
            </div>
          </div>

          {profile.monthlySummary.length > 0 && (
            <div className="section-rule-tight">
              <h3 className="col-heading">Rozbicie miesięczne</h3>
              <div className="offers-table-wrap" style={{ marginTop: '0.75rem' }}>
                <table className="offers-table">
                  <thead>
                    <tr>
                      <th>Miesiąc</th>
                      <th className="num">Dni</th>
                      <th className="num">Pobór</th>
                      {profile.hasPvExport && <th className="num">Oddanie PV</th>}
                      <th className="num">Udział G12w</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.monthlySummary.map((m) => (
                      <tr key={m.period}>
                        <td className="mono">{m.period}</td>
                        <td className="num tabular">{m.daysCount}</td>
                        <td className="num tabular">{fmtKwh(m.importKwh)}</td>
                        {profile.hasPvExport && (
                          <td className="num tabular">{fmtKwh(m.exportKwh)}</td>
                        )}
                        <td className="num tabular">
                          {m.g12wOffPeakSharePct.toFixed(1).replace('.', ',')}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="meter-toolbar">
            <button
              type="button"
              className="btn-primary"
              onClick={() => onTransferToPvBess(profile)}
            >
              Przenieś zużycie do PV i Magazynu
              <ArrowRightIcon size={14} />
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              Wgraj inny plik CSV
            </button>
            {confirmClear ? (
              <div
                className="inline-confirm-actions"
                role="group"
                aria-label="Potwierdź usunięcie profilu z licznika"
              >
                <span className="inline-confirm-text">Usunąć profil?</span>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  onClick={handleClearProfile}
                >
                  Tak, usuń
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmClear(false)}
                >
                  Anuluj
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setConfirmClear(true)}
              >
                Usuń zapisany profil
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
