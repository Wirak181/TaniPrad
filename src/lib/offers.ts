import { DEFAULT_DYNAMIC_MARGIN_BRUTTO, type OperatorId } from './energy.ts';

/**
 * Bazowa marża sprzedawcy (zł/kWh brutto) używana w silniku calculateSeasonalSavings
 * (zob. DEFAULT_DYNAMIC_MARGIN_BRUTTO w src/lib/energy.ts). Porównywarka realnych sprzedawców liczy
 * różnicę względem tej bazy, aby pokazać uczciwy wynik vs G11 dla każdej oferty.
 */
export const BASELINE_DYNAMIC_MARGIN_BRUTTO = DEFAULT_DYNAMIC_MARGIN_BRUTTO;

export type OfferId = 'tauron' | 'pstryk' | 'enea' | 'energa' | 'pge' | 'eon';

export interface DynamicTariffOffer {
  id: OfferId;
  sellerName: string;
  offerName: string;
  /** Powiązany operator OSD lub null dla niezależnego sprzedawcy ogólnopolskiego. */
  operatorId: OperatorId | null;
  /** Marża sprzedawcy doliczana do ceny giełdowej (zł/kWh netto). */
  marginNettoKwh: number;
  /** Marża sprzedawcy brutto (zł/kWh, +23% VAT). */
  marginBruttoKwh: number;
  /** Stała miesięczna opłata handlowa brutto (zł/mies., e-faktura). */
  commercialFeeMonthlyBrutto: number;
  /** Jednorazowa opłata aktywacyjna / urządzenie pomiarowe brutto (zł). */
  activationFeeBrutto: number;
  /** Czy do zawarcia umowy wymagany jest licznik zdalnego odczytu (LZO) OSD. */
  requiresLzo: boolean;
  availabilityNote: string;
  highlight: string;
  officialUrl: string;
  /** Nazwa zmiennej środowiskowej z opcjonalnym linkiem partnerskim (https://). */
  partnerEnvKey: string;
  /** Opcjonalny bezpośredni link partnerski (używany m.in. w testach lub konfiguracji). */
  partnerUrl?: string;
  promoNote?: string;
  /** Miesiąc ostatniej weryfikacji warunków (RRRR-MM). */
  verifiedAt: string;
}

