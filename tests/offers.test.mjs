import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASELINE_DYNAMIC_MARGIN_BRUTTO,
  DYNAMIC_TARIFF_OFFERS,
  buildLocalOfferTakeaway,
  rankDynamicOffers,
  resolveOfferLink,
} from '../src/lib/offers.ts';

test('Offers: katalog 6 sprzedawców ma spójną matematykę marży i poprawne URL-e', () => {
  assert.equal(DYNAMIC_TARIFF_OFFERS.length, 6);
  const ids = new Set(DYNAMIC_TARIFF_OFFERS.map((o) => o.id));
  assert.equal(ids.size, 6);

  for (const offer of DYNAMIC_TARIFF_OFFERS) {
    const expectedBrutto = Number((offer.marginNettoKwh * 1.23).toFixed(4));
    assert.ok(
      Math.abs(offer.marginBruttoKwh - expectedBrutto) <= 0.0002,
      `Niespójna marża brutto dla ${offer.id}: ${offer.marginBruttoKwh} vs ${expectedBrutto}`,
    );
    assert.ok(offer.commercialFeeMonthlyBrutto >= 0);
    assert.ok(offer.activationFeeBrutto >= 0);
    assert.ok(offer.officialUrl.startsWith('https://'));
    assert.match(offer.verifiedAt, /^\d{4}-\d{2}$/);
  }
});

test('Offers: zasada uczciwości — link partnerski nigdy nie podbija pozycji w rankingu', () => {
  const riggedOffers = DYNAMIC_TARIFF_OFFERS.map((offer) =>
    offer.id === 'eon'
      ? { ...offer, partnerUrl: 'https://partner.example.com/eon-ref' }
      : offer,
  );
  const ranked = rankDynamicOffers({
    annualGridKwh: 3000,
    operatorId: 'tauron',
    offers: riggedOffers,
  });

  // Ranking musi być ściśle rosnący po koszcie narzutu rocznego
  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(
      ranked[i - 1].annualSellerOverheadPln <=
        ranked[i].annualSellerOverheadPln,
      'Ranking nie jest posortowany rosnąco po koszcie!',
    );
  }

  const eon = ranked.find((r) => r.offer.id === 'eon');
  assert.ok(eon);
  assert.equal(eon.isPartner, true);
  assert.equal(eon.targetUrl, 'https://partner.example.com/eon-ref');
  assert.equal(eon.rank, 6, 'Najdroższa oferta partnerska musi pozostać ostatnia');
});

test('Offers: pierwszy rok (z aktywacją) vs kolejne lata dla 2 000 kWh/rok', () => {
  const year1 = rankDynamicOffers({
    annualGridKwh: 2000,
    operatorId: 'tauron',
    includeActivationInFirstYear: true,
  });
  const ongoing = rankDynamicOffers({
    annualGridKwh: 2000,
    operatorId: 'tauron',
    includeActivationInFirstYear: false,
  });

  // W 1. roku Tauron (0 zł aktywacji) wygrywa z Pstrykiem (299 zł aktywacji)
  assert.equal(year1[0].offer.id, 'tauron');
  const pstrykY1 = year1.find((r) => r.offer.id === 'pstryk');
  assert.equal(pstrykY1.activationPln, 299);

  // W kolejnych latach Pstryk (niższa marża, 0 zł abonamentu) wygrywa z Tauronem
  assert.equal(ongoing[0].offer.id, 'pstryk');
  assert.equal(ongoing[1].offer.id, 'tauron');

  // Sprzedawcy z wysokim abonamentem (PGE, E.ON) są za ofertami 0 zł
  const pgeIdx = ongoing.findIndex((r) => r.offer.id === 'pge');
  const eonIdx = ongoing.findIndex((r) => r.offer.id === 'eon');
  assert.ok(pgeIdx > 1 && eonIdx === ongoing.length - 1);
});

test('Offers: savingsVsG11Pln maleje monotonicznie wraz ze wzrostem narzutu', () => {
  const kwh = 4000;
  const baselineDyn = 4200;
  const baselineG11 = 4900;
  const ranked = rankDynamicOffers({
    annualGridKwh: kwh,
    operatorId: 'enea',
    baselineDynamicAnnualPln: baselineDyn,
    baselineG11AnnualPln: baselineG11,
  });

  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(ranked[i - 1].savingsVsG11Pln >= ranked[i].savingsVsG11Pln);
    assert.ok(
      ranked[i - 1].estimatedAnnualTotalPln <=
        ranked[i].estimatedAnnualTotalPln,
    );
  }

  // Sprawdzenie wzoru dla Taurona (0 zł abonamentu)
  const tauron = ranked.find((r) => r.offer.id === 'tauron');
  const expectedDelta = Math.round(
    kwh * (tauron.offer.marginBruttoKwh - BASELINE_DYNAMIC_MARGIN_BRUTTO),
  );
  assert.equal(tauron.deltaVsBaselineDynamicPln, expectedDelta);
  assert.equal(tauron.estimatedAnnualTotalPln, baselineDyn + expectedDelta);
  assert.equal(
    tauron.savingsVsG11Pln,
    baselineG11 - (baselineDyn + expectedDelta),
  );
});

test('Offers: resolveOfferLink odrzuca niebezpieczne linki nie-https i akceptuje https', () => {
  const offer = DYNAMIC_TARIFF_OFFERS[0];

  const badHttp = resolveOfferLink(offer, {
    [offer.partnerEnvKey]: 'http://partner.example.com/offer',
  });
  assert.equal(badHttp.isPartner, false);
  assert.equal(badHttp.targetUrl, offer.officialUrl);

  const badJs = resolveOfferLink(offer, {
    [offer.partnerEnvKey]: 'javascript:alert(1)',
  });
  assert.equal(badJs.isPartner, false);
  assert.equal(badJs.targetUrl, offer.officialUrl);

  const goodHttps = resolveOfferLink(offer, {
    [offer.partnerEnvKey]: 'https://partner.example.com/tauron',
  });
  assert.equal(goodHttps.isPartner, true);
  assert.equal(goodHttps.targetUrl, 'https://partner.example.com/tauron');
});

test('Offers: scope=local zwraca wyłącznie lokalnego sprzedawcę OSD + Pstryk i uczciwy wniosek', () => {
  const osds = [
    { id: 'tauron', name: 'Tauron', expectSub: '0 zł/mies.' },
    { id: 'pge', name: 'PGE', expectSub: '325 zł/rok' },
    { id: 'enea', name: 'Enea', expectSub: '120 zł/rok' },
    { id: 'energa', name: 'Energa', expectSub: '120 zł/rok' },
    { id: 'eon', name: 'E.ON', expectSub: '408 zł/rok' },
  ];

  for (const osd of osds) {
    const local = rankDynamicOffers({
      annualGridKwh: 3000,
      operatorId: osd.id,
      scope: 'local',
    });
    assert.equal(local.length, 2, `Nieoczekiwana liczba ofert dla ${osd.id}`);
    const ids = new Set(local.map((r) => r.offer.id));
    assert.ok(ids.has(osd.id), `Brak lokalnego sprzedawcy ${osd.id}`);
    assert.ok(ids.has('pstryk'), `Brak oferty ogólnopolskiej Pstryk dla ${osd.id}`);

    const takeaway = buildLocalOfferTakeaway(local, osd.name);
    assert.ok(takeaway.length > 20);
    assert.ok(
      takeaway.includes(osd.expectSub),
      `Brak oczekiwanego fragmentu "${osd.expectSub}" w: ${takeaway}`,
    );
  }
});