export const DYNAMIC_TARIFF_OFFERS: readonly DynamicTariffOffer[] = [
  {
    id: 'tauron',
    sellerName: 'Tauron',
    offerName: 'Prąd z Ceną Dynamiczną',
    operatorId: 'tauron',
    marginNettoKwh: 0.0892,
    marginBruttoKwh: 0.1097,
    commercialFeeMonthlyBrutto: 0,
    activationFeeBrutto: 0,
    requiresLzo: true,
    availabilityNote: 'Sieć Tauron Dystrybucja (południe Polski)',
    highlight: 'Brak stałej opłaty handlowej — korzystne przy mniejszym zużyciu.',
    officialUrl:
      'https://www.tauron.pl/dla-domu/prad/taryfa-sprzedawcy/ceny-dynamiczne',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_TAURON',
    verifiedAt: '2026-12',
  },
  {
    id: 'pstryk',
    sellerName: 'Pstryk',
    offerName: 'Plan Dynamiczny',
    operatorId: null,
    marginNettoKwh: 0.08,
    marginBruttoKwh: 0.0984,
    commercialFeeMonthlyBrutto: 0,
    activationFeeBrutto: 299,
    requiresLzo: false,
    availabilityNote: 'Cała Polska (własny miernik w cenie aktywacji)',
    highlight: 'Najniższa marża na kWh i brak abonamentu; opłata startowa 299 zł.',
    officialUrl: 'https://pstryk.pl/',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_PSTRYK',
    verifiedAt: '2026-12',
  },
  {
    id: 'enea',
    sellerName: 'Enea',
    offerName: 'Ceny Dynamiczne',
    operatorId: 'enea',
    marginNettoKwh: 0.082,
    marginBruttoKwh: 0.1009,
    commercialFeeMonthlyBrutto: 9.99,
    activationFeeBrutto: 0,
    requiresLzo: true,
    availabilityNote: 'Sieć Enea Operator (zachód Polski)',
    highlight: 'Niska opłata handlowa przy e-fakturze i konkurencyjna marża.',
    officialUrl: 'https://www.enea.pl/pl/dladomu/oferty/ceny-dynamiczne',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_ENEA',
    verifiedAt: '2026-12',
  },
  {
    id: 'energa',
    sellerName: 'Energa',
    offerName: 'Oferta dynamiczna II dla domu',
    operatorId: 'energa',
    marginNettoKwh: 0.0828,
    marginBruttoKwh: 0.1018,
    commercialFeeMonthlyBrutto: 9.99,
    activationFeeBrutto: 0,
    requiresLzo: true,
    availabilityNote: 'Sieć Energa-Operator (północ Polski)',
    highlight: 'Umiarkowany abonament 9,99 zł/mies. z e-fakturą.',
    officialUrl: 'https://www.energa.pl/dom/umowy/ceny-dynamiczne.html',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_ENERGA',
    verifiedAt: '2026-12',
  },
  {
    id: 'pge',
    sellerName: 'PGE',
    offerName: 'Dynamiczna energia z PGE',
    operatorId: 'pge',
    marginNettoKwh: 0.0855,
    marginBruttoKwh: 0.1052,
    commercialFeeMonthlyBrutto: 27.06,
    activationFeeBrutto: 0,
    requiresLzo: true,
    availabilityNote: 'Sieć PGE Dystrybucja (centrum i wschód Polski)',
    highlight: 'Wyższa opłata handlowa — opłaca się dopiero przy dużym poborze.',
    officialUrl: 'https://www.gkpge.pl/dla-domu/oferta/taryfy-dynamiczne',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_PGE',
    verifiedAt: '2026-12',
  },
  {
    id: 'eon',
    sellerName: 'E.ON',
    offerName: 'Domowa energia pod kontrolą',
    operatorId: 'eon',
    marginNettoKwh: 0.1,
    marginBruttoKwh: 0.123,
    commercialFeeMonthlyBrutto: 33.98,
    activationFeeBrutto: 0,
    requiresLzo: true,
    availabilityNote: 'Warszawa (sieć Stoen Operator)',
    highlight: 'Najwyższa opłata handlowa i marża w zestawieniu.',
    officialUrl:
      'https://eon.pl/dla-domu/portal-o-energii-odnawialnej/taryfy-dynamiczne',
    partnerEnvKey: 'NEXT_PUBLIC_PARTNER_URL_EON',
    verifiedAt: '2026-12',
  },
];

function isValidHttpsUrl(raw: string | undefined): raw is string {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export interface ResolvedOfferLink {
  targetUrl: string;
  isPartner: boolean;
}

/**
 * Zwraca link docelowy oferty: używa linku partnerskiego wyłącznie gdy jest
 * poprawnym adresem https://; w przeciwnym razie kieruje na oficjalną stronę.
 */
export function resolveOfferLink(
  offer: DynamicTariffOffer,
  envOverrides?: Record<string, string | undefined>,
): ResolvedOfferLink {
  if (isValidHttpsUrl(offer.partnerUrl)) {
    return { targetUrl: offer.partnerUrl.trim(), isPartner: true };
  }
  const envValue =
    envOverrides?.[offer.partnerEnvKey] ??
    (typeof process !== 'undefined' ? process.env?.[offer.partnerEnvKey] : undefined);
  if (isValidHttpsUrl(envValue)) {
    return { targetUrl: envValue.trim(), isPartner: true };
  }
  return { targetUrl: offer.officialUrl, isPartner: false };
}

export interface RankDynamicOffersInput {
  annualGridKwh: number;
  operatorId: OperatorId;
  /** 'local' pokazuje wyłącznie sprzedawcę OSD użytkownika + oferty ogólnopolskie. */
  scope?: 'all' | 'local';
  includeActivationInFirstYear?: boolean;
  baselineDynamicAnnualPln?: number;
  baselineG11AnnualPln?: number;
  offers?: readonly DynamicTariffOffer[];
  envOverrides?: Record<string, string | undefined>;
}

export interface RankedDynamicOffer {
  offer: DynamicTariffOffer;
  rank: number;
  annualMarginPln: number;
  annualCommercialFeePln: number;
  activationPln: number;
  /** Łączny roczny narzut sprzedawcy ponad cenę giełdową RCE brutto (marża + abonament + opcjonalna aktywacja). */
  annualSellerOverheadPln: number;
  /** Różnica względem bazowej marży 0,06 zł/kWh używanej w symulacjach. */
  deltaVsBaselineDynamicPln: number;
  /** Różnica narzutu względem najtańszej oferty w rankingu (>= 0). */
  diffVsCheapestPln: number;
  /** Szacowany łączny rachunek roczny (jeśli przekazano baselineDynamicAnnualPln). */
  estimatedAnnualTotalPln: number | null;
  /** Szacowana roczna oszczędność względem G11 (dodatnia = taniej niż G11). */
  savingsVsG11Pln: number | null;
  isCurrentOperator: boolean;
  targetUrl: string;
  isPartner: boolean;
}

/**
 * Rzetelny ranking ofert taryf dynamicznych sortowany WYŁĄCZNIE rosnąco po
 * łącznym koszcie narzutu sprzedawcy (niezależnie od tego, czy oferta ma link partnerski).
 */
export function rankDynamicOffers(
  input: RankDynamicOffersInput,
): RankedDynamicOffer[] {
  const kwh = Math.max(0, Number.isFinite(input.annualGridKwh) ? input.annualGridKwh : 0);
  const includeActivation = Boolean(input.includeActivationInFirstYear);
  const allOffers = input.offers ?? DYNAMIC_TARIFF_OFFERS;
  const sourceOffers =
    input.scope === 'local'
      ? allOffers.filter(
          (offer) =>
            offer.operatorId === input.operatorId || offer.operatorId === null,
        )
      : allOffers;
  const baselineMarginPln = kwh * BASELINE_DYNAMIC_MARGIN_BRUTTO;

  const hasDynBase =
    typeof input.baselineDynamicAnnualPln === 'number' &&
    Number.isFinite(input.baselineDynamicAnnualPln);
  const hasG11Base =
    typeof input.baselineG11AnnualPln === 'number' &&
    Number.isFinite(input.baselineG11AnnualPln);

  const computed = sourceOffers.map((offer) => {
    const annualMarginRaw = kwh * offer.marginBruttoKwh;
    const annualCommercialRaw = offer.commercialFeeMonthlyBrutto * 12;
    const activationRaw = includeActivation ? offer.activationFeeBrutto : 0;
    const annualOverheadRaw = annualMarginRaw + annualCommercialRaw + activationRaw;
    const deltaVsBaselineRaw = annualOverheadRaw - baselineMarginPln;

    const estimatedAnnualTotalPln = hasDynBase
      ? Math.round((input.baselineDynamicAnnualPln as number) + deltaVsBaselineRaw)
      : null;
    const savingsVsG11Pln =
      hasG11Base && estimatedAnnualTotalPln !== null
        ? Math.round((input.baselineG11AnnualPln as number) - estimatedAnnualTotalPln)
        : null;

    const link = resolveOfferLink(offer, input.envOverrides);

    return {
      offer,
      annualOverheadRaw,
      annualMarginPln: Math.round(annualMarginRaw),
      annualCommercialFeePln: Math.round(annualCommercialRaw),
      activationPln: Math.round(activationRaw),
      annualSellerOverheadPln: Math.round(annualOverheadRaw),
      deltaVsBaselineDynamicPln: Math.round(deltaVsBaselineRaw),
      estimatedAnnualTotalPln,
      savingsVsG11Pln,
      isCurrentOperator: offer.operatorId === input.operatorId,
      targetUrl: link.targetUrl,
      isPartner: link.isPartner,
    };
  });

  // Sortowanie wyłącznie według realnego kosztu rocznego (bez promowania partnerów).
  computed.sort((a, b) => {
    if (a.annualOverheadRaw !== b.annualOverheadRaw) {
      return a.annualOverheadRaw - b.annualOverheadRaw;
    }
    if (a.offer.commercialFeeMonthlyBrutto !== b.offer.commercialFeeMonthlyBrutto) {
      return a.offer.commercialFeeMonthlyBrutto - b.offer.commercialFeeMonthlyBrutto;
    }
    if (a.offer.marginBruttoKwh !== b.offer.marginBruttoKwh) {
      return a.offer.marginBruttoKwh - b.offer.marginBruttoKwh;
    }
    return a.offer.id.localeCompare(b.offer.id);
  });

  const cheapestOverhead = computed[0]?.annualSellerOverheadPln ?? 0;

  return computed.map((item, idx) => ({
    offer: item.offer,
    rank: idx + 1,
    annualMarginPln: item.annualMarginPln,
    annualCommercialFeePln: item.annualCommercialFeePln,
    activationPln: item.activationPln,
    annualSellerOverheadPln: item.annualSellerOverheadPln,
    deltaVsBaselineDynamicPln: item.deltaVsBaselineDynamicPln,
    diffVsCheapestPln: Math.max(0, item.annualSellerOverheadPln - cheapestOverhead),
    estimatedAnnualTotalPln: item.estimatedAnnualTotalPln,
    savingsVsG11Pln: item.savingsVsG11Pln,
    isCurrentOperator: item.isCurrentOperator,
    targetUrl: item.targetUrl,
    isPartner: item.isPartner,
  }));
}

/**
 * Krótki, uczciwy wniosek dopasowany do lokalnego OSD użytkownika:
 * wyjaśnia, czy w ogóle warto rozważać zmianę sprzedawcy energii na tej samej sieci.
 */
export function buildLocalOfferTakeaway(
  rankedLocal: RankedDynamicOffer[],
  operatorName: string,
): string {
  const localSeller = rankedLocal.find((r) => r.isCurrentOperator);
  const nationalSeller = rankedLocal.find((r) => r.offer.operatorId === null);

  if (!localSeller) {
    return `Poniżej pokazujemy oferty dostępne na kablach ${operatorName} — bez sprzedawców z innych regionów Polski.`;
  }
  if (localSeller.offer.commercialFeeMonthlyBrutto === 0) {
    return `${localSeller.offer.sellerName} nie pobiera opłaty handlowej (0 zł/mies.) — jeśli masz już licznik LZO, nie musisz zmieniać firmy energetycznej.`;
  }
  if (localSeller.offer.commercialFeeMonthlyBrutto >= 20 && nationalSeller) {
    return `Twój lokalny sprzedawca (${localSeller.offer.sellerName}) pobiera ${localSeller.annualCommercialFeePln} zł/rok samej opłaty handlowej. Bez zmiany kabli (${operatorName}) tańszą opcją bywa lokalna taryfa G12w albo sprzedawca ogólnopolski bez abonamentu (${nationalSeller.offer.sellerName}).`;
  }
  return `Opłata handlowa u ${localSeller.offer.sellerName} to ${localSeller.annualCommercialFeePln} zł/rok (e-faktura). Poniżej porównasz ją wyłącznie z ofertą ogólnopolską dostępną na kablach ${operatorName} — bez firm z innych regionów.`;
}
