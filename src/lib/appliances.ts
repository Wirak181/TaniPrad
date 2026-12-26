import type { BillProfile, BillTariffType, HourlyPrice } from './energy';

export type ApplianceGroup = 'baseload' | 'comfort' | 'shiftable';
export type ApplianceRoom =
  | 'kitchen'
  | 'bathroom_laundry'
  | 'living_office'
  | 'heating_water'
  | 'house_garage';
export type ApplianceAgeTier = 'new' | 'mid' | 'old';
export type ApplianceModel =
  | 'annual_24_7'
  | 'cycles_week'
  | 'uses_day'
  | 'hours_day'
  | 'persons_cwu'
  | 'persons_direct'
  | 'ev_km_week';
export type HomeAuditPresetId =
  | 'flat_studio'
  | 'flat_small'
  | 'flat_family'
  | 'house_standard'
  | 'house_heat_ev'
  | 'custom';

export type ApplianceId =
  // Kuchnia (8)
  | 'fridge'
  | 'freezer'
  | 'hob'
  | 'oven'
  | 'dishwasher'
  | 'kettle'
  | 'coffee_maker'
  | 'microwave'
  // Pranie i łazienka (4)
  | 'washer'
  | 'dryer'
  | 'floor_heating_mat'
  | 'vacuum'
  // Salon, biuro i oświetlenie (7)
  | 'lighting'
  | 'standby'
  | 'tv'
  | 'home_office'
  | 'gaming_pc'
  | 'air_purifier'
  | 'aquarium'
  // Ogrzewanie, CWU i klima (6)
  | 'boiler'
  | 'instant_water_heater'
  | 'heat_pump'
  | 'electric_heating'
  | 'space_heater'
  | 'ac'
  // Dom, garaż i ogród (5)
  | 'circulation'
  | 'water_sewage'
  | 'garage_outdoor'
  | 'garden_pool'
  | 'ev';

export interface ApplianceSpec {
  id: ApplianceId;
  name: string;
  room: ApplianceRoom;
  group: ApplianceGroup;
  model: ApplianceModel;
  houseOnly?: boolean;
  loudAtNight?: boolean;
  unitLabel: string;
  defaultUsage: number;
  minUsage: number;
  maxUsage: number;
  stepUsage: number;
  daysPerYear?: number;
  tierValues: Record<ApplianceAgeTier, number>;
  tierLabels: Record<ApplianceAgeTier, string>;
  tierHint: Record<ApplianceAgeTier, string>;
  defaultHourlyWeights: number[];
  shiftWindowHours?: number;
  g11Tip: string;
  keywords: string[];
  refinePriority: number;
  plannerDeviceId?:
    | 'washer'
    | 'dishwasher'
    | 'dryer'
    | 'boiler'
    | 'ac'
    | 'heat_pump'
    | 'ev';
}

export interface ApplianceUserState {
  id: ApplianceId;
  enabled: boolean;
  tier: ApplianceAgeTier;
  usage: number;
  customAnnualKwh?: number;
  portionFactor?: number;
}

export interface HomeSurveyProfile {
  housing: 'studio' | 'flat' | 'house';
  residents: 1 | 2 | 3 | 4 | 5;
  heating: 'district_gas' | 'heat_pump' | 'electric';
  waterHeating: 'non_electric' | 'boiler' | 'instant';
  cooking: 'electric' | 'gas';
  lifestyle?: 'light' | 'standard' | 'heavy';
}

export const DEFAULT_SURVEY_PROFILE: HomeSurveyProfile = {
  housing: 'flat',
  residents: 3,
  heating: 'district_gas',
  waterHeating: 'non_electric',
  cooking: 'electric',
  lifestyle: 'standard',
};

export interface PersistedAuditV2 {
  schemaVersion: 2;
  completedWizard: boolean;
  presetId: HomeAuditPresetId;
  survey: HomeSurveyProfile;
  items: ApplianceUserState[];
  targetBillPln?: number | null;
}

export interface MigratedAuditState {
  state: PersistedAuditV2;
  hasSavedAudit: boolean;
  migratedFromV1: boolean;
}

export interface HiddenCulpritSuggestion {
  id: ApplianceId;
  name: string;
  monthlyHintPln: number;
  reason: string;
}

export interface OverageSuggestion {
  id: ApplianceId;
  name: string;
  action: 'disable' | 'reduce';
  actionLabel: string;
  savingMonthlyPln: number;
  reason: string;
  patch?: Partial<Pick<ApplianceUserState, 'tier' | 'usage'>>;
}

function flatWeights(): number[] {
  return Array.from({ length: 24 }, () => 1);
}

function rangeWeights(active: Array<[number, number]>): number[] {
  const arr = Array.from({ length: 24 }, () => 0);
  for (const [h, w] of active) {
    if (h >= 0 && h < 24) arr[h] = w;
  }
  return arr;
}

export const APPLIANCE_GROUP_META: Record<
  ApplianceGroup,
  { title: string; subtitle: string; colorToken: string }
> = {
  baseload: {
    title: 'Pracują w tle 24/7',
    subtitle: 'Działają całą dobę — oszczędzasz na nowszym sprzęcie i wyłączaniu czuwania.',
    colorToken: 'var(--color-audit-baseload)',
  },
  comfort: {
    title: 'Codzienne użycie',
    subtitle: 'Używane na bieżąco — trudne do przełożenia na inną godzinę.',
    colorToken: 'var(--color-audit-comfort)',
  },
  shiftable: {
    title: 'Do przełożenia na tańsze godziny',
    subtitle: 'Możesz je włączać w tańszych godzinach, by obniżyć rachunek.',
    colorToken: 'var(--color-audit-shiftable)',
  },
};

export const APPLIANCE_ROOM_ORDER: readonly ApplianceRoom[] = [
  'kitchen',
  'bathroom_laundry',
  'living_office',
  'heating_water',
  'house_garage',
];

export const APPLIANCE_ROOM_META: Record<
  ApplianceRoom,
  { title: string; subtitle: string }
> = {
  kitchen: {
    title: 'Kuchnia',
    subtitle: 'Chłodzenie, gotowanie, zmywanie i małe AGD',
  },
  bathroom_laundry: {
    title: 'Pranie i łazienka',
    subtitle: 'Pralka, suszarka, ogrzewanie podłogowe i sprzątanie',
  },
  living_office: {
    title: 'Salon, biuro i oświetlenie',
    subtitle: 'Oświetlenie, RTV, praca zdalna, gaming i powietrze',
  },
  heating_water: {
    title: 'Ogrzewanie, ciepła woda i klima',
    subtitle: 'Bojler, podgrzewacz wody, pompa ciepła i dogrzewanie',
  },
  house_garage: {
    title: 'Dom, garaż i ogród',
    subtitle: 'Pompy pieca, oczyszczalnia, kamery, basen i ładowanie auta',
  },
};

export const APPLIANCE_CATALOG: ApplianceSpec[] = [
  // =========================================================================
  // 1. KUCHNIA (8 urządzeń)
  // =========================================================================
  {
    id: 'fridge',
    name: 'Lodówka z zamrażarką',
    room: 'kitchen',
    group: 'baseload',
    model: 'annual_24_7',
    unitLabel: 'szt. (24/7)',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 2,
    stepUsage: 1,
    tierValues: { new: 125, mid: 210, old: 360 },
    tierLabels: { new: '<5 lat', mid: '5–10 lat', old: '>10 lat' },
    tierHint: {
      new: 'Nowa lub mała chłodziarka, klasa A–C (ok. 125 kWh/rok)',
      mid: 'Klasa D–E / starsza A++ (ok. 210 kWh/rok)',
      old: 'Stara lodówka (>10 lat) lub zużyte uszczelki (ok. 360 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Ustaw +4°C / −18°C, odsuń od kaloryfera i sprawdź szczelność uszczelek.',
    keywords: ['lodowka', 'chlodziarka', 'zamrazalnik', 'kuchnia', 'side by side'],
    refinePriority: 1.15,
  },
  {
    id: 'freezer',
    name: 'Osobna zamrażarka',
    room: 'kitchen',
    group: 'baseload',
    model: 'annual_24_7',
    unitLabel: 'szt. (24/7)',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 2,
    stepUsage: 1,
    tierValues: { new: 115, mid: 200, old: 340 },
    tierLabels: { new: '<5 lat', mid: '5–10 lat', old: '>10 lat' },
    tierHint: {
      new: 'Nowa lub mała szufladowa, klasa A–C (ok. 115 kWh/rok)',
      mid: 'Standardowa klasa D–E / starsza A++ (ok. 200 kWh/rok)',
      old: 'Stara szroniąca (>10 lat, ok. 340 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Szron o grubości 5 mm zwiększa zużycie nawet o 20–30%.',
    keywords: ['zamrazarka', 'skrzyniowa', 'szufladowa', 'piwnica', 'garaz'],
    refinePriority: 1.0,
  },
  {
    id: 'hob',
    name: 'Płyta indukcyjna / ceramiczna',
    room: 'kitchen',
    group: 'comfort',
    model: 'cycles_week',
    unitLabel: 'gotowań/tydz.',
    defaultUsage: 7,
    minUsage: 0.5,
    maxUsage: 21,
    stepUsage: 0.5,
    tierValues: { new: 1.05, mid: 1.25, old: 1.55 },
    tierLabels: { new: 'Indukcja', mid: 'Mieszana', old: 'Ceramiczna' },
    tierHint: {
      new: 'Indukcja ~1,05 kWh/gotowanie (skalowane wg liczby osób)',
      mid: 'Typowe gotowanie ~1,25 kWh',
      old: 'Ceramiczna / żeliwna ~1,55 kWh',
    },
    defaultHourlyWeights: rangeWeights([
      [7, 0.15],
      [12, 0.25],
      [17, 0.3],
      [18, 0.3],
    ]),
    g11Tip: 'Gotowanie pod przykryciem skraca zużycie na płycie nawet o 30%.',
    keywords: ['plyta', 'indukcja', 'indukcyjna', 'kuchenka', 'ceramiczna', 'gotowanie'],
    refinePriority: 1.1,
  },
  {
    id: 'oven',
    name: 'Piekarnik elektryczny',
    room: 'kitchen',
    group: 'comfort',
    model: 'cycles_week',
    unitLabel: 'cykli/tydz.',
    defaultUsage: 2,
    minUsage: 0.25,
    maxUsage: 10,
    stepUsage: 0.25,
    tierValues: { new: 0.9, mid: 1.15, old: 1.5 },
    tierLabels: { new: '<5 lat', mid: '5–10 lat', old: '>10 lat' },
    tierHint: {
      new: 'Nowy piekarnik UE A/A+ (ok. 0,9 kWh/cykl)',
      mid: 'Standard (ok. 1,15 kWh/cykl)',
      old: 'Starszy piekarnik (ok. 1,5 kWh/cykl)',
    },
    defaultHourlyWeights: rangeWeights([
      [12, 0.2],
      [17, 0.35],
      [18, 0.45],
    ]),
    g11Tip: 'Termoobieg pozwala piec 20°C niżej i często bez długiego nagrzewania.',
    keywords: ['piekarnik', 'pieczenie', 'termoobieg', 'prodiż'],
    refinePriority: 0.9,
  },
  {
    id: 'dishwasher',
    name: 'Zmywarka',
    room: 'kitchen',
    group: 'shiftable',
    model: 'cycles_week',
    loudAtNight: false,
    unitLabel: 'cykli/tydz.',
    defaultUsage: 5,
    minUsage: 0.5,
    maxUsage: 14,
    stepUsage: 0.5,
    tierValues: { new: 0.7, mid: 1.0, old: 1.4 },
    tierLabels: { new: 'Nowa / Eko', mid: 'Standard', old: '>10 lat' },
    tierHint: {
      new: 'Nowa, klasa A–C / 45 cm lub program Eko (ok. 0,7 kWh/cykl)',
      mid: 'Typowa zmywarka (ok. 1,0 kWh/cykl)',
      old: 'Stara lub szybkie gorące cykle (ok. 1,4 kWh/cykl)',
    },
    defaultHourlyWeights: rangeWeights([
      [19, 0.5],
      [20, 0.5],
    ]),
    shiftWindowHours: 2,
    g11Tip: 'Program Eko i uruchamianie pełnego załadunku dają największą oszczędność.',
    keywords: ['zmywarka', 'zmywanie', 'naczynia', 'eko'],
    refinePriority: 0.95,
    plannerDeviceId: 'dishwasher',
  },
  {
    id: 'kettle',
    name: 'Czajnik elektryczny',
    room: 'kitchen',
    group: 'comfort',
    model: 'uses_day',
    unitLabel: 'użyć/dzień',
    defaultUsage: 4,
    minUsage: 0.5,
    maxUsage: 12,
    stepUsage: 0.5,
    tierValues: { new: 0.045, mid: 0.09, old: 0.14 },
    tierLabels: { new: '1 kubek', mid: 'Śr. 0,5–0,8 l', old: 'Pełny 1,5 l' },
    tierHint: {
      new: 'Gotujesz tylko 1 kubek (~0,045 kWh)',
      mid: 'Średnio 0,5–0,8 l (~0,09 kWh)',
      old: 'Często pełny czajnik 1,5 l (~0,14 kWh)',
    },
    defaultHourlyWeights: rangeWeights([
      [7, 0.3],
      [8, 0.2],
      [12, 0.15],
      [16, 0.15],
      [19, 0.2],
    ]),
    g11Tip: 'Gotowanie tylko potrzebnej ilości wody i odkamienianie dają realne oszczędności.',
    keywords: ['czajnik', 'herbata', 'woda', 'gotowanie wody'],
    refinePriority: 0.7,
  },
  {
    id: 'coffee_maker',
    name: 'Ekspres do kawy',
    room: 'kitchen',
    group: 'comfort',
    model: 'uses_day',
    unitLabel: 'kaw/dzień',
    defaultUsage: 2,
    minUsage: 0.5,
    maxUsage: 10,
    stepUsage: 0.5,
    tierValues: { new: 0.025, mid: 0.06, old: 0.12 },
    tierLabels: { new: 'Kapsułki', mid: 'Automat', old: 'Kolbowy' },
    tierHint: {
      new: 'Kapsułkowy / przelewowy (~0,025 kWh/kawę)',
      mid: 'Automatyczny z płukaniem (~0,06 kWh/kawę)',
      old: 'Kolbowy z podgrzewaniem filiżanek (~0,12 kWh/kawę)',
    },
    defaultHourlyWeights: rangeWeights([
      [7, 0.3],
      [8, 0.25],
      [9, 0.15],
      [13, 0.15],
      [14, 0.15],
    ]),
    g11Tip: 'Wyłączaj ekspres po zaparzeniu kawy — podtrzymanie grzałki marnuje prąd.',
    keywords: ['ekspres', 'kawa', 'kawowy', 'cisnieniowy', 'kapsulki', 'latte'],
    refinePriority: 0.65,
  },
  {
    id: 'microwave',
    name: 'Mikrofalówka / air fryer',
    room: 'kitchen',
    group: 'comfort',
    model: 'uses_day',
    unitLabel: 'użyć/dzień',
    defaultUsage: 2,
    minUsage: 0.5,
    maxUsage: 8,
    stepUsage: 0.5,
    tierValues: { new: 0.045, mid: 0.16, old: 0.32 },
    tierLabels: { new: 'Mikrofala', mid: 'Oba', old: 'Air fryer' },
    tierHint: {
      new: 'Sama mikrofalówka na 1 porcję (~0,045 kWh/użycie)',
      mid: 'Mikrofalówka + okazjonalny air fryer (~0,16 kWh)',
      old: 'Częsty air fryer / Thermomix (~0,32 kWh/użycie)',
    },
    defaultHourlyWeights: rangeWeights([
      [8, 0.15],
      [13, 0.25],
      [17, 0.25],
      [18, 0.2],
      [19, 0.15],
    ]),
    g11Tip: 'Air fryer do małych porcji jest oszczędniejszy niż rozgrzewanie całego piekarnika.',
    keywords: ['mikrofalowka', 'mikrofala', 'air fryer', 'frytkownica', 'thermomix', 'podgrzewanie'],
    refinePriority: 0.7,
  },

  // =========================================================================
  // 2. PRANIE I ŁAZIENKA (4 urządzenia)
  // =========================================================================
  {
    id: 'washer',
    name: 'Pralka',
    room: 'bathroom_laundry',
    group: 'shiftable',
    model: 'cycles_week',
    loudAtNight: true,
    unitLabel: 'cykli/tydz.',
    defaultUsage: 4,
    minUsage: 0.5,
    maxUsage: 14,
    stepUsage: 0.5,
    tierValues: { new: 0.55, mid: 0.85, old: 1.25 },
    tierLabels: { new: 'Nowa / 40°C', mid: '5–10 lat', old: 'Stara / 60°C' },
    tierHint: {
      new: 'Nowa, klasa A–C lub pranie 30–40°C (ok. 0,55 kWh/cykl)',
      mid: 'Typowa pralka (ok. 0,85 kWh/cykl)',
      old: 'Stara lub częste 60°C (ok. 1,25 kWh/cykl)',
    },
    defaultHourlyWeights: rangeWeights([
      [18, 0.5],
      [19, 0.5],
    ]),
    shiftWindowHours: 2,
    g11Tip: 'Zejście z 60°C na 40°C oszczędza nawet 40–50% energii na jednym praniu.',
    keywords: ['pralka', 'pranie', 'wirowanie', 'lazienka'],
    refinePriority: 0.95,
    plannerDeviceId: 'washer',
  },
  {
    id: 'dryer',
    name: 'Suszarka bębnowa',
    room: 'bathroom_laundry',
    group: 'shiftable',
    model: 'cycles_week',
    loudAtNight: true,
    unitLabel: 'cykli/tydz.',
    defaultUsage: 3,
    minUsage: 0.5,
    maxUsage: 12,
    stepUsage: 0.5,
    tierValues: { new: 1.3, mid: 2.0, old: 3.8 },
    tierLabels: { new: 'Pompa ciepła', mid: 'Starsza z pompą', old: 'Kondensacyjna' },
    tierHint: {
      new: 'Nowoczesna z pompą ciepła (ok. 1,3 kWh/cykl)',
      mid: 'Starsza z pompą ciepła (ok. 2,0 kWh/cykl)',
      old: 'Kondensacyjna bez pompy ciepła (ok. 3,8 kWh/cykl)',
    },
    defaultHourlyWeights: rangeWeights([
      [19, 0.5],
      [20, 0.5],
    ]),
    shiftWindowHours: 2,
    g11Tip: 'Stara suszarka bez pompy ciepła zużywa ponad 2× więcej prądu na cykl.',
    keywords: ['suszarka', 'bebnowa', 'suszenie', 'pralnia', 'pompa ciepla'],
    refinePriority: 1.25,
    plannerDeviceId: 'dryer',
  },
  {
    id: 'floor_heating_mat',
    name: 'Mata grzewcza / podłogówka w łazience',
    room: 'bathroom_laundry',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 180,
    unitLabel: 'godz. dziennie · sezon 180 dni',
    defaultUsage: 4,
    minUsage: 1,
    maxUsage: 12,
    stepUsage: 1,
    tierValues: { new: 0.25, mid: 0.65, old: 1.25 },
    tierLabels: { new: 'Mała ~2–3 m²', mid: 'Śr. 5–7 m²', old: 'Duża+drabinka' },
    tierHint: {
      new: 'Mała łazienka (~0,25 kW śr. po termostacie)',
      mid: 'Średnia łazienka (~0,65 kW śr. po termostacie)',
      old: 'Duża łazienka lub grzałka drabinki (~1,25 kW śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [6, 0.2],
      [7, 0.2],
      [8, 0.1],
      [19, 0.15],
      [20, 0.15],
      [21, 0.15],
      [22, 0.05],
    ]),
    g11Tip: 'Ustaw harmonogram termostatu tylko na poranki i wieczory — nie grzej przez całą dobę.',
    keywords: ['mata', 'podlogowka', 'ogrzewanie podlogowe', 'drabinka', 'grzalka lazienkowa', 'lazienka'],
    refinePriority: 1.2,
  },
  {
    id: 'vacuum',
    name: 'Odkurzacz / robot sprzątający',
    room: 'bathroom_laundry',
    group: 'comfort',
    model: 'annual_24_7',
    unitLabel: 'zestaw',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 2,
    stepUsage: 1,
    tierValues: { new: 20, mid: 45, old: 90 },
    tierLabels: { new: 'Klasyczny / pion.', mid: 'Robot z bazą', old: 'Oba / duży' },
    tierHint: {
      new: 'Klasyczny odkurzacz lub pionowy (ok. 20 kWh/rok)',
      mid: 'Robot sprzątający z bazą ładującą 24/7 (ok. 45 kWh/rok)',
      old: 'Odkurzacz klasyczny + robot w dużym domu (ok. 90 kWh/rok)',
    },
    defaultHourlyWeights: rangeWeights([
      [10, 0.25],
      [11, 0.25],
      [17, 0.25],
      [18, 0.25],
    ]),
    g11Tip: 'Odkurzacz zużywa zaskakująco mało w skali roku — większy wpływ ma czystość filtra.',
    keywords: ['odkurzacz', 'robot', 'roomba', 'roborock', 'sprzatanie', 'pionowy'],
    refinePriority: 0.4,
  },

  // =========================================================================
  // 3. SALON, BIURO I OŚWIETLENIE (7 urządzeń)
  // =========================================================================
  {
    id: 'lighting',
    name: 'Oświetlenie mieszkania / domu',
    room: 'living_office',
    group: 'comfort',
    model: 'annual_24_7',
    unitLabel: 'pokoi/stref',
    defaultUsage: 4,
    minUsage: 1,
    maxUsage: 8,
    stepUsage: 1,
    tierValues: { new: 35, mid: 80, old: 165 },
    tierLabels: { new: '100% LED', mid: 'Mieszane', old: 'Halogeny' },
    tierHint: {
      new: 'Wszystkie żarówki LED (ok. 35 kWh/strefę/rok)',
      mid: 'LED + starsze świetlówki (ok. 80 kWh/strefę/rok)',
      old: 'Halogeny lub żarówki tradycyjne (ok. 165 kWh/strefę/rok)',
    },
    defaultHourlyWeights: rangeWeights([
      [6, 0.08],
      [7, 0.07],
      [17, 0.15],
      [18, 0.2],
      [19, 0.2],
      [20, 0.18],
      [21, 0.08],
      [22, 0.04],
    ]),
    g11Tip: 'Wymiana halogenów na LED w najczęściej używanych pokojach zwraca się w kilka miesięcy.',
    keywords: ['oswietlenie', 'swiatlo', 'lampy', 'zarowki', 'led', 'halogeny'],
    refinePriority: 0.9,
  },
  {
    id: 'standby',
    name: 'Router, dekoder i tryb czuwania',
    room: 'living_office',
    group: 'baseload',
    model: 'annual_24_7',
    unitLabel: 'poziom domu',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 1,
    stepUsage: 1,
    tierValues: { new: 75, mid: 180, old: 360 },
    tierLabels: { new: 'Niski ~9 W', mid: 'Średni ~21 W', old: 'Wysoki ~41 W' },
    tierHint: {
      new: 'Sam router i okresowe ładowarki (ok. 75 kWh/rok)',
      mid: 'Router, dekoder TV, zasilacze (ok. 180 kWh/rok)',
      old: 'Dużo urządzeń w czuwaniu lub serwer NAS (ok. 360 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Listwa z wyłącznikiem dla RTV/biura potrafi zdjąć 100–200 zł rocznie.',
    keywords: ['router', 'wifi', 'dekoder', 'standby', 'czuwanie', 'modem', 'nas', 'serwer'],
    refinePriority: 0.95,
  },
  {
    id: 'tv',
    name: 'Telewizor(y)',
    room: 'living_office',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 365,
    unitLabel: 'godz./dzień',
    defaultUsage: 3,
    minUsage: 0.5,
    maxUsage: 14,
    stepUsage: 0.5,
    tierValues: { new: 0.055, mid: 0.11, old: 0.22 },
    tierLabels: { new: 'LED ≤50"', mid: '55–65" OLED', old: 'Stary / 2 TV' },
    tierHint: {
      new: 'Nowy LED do 50 cali (~55 W śr.)',
      mid: 'Duży LED/OLED 55–65" (~110 W śr.)',
      old: 'Stary LCD/plazma lub 2 telewizory (~220 W śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [17, 0.1],
      [18, 0.2],
      [19, 0.25],
      [20, 0.25],
      [21, 0.15],
      [22, 0.05],
    ]),
    g11Tip: 'Obniżenie jasności ekranu i wyłączenie trybu HDR w dzień zmniejsza pobór o 20–30%.',
    keywords: ['tv', 'telewizor', 'oled', 'plazma', 'ekran', 'salon'],
    refinePriority: 0.75,
  },
  {
    id: 'home_office',
    name: 'Laptop i praca zdalna',
    room: 'living_office',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 260,
    unitLabel: 'godz./d rob.',
    defaultUsage: 6,
    minUsage: 1,
    maxUsage: 12,
    stepUsage: 1,
    tierValues: { new: 0.025, mid: 0.06, old: 0.14 },
    tierLabels: { new: 'Sam laptop', mid: '+ monitor', old: '2 stanowiska' },
    tierHint: {
      new: 'Sam laptop (~25 W śr.)',
      mid: 'Laptop + 1–2 monitory LED (~60 W śr.)',
      old: '2 stanowiska lub stacja robocza (~140 W śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [8, 0.12],
      [9, 0.13],
      [10, 0.13],
      [11, 0.12],
      [12, 0.12],
      [13, 0.13],
      [14, 0.13],
      [15, 0.12],
    ]),
    g11Tip: 'Praca w godz. 08–16 naturalnie pokrywa się z produkcją fotowoltaiki.',
    keywords: ['laptop', 'praca zdalna', 'home office', 'biuro', 'monitor', 'komputer'],
    refinePriority: 0.65,
  },
  {
    id: 'gaming_pc',
    name: 'Komputer gamingowy / konsola',
    room: 'living_office',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 365,
    unitLabel: 'godz./dzień',
    defaultUsage: 2,
    minUsage: 0.5,
    maxUsage: 12,
    stepUsage: 0.5,
    tierValues: { new: 0.16, mid: 0.32, old: 0.5 },
    tierLabels: { new: 'Konsola / PC', mid: 'PC gaming', old: 'Mocny RTX' },
    tierHint: {
      new: 'Konsola PS5/Xbox lub biurowy PC (~160 W śr.)',
      mid: 'PC gaming + monitor (~320 W śr.)',
      old: 'Mocny PC RTX / 2 stanowiska (~500 W śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [16, 0.1],
      [17, 0.15],
      [18, 0.15],
      [19, 0.2],
      [20, 0.2],
      [21, 0.15],
      [22, 0.05],
    ]),
    g11Tip: 'Przy 5–6 godz./dzień mocny PC potrafi kosztować ponad 1 000 zł rocznie.',
    keywords: ['pc', 'komputer', 'stacjonarny', 'gaming', 'konsola', 'ps5', 'xbox', 'karta graficzna', 'gry'],
    refinePriority: 1.15,
  },
  {
    id: 'air_purifier',
    name: 'Oczyszczacz lub osuszacz powietrza',
    room: 'living_office',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 180,
    unitLabel: 'godz. dziennie · sezon 180 dni',
    defaultUsage: 8,
    minUsage: 1,
    maxUsage: 24,
    stepUsage: 1,
    tierValues: { new: 0.012, mid: 0.055, old: 0.32 },
    tierLabels: { new: 'Oczyszczacz', mid: '2 szt./nawilż.', old: 'Osuszacz' },
    tierHint: {
      new: 'Nowy, cichy oczyszczacz w trybie auto (~12 W)',
      mid: '2 oczyszczacze lub nawilżacz (~55 W śr.)',
      old: 'Osuszacz kondensacyjny (~320 W śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [8, 0.07],
      [9, 0.07],
      [10, 0.07],
      [11, 0.07],
      [12, 0.07],
      [13, 0.07],
      [14, 0.07],
      [15, 0.07],
      [16, 0.07],
      [17, 0.07],
      [18, 0.07],
      [19, 0.07],
      [20, 0.07],
      [21, 0.09],
    ]),
    g11Tip: 'Tryb nocny lub auto w oczyszczaczu pobiera 2–3× mniej prądu niż ciągły max.',
    keywords: ['oczyszczacz', 'osuszacz', 'nawilzacz', 'powietrze', 'smog', 'wilgoc'],
    refinePriority: 0.75,
  },
  {
    id: 'aquarium',
    name: 'Akwarium lub terrarium',
    room: 'living_office',
    group: 'baseload',
    model: 'annual_24_7',
    unitLabel: 'szt. (24/7)',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 2,
    stepUsage: 1,
    tierValues: { new: 160, mid: 420, old: 950 },
    tierLabels: { new: 'Małe <80 l', mid: '100–200 l', old: 'Duże/morskie' },
    tierHint: {
      new: 'Małe z oświetleniem LED (~160 kWh/rok)',
      mid: 'Średnie z grzałką i filtrem (~420 kWh/rok)',
      old: 'Duże / morskie / terrarium z grzaniem (~950 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Pokrywa akwarium ogranicza parowanie i straty ciepła z grzałki.',
    keywords: ['akwarium', 'terrarium', 'rybki', 'grzalka', 'filtr'],
    refinePriority: 0.9,
  },

  // =========================================================================
  // 4. OGRZEWANIE, CIEPŁA WODA I KLIMA (6 urządzeń)
  // =========================================================================
  {
    id: 'boiler',
    name: 'Bojler elektryczny (zbiornik ciepłej wody)',
    room: 'heating_water',
    group: 'shiftable',
    model: 'persons_cwu',
    loudAtNight: false,
    unitLabel: 'domowników',
    defaultUsage: 2,
    minUsage: 1,
    maxUsage: 6,
    stepUsage: 1,
    tierValues: { new: 260, mid: 365, old: 520 },
    tierLabels: { new: '<5 lat', mid: '5–10 lat', old: '>10 lat' },
    tierHint: {
      new: 'Dobra izolacja, straty ~260 kWh/rok',
      mid: 'Standardowa izolacja, straty ~365 kWh/rok',
      old: 'Słabsza izolacja / kamień, straty ~520 kWh/rok',
    },
    defaultHourlyWeights: rangeWeights([
      [17, 0.35],
      [18, 0.35],
      [19, 0.3],
    ]),
    shiftWindowHours: 3,
    g11Tip: 'Obniżenie temperatury z 65°C na 55°C (z cyklem anty-Legionella) zmniejsza straty.',
    keywords: ['bojler', 'cwu', 'ciepla woda', 'zbiornik', 'terma', 'podgrzewacz pojemnosciowy'],
    refinePriority: 1.45,
    plannerDeviceId: 'boiler',
  },
  {
    id: 'instant_water_heater',
    name: 'Przepływowy podgrzewacz wody',
    room: 'heating_water',
    group: 'comfort',
    model: 'persons_direct',
    unitLabel: 'domowników',
    defaultUsage: 2,
    minUsage: 1,
    maxUsage: 6,
    stepUsage: 1,
    tierValues: { new: 220, mid: 720, old: 950 },
    tierLabels: { new: 'Umywalka', mid: 'Prysznic', old: 'Wanna 21 kW' },
    tierHint: {
      new: 'Tylko umywalka/zlew 3,5–5,5 kW (~220 kWh/os./rok)',
      mid: 'Prysznic 12–18 kW (~720 kWh/os./rok)',
      old: 'Wanna / 21–24 kW (~950 kWh/os./rok)',
    },
    defaultHourlyWeights: rangeWeights([
      [6, 0.15],
      [7, 0.2],
      [19, 0.2],
      [20, 0.25],
      [21, 0.2],
    ]),
    g11Tip: 'Perlator oszczędnościowy i krótszy prysznic bezpośrednio tną zużycie wody i prądu.',
    keywords: ['przeplywowy', 'podgrzewacz', 'terma', 'ciepla woda', 'prysznic', 'kospel'],
    refinePriority: 1.4,
  },
  {
    id: 'heat_pump',
    name: 'Pompa ciepła (ogrzewanie i ciepła woda)',
    room: 'heating_water',
    group: 'shiftable',
    model: 'annual_24_7',
    houseOnly: true,
    loudAtNight: false,
    unitLabel: 'm² domu',
    defaultUsage: 140,
    minUsage: 60,
    maxUsage: 260,
    stepUsage: 10,
    tierValues: { new: 25, mid: 34, old: 48 },
    tierLabels: { new: 'Nowy dom', mid: 'Średni dom', old: 'Starszy dom' },
    tierHint: {
      new: 'Dobrze ocieplony dom (~25 kWh/m²/rok z CWU)',
      mid: 'Typowy dom (~34 kWh/m²/rok z CWU)',
      old: 'Starszy lub słabiej ocieplony budynek (~48 kWh/m²/rok)',
    },
    defaultHourlyWeights: rangeWeights([
      [6, 0.12],
      [7, 0.12],
      [17, 0.19],
      [18, 0.2],
      [19, 0.2],
      [20, 0.17],
    ]),
    shiftWindowHours: 3,
    g11Tip: 'W domu z pompą ciepła prawie zawsze warto porównać taryfę G12w i dynamiczną.',
    keywords: ['pompa ciepla', 'ogrzewanie', 'pc', 'co', 'bufor'],
    refinePriority: 1.6,
    plannerDeviceId: 'heat_pump',
  },
  {
    id: 'electric_heating',
    name: 'Ogrzewanie elektryczne główne',
    room: 'heating_water',
    group: 'shiftable',
    model: 'annual_24_7',
    loudAtNight: false,
    unitLabel: 'm² lokalu',
    defaultUsage: 50,
    minUsage: 20,
    maxUsage: 160,
    stepUsage: 10,
    tierValues: { new: 60, mid: 90, old: 125 },
    tierLabels: { new: 'Dobrze ociepl.', mid: 'Średnia izol.', old: 'Kamienica' },
    tierHint: {
      new: 'Nowe budownictwo / dobra izolacja (~60 kWh/m²/rok)',
      mid: 'Typowe mieszkanie lub dom (~90 kWh/m²/rok)',
      old: 'Kamienica / starszy budynek bez ocieplenia (~125 kWh/m²/rok)',
    },
    defaultHourlyWeights: rangeWeights([
      [6, 0.12],
      [7, 0.12],
      [17, 0.19],
      [18, 0.2],
      [19, 0.2],
      [20, 0.17],
    ]),
    shiftWindowHours: 4,
    g11Tip: 'Przy piecach akumulacyjnych lub kotle elektrycznym taryfa G12/G12w jest niemal obowiązkowa.',
    keywords: ['ogrzewanie elektryczne', 'piec akumulacyjny', 'kociol elektryczny', 'folie grzewcze', 'grzejniki', 'kamienica'],
    refinePriority: 1.65,
  },
  {
    id: 'space_heater',
    name: 'Grzejnik elektryczny / farelka',
    room: 'heating_water',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 90,
    unitLabel: 'godz. dziennie · sezon 90 dni',
    defaultUsage: 2,
    minUsage: 1,
    maxUsage: 10,
    stepUsage: 1,
    tierValues: { new: 1.0, mid: 1.5, old: 2.0 },
    tierLabels: { new: '1 000 W', mid: '1 500 W', old: '2 000 W' },
    tierHint: {
      new: 'Dogrzewanie małego pokoju (~1,0 kW śr.)',
      mid: 'Średni grzejnik (~1,5 kW śr.)',
      old: 'Pełna moc 2 kW (~2,0 kW śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [7, 0.2],
      [18, 0.25],
      [19, 0.25],
      [20, 0.2],
      [21, 0.1],
    ]),
    g11Tip: 'To najdroższe źródło ciepła w domu — każda godzina to ok. 1,2–2,5 zł.',
    keywords: ['farelka', 'grzejnik', 'olejowy', 'konwektor', 'termowentylator', 'dogrzewanie', 'piecyk'],
    refinePriority: 1.15,
  },
  {
    id: 'ac',
    name: 'Klimatyzacja (lato / dogrzewanie)',
    room: 'heating_water',
    group: 'comfort',
    model: 'hours_day',
    daysPerYear: 90,
    unitLabel: 'godz. dziennie · sezon 90 dni',
    defaultUsage: 3,
    minUsage: 1,
    maxUsage: 12,
    stepUsage: 1,
    tierValues: { new: 0.45, mid: 0.75, old: 1.1 },
    tierLabels: { new: 'Inwerter', mid: 'Standard', old: 'Przenośna' },
    tierHint: {
      new: 'Sprawny split inwerter (~0,45 kW śr.)',
      mid: 'Typowy split (~0,75 kW śr.)',
      old: 'Starszy lub przenośny (~1,10 kW śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [12, 0.2],
      [13, 0.25],
      [14, 0.25],
      [15, 0.2],
      [16, 0.1],
    ]),
    g11Tip: 'Chłodzenie do 24°C zamiast 20°C i zasłonięcie rolet mocno tną zużycie.',
    keywords: ['klima', 'klimatyzacja', 'klimatyzator', 'chlodzenie', 'split'],
    refinePriority: 1.0,
    plannerDeviceId: 'ac',
  },

  // =========================================================================
  // 5. DOM, GARAŻ I OGRÓD (5 urządzeń — houseOnly)
  // =========================================================================
  {
    id: 'circulation',
    name: 'Kocioł, pompy grzewcze i rekuperacja',
    room: 'house_garage',
    group: 'baseload',
    model: 'annual_24_7',
    houseOnly: true,
    unitLabel: 'zestaw domu',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 1,
    stepUsage: 1,
    tierValues: { new: 220, mid: 420, old: 680 },
    tierLabels: { new: 'Nowe elektr.', mid: 'Standard', old: 'Stare 3-bieg.' },
    tierHint: {
      new: 'Energooszczędne pompy elektroniczne (ok. 220 kWh/rok)',
      mid: 'Typowy zestaw ogrzewania i wentylacji (ok. 420 kWh/rok)',
      old: 'Stare pompy biegowe / podajnik pelletu (~680 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Wymiana starej pompy CO na elektroniczną zwykle zwraca się w 2–3 sezony.',
    keywords: ['pompy co', 'rekuperacja', 'rekuperator', 'pellet', 'piec', 'kociol gazowy', 'kotlownia'],
    refinePriority: 1.0,
  },
  {
    id: 'water_sewage',
    name: 'Hydrofor (studnia) i oczyszczalnia',
    room: 'house_garage',
    group: 'baseload',
    model: 'annual_24_7',
    houseOnly: true,
    unitLabel: 'zestaw',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 1,
    stepUsage: 1,
    tierValues: { new: 180, mid: 450, old: 780 },
    tierLabels: { new: 'Hydrofor', mid: 'Oczyszczal.', old: 'Oba 24/7' },
    tierHint: {
      new: 'Sama pompa głębinowa / hydrofor (~180 kWh/rok)',
      mid: 'Przydomowa oczyszczalnia z dmuchawą (~450 kWh/rok)',
      old: 'Oczyszczalnia + hydrofor 24/7 (~780 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Sprawdź stan membran i dyfuzorów — zapchany filtr obciąża dmuchawę całą dobę.',
    keywords: ['hydrofor', 'studnia', 'oczyszczalnia', 'szambo', 'pompa wody', 'dmuchawa'],
    refinePriority: 1.05,
  },
  {
    id: 'garage_outdoor',
    name: 'Brama, kamery i oświetlenie ogrodu',
    room: 'house_garage',
    group: 'baseload',
    model: 'annual_24_7',
    houseOnly: true,
    unitLabel: 'posesja',
    defaultUsage: 1,
    minUsage: 1,
    maxUsage: 1,
    stepUsage: 1,
    tierValues: { new: 160, mid: 340, old: 650 },
    tierLabels: { new: 'Brama + LED', mid: '+ kamery', old: 'Duża posesja' },
    tierHint: {
      new: 'Napęd bramy i lampy LED z czujnikiem (ok. 160 kWh/rok)',
      mid: 'Brama i kamery z rejestratorem 24/7 (ok. 340 kWh/rok)',
      old: 'Duża posesja, halogeny, alarmy (~650 kWh/rok)',
    },
    defaultHourlyWeights: flatWeights(),
    g11Tip: 'Czujniki ruchu zamiast lamp świecących całą noc tną koszt o 60–80%.',
    keywords: ['brama', 'monitoring', 'cctv', 'kamery', 'ogrod', 'garaz', 'alarm'],
    refinePriority: 0.75,
  },
  {
    id: 'garden_pool',
    name: 'Pompa basenowa / jacuzzi / nawadnianie',
    room: 'house_garage',
    group: 'shiftable',
    model: 'hours_day',
    daysPerYear: 90,
    houseOnly: true,
    unitLabel: 'godz. dziennie · sezon 90 dni',
    defaultUsage: 4,
    minUsage: 1,
    maxUsage: 12,
    stepUsage: 1,
    tierValues: { new: 0.35, mid: 0.65, old: 2.8 },
    tierLabels: { new: 'Nawadnianie', mid: 'Filtr basen', old: 'Jacuzzi' },
    tierHint: {
      new: 'Nawadnianie ogrodu / mały filtr (~0,35 kW śr.)',
      mid: 'Basen z pompą piaskową (~0,65 kW śr.)',
      old: 'Jacuzzi lub podgrzewanie basenu (~2,8 kW śr.)',
    },
    defaultHourlyWeights: rangeWeights([
      [11, 0.15],
      [12, 0.2],
      [13, 0.2],
      [14, 0.2],
      [15, 0.15],
      [16, 0.1],
    ]),
    shiftWindowHours: 4,
    g11Tip: 'Filtracja basenu w słoneczne południe świetnie zużywa nadwyżki z fotowoltaiki.',
    keywords: ['basen', 'jacuzzi', 'pompa basenowa', 'nawadnianie', 'ogrod', 'zraszacze'],
    refinePriority: 1.0,
  },
  {
    id: 'ev',
    name: 'Ładowanie auta elektrycznego / hybrydy',
    room: 'house_garage',
    group: 'shiftable',
    model: 'ev_km_week',
    houseOnly: true,
    loudAtNight: false,
    unitLabel: 'km/tydz.',
    defaultUsage: 250,
    minUsage: 50,
    maxUsage: 1000,
    stepUsage: 50,
    tierValues: { new: 0.16, mid: 0.19, old: 0.23 },
    tierLabels: { new: 'Kompakt EV', mid: 'SUV / śred.', old: 'Duże / zima' },
    tierHint: {
      new: '~16 kWh / 100 km z licznika',
      mid: 'ok. 19 kWh / 100 km (ze stratami ładowania)',
      old: '~23 kWh / 100 km z licznika',
    },
    defaultHourlyWeights: rangeWeights([
      [18, 0.25],
      [19, 0.25],
      [20, 0.25],
      [21, 0.25],
    ]),
    shiftWindowHours: 4,
    g11Tip: 'Przy aucie EV ładowanie w taniej strefie G12/G12w lub dynamicznej daje największy zysk.',
    keywords: ['ev', 'auto', 'samochod elektryczny', 'wallbox', 'ladowarka', 'phev', 'tesla', 'garaz'],
    refinePriority: 1.6,
    plannerDeviceId: 'ev',
  },
];

export const APPLIANCE_MAP: Record<ApplianceId, ApplianceSpec> =
  APPLIANCE_CATALOG.reduce(
    (acc, spec) => {
      acc[spec.id] = spec;
      return acc;
    },
    {} as Record<ApplianceId, ApplianceSpec>,
  );

/** Normalizacja polskich znaków diakrytycznych — ł/Ł jawnie przed NFD! */
export function normalizePl(input: string): string {
  return input
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Wyszukiwarka po nazwie, synonimach potocznych i nazwie pomieszczenia. */
export function searchAppliances(
  query: string,
  includeHouseOnly = true,
): ApplianceSpec[] {
  const q = normalizePl(query);
  if (!q) {
    return includeHouseOnly
      ? APPLIANCE_CATALOG
      : APPLIANCE_CATALOG.filter((s) => !s.houseOnly);
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  return APPLIANCE_CATALOG.filter((spec) => {
    const roomTitle = APPLIANCE_ROOM_META[spec.room].title;
    const haystack = normalizePl(
      `${spec.name} ${spec.keywords.join(' ')} ${roomTitle}`,
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}

const SURVEY_CONTROLLED_IDS = new Set<ApplianceId>([
  'heat_pump',
  'electric_heating',
  'circulation',
  'boiler',
  'instant_water_heater',
  'hob',
]);

const RESIDENT_SCALED_IDS = new Set<ApplianceId>([
  'washer',
  'dishwasher',
  'dryer',
  'hob',
  'oven',
  'kettle',
  'coffee_maker',
  'lighting',
  'boiler',
  'instant_water_heater',
]);

/**
 * Buduje realistyczny inwentarz z odpowiedzi Kroku 1 ankiety.
 * Zapewnia wzajemne wykluczanie źródeł ciepła i wody (zero podwójnego liczenia).
 * Przy podaniu previousItems i previousProfile wykonuje aktualizację różnicową,
 * aby nie kasować ręcznych wyborów użytkownika z Kroku 2.
 */
export function buildInventoryFromSurvey(
  profile: HomeSurveyProfile,
  previousItems?: ApplianceUserState[],
  previousProfile?: HomeSurveyProfile,
): ApplianceUserState[] {
  const prevMap = new Map<ApplianceId, ApplianceUserState>();
  if (previousItems) {
    for (const item of previousItems) prevMap.set(item.id, item);
  }
  const hasPrevSurvey = Boolean(previousItems && previousProfile);
  const residentsChanged = !hasPrevSurvey || previousProfile!.residents !== profile.residents;
  const housingChanged = !hasPrevSurvey || previousProfile!.housing !== profile.housing;
  const heatingChanged = !hasPrevSurvey || previousProfile!.heating !== profile.heating;
  const waterChanged = !hasPrevSurvey || previousProfile!.waterHeating !== profile.waterHeating;
  const cookingChanged = !hasPrevSurvey || previousProfile!.cooking !== profile.cooking;
  const lifestyle = profile.lifestyle ?? 'standard';
  const prevLifestyle = previousProfile?.lifestyle ?? 'standard';
  const lifestyleChanged = !hasPrevSurvey || prevLifestyle !== lifestyle;

  const r = profile.residents;
  const isStudio = profile.housing === 'studio';
  const isHouse = profile.housing === 'house';
  const hobPortionFactor = r <= 1 ? 0.55 : r === 2 ? 0.8 : r === 3 ? 1.0 : 1.2;

  const washerCycles =
    r <= 1
      ? lifestyle === 'light'
        ? 0.5
        : 1
      : r === 2
        ? 2.5
        : r === 3
          ? 4
          : r === 4
            ? 5
            : 7;
  const dishCycles = r <= 1 ? 1.5 : r === 2 ? 3.5 : r === 3 ? 5 : r === 4 ? 6 : 8;
  const dryerCycles = r <= 1 ? 0.5 : r === 2 ? 2 : r === 3 ? 3 : r === 4 ? 4 : 5;
  const hobCycles =
    r <= 1
      ? lifestyle === 'light'
        ? 2
        : lifestyle === 'heavy'
          ? 5
          : 3
      : r === 2
        ? lifestyle === 'light'
          ? 3
          : lifestyle === 'heavy'
            ? 7
            : 5
        : r === 3
          ? 7
          : r === 4
            ? 8
            : 10;
  const ovenCycles = r <= 1 ? 0.5 : r === 2 ? 1 : 2;
  const kettleUses =
    r <= 1
      ? lifestyle === 'light'
        ? 1.5
        : 2
      : r === 2
        ? 3
        : r === 3
          ? 4
          : r === 4
            ? 5
            : 6;
  const coffeeUses = r <= 1 ? 1 : r === 2 ? 2 : 3;
  const lightZones = isHouse
    ? Math.min(8, r + 3)
    : isStudio
      ? 1
      : Math.min(5, Math.max(1, r));
  const standbyTier: ApplianceAgeTier =
    isStudio || r <= 1 ? 'new' : r <= 4 ? 'mid' : 'old';

  const enabledDefaults = new Set<ApplianceId>([
    'fridge',
    'standby',
    'lighting',
    'kettle',
    'washer',
  ]);

  if (r >= 2 || lifestyle === 'heavy') {
    enabledDefaults.add('tv');
    enabledDefaults.add('oven');
  }
  if (lifestyle === 'heavy') {
    enabledDefaults.add('home_office');
  }
  if (r >= 2 && !isStudio) {
    enabledDefaults.add('dishwasher');
    enabledDefaults.add('coffee_maker');
  }
  if (r >= 3 && !isStudio) {
    enabledDefaults.add('dryer');
    enabledDefaults.add('microwave');
  }
  if (profile.cooking === 'electric') {
    enabledDefaults.add('hob');
  }
  if (isHouse) {
    enabledDefaults.add('freezer');
    enabledDefaults.add('garage_outdoor');
    if (profile.heating === 'district_gas') {
      enabledDefaults.add('circulation');
    }
  }
  if (profile.heating === 'heat_pump') {
    enabledDefaults.add('heat_pump');
  } else if (profile.heating === 'electric') {
    enabledDefaults.add('electric_heating');
  }
  if (profile.heating !== 'heat_pump') {
    if (profile.waterHeating === 'boiler') enabledDefaults.add('boiler');
    if (profile.waterHeating === 'instant') {
      enabledDefaults.add('instant_water_heater');
    }
  }

  return APPLIANCE_CATALOG.map((spec) => {
    const prev = prevMap.get(spec.id);
    let enabled = hasPrevSurvey && prev ? prev.enabled : enabledDefaults.has(spec.id);

    if (hasPrevSurvey) {
      if (heatingChanged && (spec.id === 'heat_pump' || spec.id === 'electric_heating' || spec.id === 'circulation')) {
        enabled = enabledDefaults.has(spec.id);
      }
      if ((waterChanged || heatingChanged) && (spec.id === 'boiler' || spec.id === 'instant_water_heater')) {
        enabled = enabledDefaults.has(spec.id);
      }
      if (cookingChanged && spec.id === 'hob') {
        enabled = enabledDefaults.has(spec.id);
      }
      if (housingChanged && (spec.id === 'freezer' || spec.id === 'garage_outdoor')) {
        enabled = enabledDefaults.has(spec.id);
      }
      if (housingChanged && spec.id === 'circulation' && profile.heating === 'district_gas') {
        enabled = isHouse;
      }
      if (lifestyleChanged && (spec.id === 'home_office' || spec.id === 'tv' || spec.id === 'oven')) {
        enabled = enabledDefaults.has(spec.id);
      }
      if (!SURVEY_CONTROLLED_IDS.has(spec.id) && prev && !housingChanged && !lifestyleChanged) {
        enabled = prev.enabled;
      }
    }

    // Wzajemne wykluczenia źródeł ciepła / CWU (zero podwójnego liczenia).
    // Wyjątek: świadomie wybrana pompa ciepła w mieszkaniu NIE może zostać wyzerowana przez houseOnly.
    if (!isHouse && spec.houseOnly && !(spec.id === 'heat_pump' && profile.heating === 'heat_pump')) {
      enabled = false;
    }
    if (profile.heating === 'heat_pump') {
      if (
        spec.id === 'boiler' ||
        spec.id === 'instant_water_heater' ||
        spec.id === 'electric_heating' ||
        spec.id === 'circulation'
      ) {
        enabled = false;
      }
    }
    if (profile.waterHeating === 'boiler' && spec.id === 'instant_water_heater') {
      enabled = false;
    }
    if (profile.waterHeating === 'instant' && spec.id === 'boiler') {
      enabled = false;
    }
    if (profile.cooking === 'gas' && spec.id === 'hob') {
      enabled = false;
    }

    let usage = prev?.usage ?? spec.defaultUsage;
    let tier: ApplianceAgeTier = prev?.tier ?? 'mid';
    const shouldScaleUsage =
      !hasPrevSurvey ||
      ((residentsChanged || lifestyleChanged) && prev?.customAnnualKwh === undefined) ||
      (housingChanged && spec.id === 'lighting' && prev?.customAnnualKwh === undefined);

    if (shouldScaleUsage && (!hasPrevSurvey || RESIDENT_SCALED_IDS.has(spec.id))) {
      switch (spec.id) {
        case 'washer':
          usage = washerCycles;
          break;
        case 'dishwasher':
          usage = dishCycles;
          break;
        case 'dryer':
          usage = dryerCycles;
          tier = prev?.tier ?? 'new';
          break;
        case 'hob':
          usage = hobCycles;
          tier = prev?.tier ?? 'new';
          break;
        case 'oven':
          usage = ovenCycles;
          break;
        case 'kettle':
          usage = kettleUses;
          break;
        case 'coffee_maker':
          usage = coffeeUses;
          break;
        case 'lighting':
          usage = lightZones;
          tier = prev?.tier ?? 'new';
          break;
        case 'boiler':
        case 'instant_water_heater':
          usage = r;
          break;
      }
    }

    if (
      (spec.id === 'heat_pump' || spec.id === 'electric_heating') &&
      (!hasPrevSurvey || (housingChanged && prev?.customAnnualKwh === undefined))
    ) {
      usage =
        spec.id === 'heat_pump'
          ? isStudio
            ? 60
            : isHouse
              ? 140
              : 70
          : isStudio
            ? 30
            : isHouse
              ? 110
              : 50;
    }

    if (!hasPrevSurvey) {
      if (spec.id === 'standby') tier = prev?.tier ?? standbyTier;
      if (spec.id === 'electric_heating') tier = prev?.tier ?? (isHouse ? 'mid' : 'new');
      if (spec.id === 'garage_outdoor') tier = prev?.tier ?? 'new';
      if (isStudio || r <= 1) {
        if (
          spec.id === 'fridge' ||
          spec.id === 'washer' ||
          spec.id === 'kettle' ||
          spec.id === 'tv' ||
          spec.id === 'oven'
        ) {
          tier = 'new';
        }
      }
    }

    const preserveCustom =
      prev && enabled && prev.customAnnualKwh !== undefined
        ? { customAnnualKwh: prev.customAnnualKwh }
        : {};
    const portionField =
      spec.id === 'hob' ? { portionFactor: hobPortionFactor } : {};

    return {
      id: spec.id,
      enabled,
      tier,
      usage: Math.max(spec.minUsage, Math.min(spec.maxUsage, usage)),
      ...portionField,
      ...preserveCustom,
    };
  });
}

export function buildPresetInventory(
  presetId: Exclude<HomeAuditPresetId, 'custom'>,
): ApplianceUserState[] {
  switch (presetId) {
    case 'flat_studio':
      return buildInventoryFromSurvey({
        housing: 'studio',
        residents: 1,
        heating: 'district_gas',
        waterHeating: 'non_electric',
        cooking: 'electric',
        lifestyle: 'standard',
      });
    case 'flat_small':
      return buildInventoryFromSurvey({
        housing: 'flat',
        residents: 2,
        heating: 'district_gas',
        waterHeating: 'non_electric',
        cooking: 'electric',
        lifestyle: 'standard',
      });
    case 'flat_family':
      return buildInventoryFromSurvey({
        housing: 'flat',
        residents: 3,
        heating: 'district_gas',
        waterHeating: 'non_electric',
        cooking: 'electric',
        lifestyle: 'standard',
      });
    case 'house_standard':
      return buildInventoryFromSurvey({
        housing: 'house',
        residents: 4,
        heating: 'district_gas',
        waterHeating: 'non_electric',
        cooking: 'electric',
        lifestyle: 'standard',
      });
    case 'house_heat_ev': {
      const base = buildInventoryFromSurvey({
        housing: 'house',
        residents: 4,
        heating: 'heat_pump',
        waterHeating: 'non_electric',
        cooking: 'electric',
        lifestyle: 'standard',
      });
      return base.map((item) =>
        item.id === 'ev' ? { ...item, enabled: true, usage: 250 } : item,
      );
    }
  }
}

export const HOME_AUDIT_PRESETS: Array<{
  id: Exclude<HomeAuditPresetId, 'custom'>;
  label: string;
  sub: string;
}> = [
  { id: 'flat_studio', label: 'Kawalerka (1 os.)', sub: 'ok. 390 kWh/rok · ~53 zł/mies.' },
  { id: 'flat_small', label: 'Mieszkanie 2 os.', sub: 'ok. 1 300 kWh/rok · ~148 zł/mies.' },
  { id: 'flat_family', label: 'Rodzina 2+1 w bloku', sub: 'ok. 2 100 kWh/rok · ~216 zł/mies.' },
  { id: 'house_standard', label: 'Dom jednorodzinny', sub: 'ok. 3 300 kWh/rok · ~340 zł/mies.' },
  { id: 'house_heat_ev', label: 'Dom: pompa ciepła i auto el.', sub: 'ok. 10 200 kWh/rok' },
];

export function computeApplianceAnnualKwh(
  spec: ApplianceSpec,
  state: Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh' | 'portionFactor'>,
): number {
  if (
    state.customAnnualKwh !== undefined &&
    Number.isFinite(state.customAnnualKwh) &&
    state.customAnnualKwh > 0
  ) {
    return Math.round(Math.min(50000, state.customAnnualKwh));
  }
  const usage = Number.isFinite(state.usage)
    ? Math.max(spec.minUsage, Math.min(spec.maxUsage, state.usage))
    : spec.defaultUsage;
  const val = spec.tierValues[state.tier];
  const pf =
    typeof state.portionFactor === 'number' &&
    Number.isFinite(state.portionFactor) &&
    state.portionFactor > 0
      ? state.portionFactor
      : 1;

  switch (spec.model) {
    case 'annual_24_7':
      return Math.round(val * usage);
    case 'cycles_week':
      return Math.round(val * usage * 52 * pf);
    case 'uses_day':
      return Math.round(val * usage * 365);
    case 'hours_day':
      return Math.round(val * usage * (spec.daysPerYear ?? 365));
    case 'persons_cwu':
      return Math.round(usage * 680 + val);
    case 'persons_direct':
      return Math.round(usage * val);
    case 'ev_km_week':
      return Math.round(usage * 52 * val);
  }
}

export function formatUsageNumber(usage: number): string {
  const rounded = Number.isFinite(usage) ? Number(usage.toFixed(2)) : 0;
  return String(rounded).replace('.', ',');
}

export function formatApplianceUsageSummary(
  spec: ApplianceSpec,
  state: Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh' | 'portionFactor'>,
): string {
  if (
    state.customAnnualKwh !== undefined &&
    Number.isFinite(state.customAnnualKwh) &&
    state.customAnnualKwh > 0
  ) {
    return `Własna etykieta (${Math.round(state.customAnnualKwh)} kWh/rok)`;
  }
  const tierLabel = spec.tierLabels[state.tier];
  if (spec.model === 'annual_24_7' && spec.maxUsage === 1) {
    return tierLabel;
  }
  const portionNote =
    spec.id === 'hob' && state.portionFactor !== undefined && state.portionFactor < 0.75
      ? ' · porcja 1 os.'
      : '';
  if (spec.model === 'cycles_week' && state.usage < 1) {
    return `${tierLabel} · ${Math.max(1, Math.round(state.usage * 4))}×/mies.${portionNote}`;
  }
  const usageLabel = formatUsageNumber(state.usage);
  return `${tierLabel} · ${usageLabel} ${spec.unitLabel}${portionNote}`;
}

/** Wybiera 3–5 najważniejszych włączonych odbiorników do szybkiego Kroku 3 ankiety. */
export function selectTopRefinementIds(
  items: ApplianceUserState[],
  limit = 4,
): ApplianceId[] {
  return items
    .filter((i) => i.enabled)
    .map((state) => {
      const spec = APPLIANCE_MAP[state.id];
      const kwh = computeApplianceAnnualKwh(spec, state);
      const score = kwh * spec.refinePriority;
      return { id: state.id, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(3, Math.min(5, limit)))
    .map((x) => x.id);
}

export interface ComputedApplianceItem {
  spec: ApplianceSpec;
  state: ApplianceUserState;
  annualKwh: number;
  monthlyKwh: number;
  annualPln: number;
  monthlyPln: number;
  sharePct: number;
}

export interface HomeAuditInput {
  items: ApplianceUserState[];
  operatorG11VariableBrutto: number;
  fixedMonthlyFeeBrutto: number;
  distAndMarginBrutto: number;
  currentTariff: BillTariffType;
  targetMonthlyBillPln: number | null;
  hourlyPrices?: HourlyPrice[];
  flatQuietHours?: boolean;
  housing?: 'studio' | 'flat' | 'house';
  rollingCheapBrutto?: number;
  rollingPeakBrutto?: number;
}

export interface HomeAuditResult {
  items: ComputedApplianceItem[];
  enabledItems: ComputedApplianceItem[];
  topConsumers: ComputedApplianceItem[];
  totalAnnualKwh: number;
  variableMonthlyPln: number;
  fixedMonthlyPln: number;
  totalMonthlyPln: number;
  totalAnnualPln: number;
  flexibilityPct: number;
  shiftableAnnualKwh: number;
  breakdown: {
    fixedPln: number;
    baseloadPln: number;
    comfortPln: number;
    shiftablePln: number;
    fixedPct: number;
    baseloadPct: number;
    comfortPct: number;
    shiftablePct: number;
  };
  ureThresholdNote: string | null;
  calibration: {
    targetMonthlyPln: number;
    explainedPct: number;
    gapPlnMonthly: number;
    status: 'matched' | 'under' | 'over';
    belowFixedFloor: boolean;
    hiddenCulprits: HiddenCulpritSuggestion[];
    overageCandidates: OverageSuggestion[];
  } | null;
  tariffVerdict: {
    isG11: boolean;
    headline: string;
    detail: string;
    recommendSwitch: 'stay_g11' | 'consider_g12w' | 'consider_dynamic';
  };
  currentHourlyKwh: number[];
  shiftedHourlyKwh: number[];
  dailyCostCurrentPln: number;
  dailyCostShiftedPln: number;
  estimatedShiftAnnualSavingsPln: number;
  potentialDynamicShiftSavingsPln: number;
  cheapestHourIndices: number[];
  peakHourIndices: number[];
}

function computeUreThresholdNote(annualKwh: number): string | null {
  if (annualKwh >= 400 && annualKwh < 500) {
    return `Zbliżasz się do progu 500 kWh/rok (brakuje ${Math.round(500 - annualKwh)} kWh) — po jego przekroczeniu stała opłata mocowa URE wzrośnie z 5,28 zł na 12,68 zł/mies.`;
  }
  if (annualKwh >= 500 && annualKwh < 650) {
    return 'Zużycie lekko przekracza najniższy próg 500 kWh/rok — zejście poniżej tej granicy obniża opłatę mocową o ok. 7,40 zł/mies.';
  }
  if (annualKwh >= 2500 && annualKwh < 2800) {
    return `Zbliżasz się do progu 2 800 kWh/rok (brakuje ${Math.round(2800 - annualKwh)} kWh) — po jego przekroczeniu stała opłata mocowa URE wzrośnie o 8,45 zł/mies.`;
  }
  if (annualKwh >= 2800) {
    return 'Zużycie przekracza 2 800 kWh/rok — na fakturze obowiązuje najwyższa stała stawka opłaty mocowej URE (29,58 zł/mies.).';
  }
  if (annualKwh >= 1000 && annualKwh < 1200) {
    return `Zbliżasz się do progu 1 200 kWh/rok (brakuje ${Math.round(1200 - annualKwh)} kWh) — po jego przekroczeniu stała opłata mocowa URE wzrośnie o 8,45 zł/mies.`;
  }
  return null;
}

const CULPRIT_PRIORITY_ORDER: readonly ApplianceId[] = [
  'instant_water_heater',
  'boiler',
  'floor_heating_mat',
  'electric_heating',
  'space_heater',
  'dryer',
  'gaming_pc',
  'water_sewage',
  'circulation',
  'freezer',
  'garage_outdoor',
  'aquarium',
  'air_purifier',
  'ac',
  'garden_pool',
];

function buildHiddenCulprits(
  items: ApplianceUserState[],
  varRate: number,
  housing: 'studio' | 'flat' | 'house',
): HiddenCulpritSuggestion[] {
  const enabledSet = new Set(items.filter((i) => i.enabled).map((i) => i.id));
  const out: HiddenCulpritSuggestion[] = [];
  for (const id of CULPRIT_PRIORITY_ORDER) {
    if (enabledSet.has(id)) continue;
    const spec = APPLIANCE_MAP[id];
    if (housing !== 'house' && spec.houseOnly) continue;
    if (id === 'boiler' && (enabledSet.has('instant_water_heater') || enabledSet.has('heat_pump'))) {
      continue;
    }
    if (id === 'instant_water_heater' && (enabledSet.has('boiler') || enabledSet.has('heat_pump'))) {
      continue;
    }
    if ((id === 'electric_heating' || id === 'circulation') && enabledSet.has('heat_pump')) {
      continue;
    }
    const estKwh = computeApplianceAnnualKwh(spec, {
      tier: 'mid',
      usage: spec.defaultUsage,
    });
    const monthlyHintPln = Math.round((estKwh * varRate) / 12);
    out.push({
      id,
      name: spec.name,
      monthlyHintPln,
      reason: `ok. +${monthlyHintPln} zł/mies.`,
    });
    if (out.length >= 5) break;
  }
  return out;
}

const OPTIONAL_DISABLE_IDS = new Set<ApplianceId>([
  'tv',
  'oven',
  'dryer',
  'dishwasher',
  'microwave',
  'coffee_maker',
  'gaming_pc',
  'space_heater',
  'floor_heating_mat',
  'ac',
  'air_purifier',
  'freezer',
  'aquarium',
  'garden_pool',
]);

const LOCKED_HEATING_IDS = new Set<ApplianceId>([
  'heat_pump',
  'electric_heating',
  'boiler',
  'instant_water_heater',
]);

function buildOverageCandidates(
  items: ApplianceUserState[],
  varRate: number,
): OverageSuggestion[] {
  const out: OverageSuggestion[] = [];
  for (const item of items) {
    if (!item.enabled) continue;
    const spec = APPLIANCE_MAP[item.id];
    const curKwh = computeApplianceAnnualKwh(spec, item);
    const curMonthly = (curKwh * varRate) / 12;

    if (OPTIONAL_DISABLE_IDS.has(item.id)) {
      const saving = Math.round(curMonthly);
      if (saving >= 2) {
        out.push({
          id: item.id,
          name: spec.name,
          action: 'disable',
          actionLabel: 'Nie używam',
          savingMonthlyPln: saving,
          reason: `ok. −${saving} zł/mies.`,
        });
      }
      continue;
    }

    if (item.customAnnualKwh !== undefined || LOCKED_HEATING_IDS.has(item.id)) {
      continue;
    }

    if (item.tier !== 'new') {
      const newKwh = computeApplianceAnnualKwh(spec, { ...item, tier: 'new' });
      const saving = Math.round(((curKwh - newKwh) * varRate) / 12);
      if (saving >= 2) {
        out.push({
          id: item.id,
          name: spec.name,
          action: 'reduce',
          actionLabel: spec.tierLabels.new,
          savingMonthlyPln: saving,
          reason: `ok. −${saving} zł/mies.`,
          patch: { tier: 'new' },
        });
        continue;
      }
    }

    if (item.usage > spec.minUsage) {
      const targetUsage = Math.max(
        spec.minUsage,
        Number(
          (
            Math.round((item.usage * 0.5) / spec.stepUsage) * spec.stepUsage
          ).toFixed(2),
        ),
      );
      if (targetUsage < item.usage) {
        const newKwh = computeApplianceAnnualKwh(spec, {
          ...item,
          usage: targetUsage,
        });
        const saving = Math.round(((curKwh - newKwh) * varRate) / 12);
        if (saving >= 2) {
          out.push({
            id: item.id,
            name: spec.name,
            action: 'reduce',
            actionLabel: 'Rzadziej',
            savingMonthlyPln: saving,
            reason: `ok. −${saving} zł/mies.`,
            patch: { usage: targetUsage },
          });
        }
      }
    }
  }
  return out.sort((a, b) => b.savingMonthlyPln - a.savingMonthlyPln).slice(0, 4);
}

export interface FitToBillInput {
  items: ApplianceUserState[];
  targetMonthlyBillPln: number;
  operatorG11VariableBrutto: number;
  fixedFeeForKwh: (annualKwh: number) => number;
}

export interface FitToBillResult {
  items: ApplianceUserState[];
  changedCount: number;
  reachedFloor: boolean;
  resultingAnnualKwh: number;
  resultingMonthlyPln: number;
}

/**
 * Deterministycznie obniża intensywność użycia i warianty sprzętów, aby zbliżyć
 * wyliczenie do kwoty z faktury. Nigdy nie wyłącza sprzętów automatycznie,
 * nie narusza własnych etykiet (customAnnualKwh) ani technologii grzewczych.
 */
export function fitInventoryToTargetBill(input: FitToBillInput): FitToBillResult {
  const varRate = Math.max(0.2, input.operatorG11VariableBrutto);
  const working = input.items.map((item) => ({ ...item }));

  const evalWorking = () => {
    const annualKwh = working.reduce(
      (sum, item) =>
        item.enabled
          ? sum + computeApplianceAnnualKwh(APPLIANCE_MAP[item.id], item)
          : sum,
      0,
    );
    const fixed = Math.max(0, input.fixedFeeForKwh(annualKwh));
    const totalMonthly = (annualKwh * varRate) / 12 + fixed;
    return { annualKwh, totalMonthly };
  };

  for (let step = 0; step < 120; step += 1) {
    const cur = evalWorking();
    if (cur.totalMonthly <= input.targetMonthlyBillPln + 2) break;

    // Etap A: najpierw zmniejsz użycie w dół do minUsage (największa oszczędność na krok)
    let bestUsageIdx = -1;
    let bestUsageDrop = 0;
    let bestNextUsage = 0;
    for (let i = 0; i < working.length; i += 1) {
      const item = working[i];
      if (!item.enabled || item.customAnnualKwh !== undefined || LOCKED_HEATING_IDS.has(item.id)) {
        continue;
      }
      const spec = APPLIANCE_MAP[item.id];
      if (item.usage <= spec.minUsage) continue;
      const nextUsage = Math.max(
        spec.minUsage,
        Number((item.usage - spec.stepUsage).toFixed(2)),
      );
      if (nextUsage >= item.usage) continue;
      const curKwh = computeApplianceAnnualKwh(spec, item);
      const nextKwh = computeApplianceAnnualKwh(spec, { ...item, usage: nextUsage });
      const drop = curKwh - nextKwh;
      if (drop > bestUsageDrop) {
        bestUsageDrop = drop;
        bestUsageIdx = i;
        bestNextUsage = nextUsage;
      }
    }
    if (bestUsageIdx >= 0) {
      working[bestUsageIdx].usage = bestNextUsage;
      continue;
    }

    // Etap B: gdy użycie jest na minimum, zejdź z wariantem old -> mid -> new
    let bestTierIdx = -1;
    let bestTierDrop = 0;
    let bestNextTier: ApplianceAgeTier = 'new';
    for (let i = 0; i < working.length; i += 1) {
      const item = working[i];
      if (!item.enabled || item.customAnnualKwh !== undefined || LOCKED_HEATING_IDS.has(item.id)) {
        continue;
      }
      if (item.tier === 'new') continue;
      const nextTier: ApplianceAgeTier = item.tier === 'old' ? 'mid' : 'new';
      const spec = APPLIANCE_MAP[item.id];
      const curKwh = computeApplianceAnnualKwh(spec, item);
      const nextKwh = computeApplianceAnnualKwh(spec, { ...item, tier: nextTier });
      const drop = curKwh - nextKwh;
      if (drop > bestTierDrop) {
        bestTierDrop = drop;
        bestTierIdx = i;
        bestNextTier = nextTier;
      }
    }
    if (bestTierIdx >= 0) {
      working[bestTierIdx].tier = bestNextTier;
      continue;
    }

    break;
  }

  const finalEval = evalWorking();
  let changedCount = 0;
  for (let i = 0; i < working.length; i += 1) {
    if (
      working[i].usage !== input.items[i].usage ||
      working[i].tier !== input.items[i].tier
    ) {
      changedCount += 1;
    }
  }

  return {
    items: working,
    changedCount,
    reachedFloor: finalEval.totalMonthly > input.targetMonthlyBillPln + 10,
    resultingAnnualKwh: finalEval.annualKwh,
    resultingMonthlyPln: finalEval.totalMonthly,
  };
}

function findCheapestContinuousHours(
  prices: HourlyPrice[],
  lengthHours: number,
  allowedHours: Set<number>,
): number[] {
  const byHour = new Map<number, HourlyPrice>();
  for (const p of prices) byHour.set(p.hour, p);
  let bestHours: number[] = [];
  let bestSum = Infinity;
  for (let start = 0; start <= 24 - lengthHours; start += 1) {
    let sum = 0;
    const candidate: number[] = [];
    let ok = true;
    for (let j = 0; j < lengthHours; j += 1) {
      const h = start + j;
      if (!allowedHours.has(h)) {
        ok = false;
        break;
      }
      const p = byHour.get(h);
      if (!p || !Number.isFinite(p.brutto_kwh)) {
        ok = false;
        break;
      }
      sum += p.brutto_kwh;
      candidate.push(h);
    }
    if (ok && sum < bestSum) {
      bestSum = sum;
      bestHours = candidate;
    }
  }
  return bestHours;
}

export function calculateHomeAudit(input: HomeAuditInput): HomeAuditResult {
  const varRate = Math.max(0.2, input.operatorG11VariableBrutto);
  const fixedMonthlyPln = Math.max(0, input.fixedMonthlyFeeBrutto);
  const housing: 'studio' | 'flat' | 'house' =
    input.housing ?? (input.flatQuietHours === false ? 'house' : 'flat');

  const computedRaw = input.items.map((state) => {
    const spec = APPLIANCE_MAP[state.id];
    const annualKwh = state.enabled ? computeApplianceAnnualKwh(spec, state) : 0;
    const monthlyKwh = annualKwh / 12;
    const annualPln = annualKwh * varRate;
    const monthlyPln = annualPln / 12;
    return { spec, state, annualKwh, monthlyKwh, annualPln, monthlyPln };
  });

  const totalAnnualKwh = computedRaw.reduce((sum, r) => sum + r.annualKwh, 0);
  const variableMonthlyPln = (totalAnnualKwh * varRate) / 12;
  const totalMonthlyPln = variableMonthlyPln + fixedMonthlyPln;
  const totalAnnualPln = totalMonthlyPln * 12;

  const items: ComputedApplianceItem[] = computedRaw.map((r) => ({
    ...r,
    sharePct:
      totalMonthlyPln > 0 ? Math.round((r.monthlyPln / totalMonthlyPln) * 100) : 0,
  }));

  const enabledItems = items
    .filter((i) => i.state.enabled && i.annualKwh > 0)
    .sort((a, b) => b.annualKwh - a.annualKwh);
  const topConsumers = enabledItems.slice(0, 3);

  let baseloadKwh = 0;
  let comfortKwh = 0;
  let shiftableKwh = 0;
  for (const i of enabledItems) {
    if (i.spec.group === 'baseload') baseloadKwh += i.annualKwh;
    else if (i.spec.group === 'comfort') comfortKwh += i.annualKwh;
    else shiftableKwh += i.annualKwh;
  }

  const flexibilityPct =
    totalAnnualKwh > 0 ? Math.round((shiftableKwh / totalAnnualKwh) * 100) : 0;

  const baseloadPln = (baseloadKwh * varRate) / 12;
  const comfortPln = (comfortKwh * varRate) / 12;
  const shiftablePln = (shiftableKwh * varRate) / 12;
  const safeTotal = Math.max(1, totalMonthlyPln);
  const fixedPct = Math.round((fixedMonthlyPln / safeTotal) * 100);
  const baseloadPct = Math.round((baseloadPln / safeTotal) * 100);
  const comfortPct = Math.round((comfortPln / safeTotal) * 100);
  const shiftablePct = Math.max(0, 100 - fixedPct - baseloadPct - comfortPct);

  let calibration: HomeAuditResult['calibration'] = null;
  if (
    input.targetMonthlyBillPln !== null &&
    Number.isFinite(input.targetMonthlyBillPln) &&
    input.targetMonthlyBillPln > 0
  ) {
    const target = input.targetMonthlyBillPln;
    const explainedPct = Math.round((totalMonthlyPln / target) * 100);
    const gapPlnMonthly = Math.round(target - totalMonthlyPln);
    const belowFixedFloor = target < fixedMonthlyPln;
    const status: 'matched' | 'under' | 'over' = belowFixedFloor
      ? 'over'
      : explainedPct < 75 && gapPlnMonthly > 10
        ? 'under'
        : explainedPct > 110 && gapPlnMonthly < -10
          ? 'over'
          : 'matched';
    calibration = {
      targetMonthlyPln: target,
      explainedPct,
      gapPlnMonthly,
      status,
      belowFixedFloor,
      hiddenCulprits:
        status === 'under' ? buildHiddenCulprits(input.items, varRate, housing) : [],
      overageCandidates:
        status === 'over' && !belowFixedFloor
          ? buildOverageCandidates(input.items, varRate)
          : [],
    };
  }

  const currentHourlyKwh = Array.from({ length: 24 }, () => 0);
  const shiftedHourlyKwh = Array.from({ length: 24 }, () => 0);

  const hourly =
    input.hourlyPrices && input.hourlyPrices.length >= 12 ? input.hourlyPrices : [];
  const allHoursSet = new Set(Array.from({ length: 24 }, (_, h) => h));
  const quietAllowedSet = new Set(Array.from({ length: 16 }, (_, i) => i + 6));

  for (const item of enabledItems) {
    const dailyKwh = item.annualKwh / 365;
    const weights = item.spec.defaultHourlyWeights;
    const wSum = weights.reduce((a, b) => a + b, 0) || 1;
    for (let h = 0; h < 24; h += 1) {
      currentHourlyKwh[h] += dailyKwh * (weights[h] / wSum);
    }

    if (item.spec.group === 'shiftable' && hourly.length >= 12) {
      const len = item.spec.shiftWindowHours ?? 2;
      const allowed =
        input.flatQuietHours && item.spec.loudAtNight ? quietAllowedSet : allHoursSet;
      let targetHours = findCheapestContinuousHours(hourly, len, allowed);
      if (targetHours.length === 0) {
        targetHours = findCheapestContinuousHours(hourly, len, allHoursSet);
      }
      if (targetHours.length > 0) {
        const perHour = dailyKwh / targetHours.length;
        for (const h of targetHours) shiftedHourlyKwh[h] += perHour;
      } else {
        for (let h = 0; h < 24; h += 1) {
          shiftedHourlyKwh[h] += dailyKwh * (weights[h] / wSum);
        }
      }
    } else {
      for (let h = 0; h < 24; h += 1) {
        shiftedHourlyKwh[h] += dailyKwh * (weights[h] / wSum);
      }
    }
  }

  const isG11 = input.currentTariff === 'G11';
  const isTouZoneTariff =
    input.currentTariff === 'G12' || input.currentTariff === 'G12w';
  const fixedDailyPln = fixedMonthlyPln / 30;
  const hourlyMap = new Map<number, number>();
  for (const p of hourly) {
    hourlyMap.set(p.hour, Math.max(0, p.brutto_kwh + input.distAndMarginBrutto));
  }

  let dynCurrentDailyVar = 0;
  let dynShiftedDailyVar = 0;
  for (let h = 0; h < 24; h += 1) {
    const dynRate = hourlyMap.get(h) ?? varRate;
    dynCurrentDailyVar += currentHourlyKwh[h] * dynRate;
    dynShiftedDailyVar += shiftedHourlyKwh[h] * dynRate;
  }

  const g11DailyTotal = (totalAnnualKwh / 365) * varRate + fixedDailyPln;
  const hasRollingSpread =
    typeof input.rollingCheapBrutto === 'number' &&
    typeof input.rollingPeakBrutto === 'number' &&
    Number.isFinite(input.rollingCheapBrutto) &&
    Number.isFinite(input.rollingPeakBrutto) &&
    input.rollingPeakBrutto > input.rollingCheapBrutto;
  const rollingAnnualShiftSavings = hasRollingSpread
    ? Math.max(
        0,
        Math.round(
          shiftableKwh *
            Math.max(0.05, input.rollingPeakBrutto! - input.rollingCheapBrutto!) *
            0.55,
        ),
      )
    : null;
  const todayDynamicShiftSavingsPln = Math.max(
    0,
    Math.round((dynCurrentDailyVar - dynShiftedDailyVar) * 365),
  );
  const potentialDynamicShiftSavingsPln =
    rollingAnnualShiftSavings ?? todayDynamicShiftSavingsPln;

  const touZoneRateDiff = input.currentTariff === 'G12w' ? 0.28 : 0.26;
  const touShiftAnnualSavingsPln = Math.max(
    0,
    Math.round(shiftableKwh * touZoneRateDiff * 0.65),
  );

  const dailyCostCurrentPln = isG11
    ? g11DailyTotal
    : isTouZoneTariff
      ? g11DailyTotal
      : dynCurrentDailyVar + fixedDailyPln;
  const dailyCostShiftedPln = isG11
    ? g11DailyTotal
    : isTouZoneTariff
      ? Math.max(fixedDailyPln, g11DailyTotal - touShiftAnnualSavingsPln / 365)
      : dynShiftedDailyVar + fixedDailyPln;
  const estimatedShiftAnnualSavingsPln = isG11
    ? 0
    : isTouZoneTariff
      ? touShiftAnnualSavingsPln
      : potentialDynamicShiftSavingsPln;

  const cheapestHourIndices =
    hourly.length >= 3 ? findCheapestContinuousHours(hourly, 3, allHoursSet) : [];
  const peakHourIndices = (() => {
    if (hourly.length < 3) return [];
    const byHour = new Map<number, HourlyPrice>();
    for (const p of hourly) byHour.set(p.hour, p);
    let best: number[] = [];
    let bestSum = -Infinity;
    for (let s = 0; s <= 21; s += 1) {
      const p0 = byHour.get(s);
      const p1 = byHour.get(s + 1);
      const p2 = byHour.get(s + 2);
      if (!p0 || !p1 || !p2) continue;
      const sum = p0.brutto_kwh + p1.brutto_kwh + p2.brutto_kwh;
      if (sum > bestSum) {
        bestSum = sum;
        best = [s, s + 1, s + 2];
      }
    }
    return best;
  })();

  const recommendSwitch: HomeAuditResult['tariffVerdict']['recommendSwitch'] =
    totalAnnualKwh < 1200 || potentialDynamicShiftSavingsPln < 120
      ? 'stay_g11'
      : flexibilityPct >= 40
        ? 'consider_dynamic'
        : flexibilityPct >= 25
          ? 'consider_g12w'
          : 'stay_g11';

  const tariffVerdict: HomeAuditResult['tariffVerdict'] = isG11
    ? recommendSwitch === 'stay_g11'
      ? {
          isG11: true,
          recommendSwitch,
          headline: 'Zostań w G11 — przesuwanie godzin nie obniży Twojego rachunku',
          detail:
            totalAnnualKwh < 1200 || potentialDynamicShiftSavingsPln < 120
              ? `Przy zużyciu ok. ${totalAnnualKwh.toLocaleString('pl-PL')} kWh/rok ewentualna różnica w innej taryfie byłaby niewielka (poniżej 120 zł/rok), a zmiana niesie ryzyko dopłaty w drogich godzinach.`
              : `Tylko ${flexibilityPct}% Twojego zużycia można przełożyć na inne godziny. Skup się na nawykach i najdroższych sprzętach z listy poniżej.`,
        }
      : recommendSwitch === 'consider_g12w'
        ? {
            isG11: true,
            recommendSwitch,
            headline: `Aż ${flexibilityPct}% zużycia możesz przełożyć — warto policzyć G12w`,
            detail: `W obecnej G11 godzina nie zmienia ceny. Przekładanie tych sprzętów w taryfie dynamicznej dałoby maksymalnie ok. +${potentialDynamicShiftSavingsPln.toLocaleString('pl-PL')} zł/rok. Warunek: realne przełożenie powyżej ~40% zużycia poza szczyt (bezpłatna zmiana taryfy przysługuje raz na 12 miesięcy; przy słabszej dyscyplinie rachunek może wzrosnąć).`,
          }
        : {
            isG11: true,
            recommendSwitch,
            headline: `Duży potencjał (${flexibilityPct}% do przełożenia) — sprawdź G12w lub dynamiczną`,
            detail: `W G11 płacisz tyle samo całą dobę. Przenosząc pranie, grzanie lub ładowanie na tańsze godziny, zyskasz maksymalnie ok. +${potentialDynamicShiftSavingsPln.toLocaleString('pl-PL')} zł/rok. Warunek: realne przełożenie powyżej ~40% zużycia poza szczyt (bezpłatna zmiana taryfy przysługuje raz na 12 miesięcy; przy słabszej dyscyplinie rachunek może wzrosnąć).`,
          }
    : isTouZoneTariff
      ? {
          isG11: false,
          recommendSwitch,
          headline: `W taryfie ${input.currentTariff} liczą się stałe strefy tańsze`,
          detail: `Przenosząc wybrane sprzęty na 13:00–15:00, 22:00–06:00${input.currentTariff === 'G12w' ? ' oraz weekendy' : ''}, możesz zaoszczędzić ok. +${estimatedShiftAnnualSavingsPln.toLocaleString('pl-PL')} zł/rok.`,
        }
      : {
          isG11: false,
          recommendSwitch,
          headline: `Możesz przełożyć ${flexibilityPct}% swojego zużycia`,
          detail: `Przenosząc wybrane sprzęty na najtańsze godziny doby, zaoszczędzisz orientacyjnie ok. +${estimatedShiftAnnualSavingsPln.toLocaleString('pl-PL')} zł/rok.`,
        };

  return {
    items,
    enabledItems,
    topConsumers,
    totalAnnualKwh,
    variableMonthlyPln,
    fixedMonthlyPln,
    totalMonthlyPln,
    totalAnnualPln,
    flexibilityPct,
    shiftableAnnualKwh: shiftableKwh,
    breakdown: {
      fixedPln: fixedMonthlyPln,
      baseloadPln,
      comfortPln,
      shiftablePln,
      fixedPct,
      baseloadPct,
      comfortPct,
      shiftablePct,
    },
    ureThresholdNote: computeUreThresholdNote(totalAnnualKwh),
    calibration,
    tariffVerdict,
    currentHourlyKwh,
    shiftedHourlyKwh,
    dailyCostCurrentPln,
    dailyCostShiftedPln,
    estimatedShiftAnnualSavingsPln,
    potentialDynamicShiftSavingsPln,
    cheapestHourIndices,
    peakHourIndices,
  };
}

export function mapAuditToPvBessParams(audit: HomeAuditResult): {
  houseKwh: number;
  evKmPerYear: number;
} {
  const evItem = audit.enabledItems.find((i) => i.spec.id === 'ev');
  const evAnnualKwh = evItem ? evItem.annualKwh : 0;
  const evKmPerYear = evItem
    ? Math.max(
        0,
        Math.min(40000, Math.round((evItem.state.usage * 52) / 1000) * 1000),
      )
    : 0;
  const baseHouseKwh = Math.max(0, audit.totalAnnualKwh - evAnnualKwh);
  const houseKwh = Math.max(
    500,
    Math.min(15000, Math.round(baseHouseKwh / 100) * 100),
  );
  return { houseKwh, evKmPerYear };
}

export function mapAuditToTodayBillParams(audit: HomeAuditResult): {
  monthlyBillPln: number;
  billProfile: BillProfile;
} {
  const monthlyBillPln = Math.max(
    50,
    Math.min(1500, Math.round(audit.totalMonthlyPln / 10) * 10),
  );
  const hasHeatOrEv = audit.enabledItems.some(
    (i) =>
      i.spec.id === 'heat_pump' ||
      i.spec.id === 'electric_heating' ||
      i.spec.id === 'ev',
  );
  const hasHouseItem = audit.enabledItems.some(
    (i) => i.spec.room === 'house_garage',
  );
  return {
    monthlyBillPln,
    billProfile: hasHeatOrEv
      ? 'heat_ev'
      : !hasHouseItem && audit.totalAnnualKwh < 2800
        ? 'flat'
        : 'standard',
  };
}

// ============================================================================
// Bezpieczna migracja localStorage: v2 <- v1 <- legacy planner_devices_v1
// ============================================================================
const VALID_TIERS: readonly ApplianceAgeTier[] = ['new', 'mid', 'old'];
const VALID_PRESETS: readonly HomeAuditPresetId[] = [
  'flat_studio',
  'flat_small',
  'flat_family',
  'house_standard',
  'house_heat_ev',
  'custom',
];

function sanitizeItemList(
  rawList: unknown,
  legacyTvPcMap = false,
): ApplianceUserState[] | null {
  if (!Array.isArray(rawList)) return null;
  const byId = new Map<ApplianceId, ApplianceUserState>();
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as {
      id?: string;
      enabled?: unknown;
      tier?: string;
      usage?: unknown;
      customAnnualKwh?: unknown;
    };
    let mappedId: string | undefined = rec.id;
    if (legacyTvPcMap && mappedId === 'tv_pc') mappedId = 'tv';
    if (!mappedId || !(mappedId in APPLIANCE_MAP)) continue;
    const id = mappedId as ApplianceId;
    const spec = APPLIANCE_MAP[id];
    const tier: ApplianceAgeTier =
      rec.tier && VALID_TIERS.includes(rec.tier as ApplianceAgeTier)
        ? (rec.tier as ApplianceAgeTier)
        : 'mid';
    const usage =
      typeof rec.usage === 'number' && Number.isFinite(rec.usage)
        ? (id === 'heat_pump' || id === 'electric_heating') && rec.usage < spec.minUsage
          ? spec.defaultUsage
          : Math.max(spec.minUsage, Math.min(spec.maxUsage, rec.usage))
        : spec.defaultUsage;
    const customAnnualKwh =
      typeof rec.customAnnualKwh === 'number' &&
      Number.isFinite(rec.customAnnualKwh) &&
      rec.customAnnualKwh > 0 &&
      rec.customAnnualKwh <= 50000
        ? Math.round(rec.customAnnualKwh)
        : undefined;
    byId.set(id, {
      id,
      enabled: Boolean(rec.enabled),
      tier,
      usage,
      ...(customAnnualKwh !== undefined ? { customAnnualKwh } : {}),
    });
  }
  if (byId.size === 0) return null;
  return APPLIANCE_CATALOG.map((spec) => {
    const saved = byId.get(spec.id);
    if (saved) return saved;
    return {
      id: spec.id,
      enabled: false,
      tier: 'mid',
      usage: spec.defaultUsage,
    };
  });
}

function sanitizeSurvey(raw: unknown): HomeSurveyProfile {
  if (!raw || typeof raw !== 'object') return DEFAULT_SURVEY_PROFILE;
  const r = raw as Partial<HomeSurveyProfile>;
  const housing: HomeSurveyProfile['housing'] =
    r.housing === 'house' ? 'house' : r.housing === 'studio' ? 'studio' : 'flat';
  const residentsRaw = Number(r.residents);
  const residents: 1 | 2 | 3 | 4 | 5 =
    residentsRaw === 1 ||
    residentsRaw === 2 ||
    residentsRaw === 3 ||
    residentsRaw === 4 ||
    residentsRaw === 5
      ? residentsRaw
      : 3;
  const heating =
    r.heating === 'heat_pump' || r.heating === 'electric'
      ? r.heating
      : 'district_gas';
  const waterHeating =
    r.waterHeating === 'boiler' || r.waterHeating === 'instant'
      ? r.waterHeating
      : 'non_electric';
  const cooking = r.cooking === 'gas' ? 'gas' : 'electric';
  const lifestyle: NonNullable<HomeSurveyProfile['lifestyle']> =
    r.lifestyle === 'light' || r.lifestyle === 'heavy' ? r.lifestyle : 'standard';
  return { housing, residents, heating, waterHeating, cooking, lifestyle };
}

function inferSurveyFromItems(
  items: ApplianceUserState[],
  presetId: HomeAuditPresetId,
): HomeSurveyProfile {
  const on = new Set(items.filter((i) => i.enabled).map((i) => i.id));
  const housing: 'flat' | 'house' =
    presetId.startsWith('house') ||
    on.has('circulation') ||
    on.has('heat_pump') ||
    on.has('ev')
      ? 'house'
      : 'flat';
  const heating: HomeSurveyProfile['heating'] = on.has('heat_pump')
    ? 'heat_pump'
    : on.has('electric_heating')
      ? 'electric'
      : 'district_gas';
  const waterHeating: HomeSurveyProfile['waterHeating'] = on.has('boiler')
    ? 'boiler'
    : on.has('instant_water_heater')
      ? 'instant'
      : 'non_electric';
  const cooking: HomeSurveyProfile['cooking'] = on.has('hob') ? 'electric' : 'gas';
  return { housing, residents: 3, heating, waterHeating, cooking };
}

export function migratePersistedAudit(
  rawV2: unknown,
  rawV1: unknown,
  rawLegacyPlanner: unknown,
): MigratedAuditState {
  const fallback: MigratedAuditState = {
    state: {
      schemaVersion: 2,
      completedWizard: false,
      presetId: 'flat_family',
      survey: DEFAULT_SURVEY_PROFILE,
      items: buildPresetInventory('flat_family'),
      targetBillPln: null,
    },
    hasSavedAudit: false,
    migratedFromV1: false,
  };

  // 1. Schemat v2
  if (rawV2 && typeof rawV2 === 'object') {
    const rec = rawV2 as Partial<PersistedAuditV2>;
    const sanitizedItems = sanitizeItemList(rec.items, false);
    if (sanitizedItems) {
      const completed = Boolean(rec.completedWizard);
      const presetId =
        rec.presetId && VALID_PRESETS.includes(rec.presetId)
          ? rec.presetId
          : 'custom';
      const targetBillPln =
        typeof rec.targetBillPln === 'number' &&
        Number.isFinite(rec.targetBillPln) &&
        rec.targetBillPln > 0
          ? rec.targetBillPln
          : null;
      return {
        state: {
          schemaVersion: 2,
          completedWizard: completed,
          presetId,
          survey: sanitizeSurvey(rec.survey),
          items: sanitizedItems,
          targetBillPln,
        },
        hasSavedAudit: completed,
        migratedFromV1: false,
      };
    }
  }

  // 2. Migracja v1 -> v2 (odróżnia nietknięty auto-zapis flat_family od realnej edycji!)
  if (rawV1 && typeof rawV1 === 'object') {
    const rec = rawV1 as { presetId?: string; items?: unknown };
    const sanitizedItems = sanitizeItemList(rec.items, true);
    if (sanitizedItems) {
      const presetId: HomeAuditPresetId =
        rec.presetId && VALID_PRESETS.includes(rec.presetId as HomeAuditPresetId)
          ? (rec.presetId as HomeAuditPresetId)
          : 'custom';
      const isUntouchedDefault = presetId === 'flat_family';
      if (isUntouchedDefault) {
        // W v1 domyślny flat_family był auto-zapisywany przy samym wejściu na `/`
        return fallback;
      }
      return {
        state: {
          schemaVersion: 2,
          completedWizard: true,
          presetId,
          survey: inferSurveyFromItems(sanitizedItems, presetId),
          items: sanitizedItems,
          targetBillPln: null,
        },
        hasSavedAudit: true,
        migratedFromV1: true,
      };
    }
  }

  // 3. Migracja starego taniprad_planner_devices_v1
  if (Array.isArray(rawLegacyPlanner) && rawLegacyPlanner.length > 0) {
    const legacySet = new Set(
      rawLegacyPlanner.filter((v): v is string => typeof v === 'string'),
    );
    if (legacySet.size > 0) {
      const base = buildPresetInventory('flat_family');
      const migrated = base.map((item) => {
        const spec = APPLIANCE_MAP[item.id];
        if (spec.plannerDeviceId) {
          return { ...item, enabled: legacySet.has(spec.plannerDeviceId) };
        }
        return item;
      });
      return {
        state: {
          schemaVersion: 2,
          completedWizard: true,
          presetId: 'custom',
          survey: inferSurveyFromItems(migrated, 'custom'),
          items: migrated,
          targetBillPln: null,
        },
        hasSavedAudit: true,
        migratedFromV1: true,
      };
    }
  }

  return fallback;
}

export interface PlannerDeviceMetricInput {
  id: string;
  kwh: number;
  cyclesPerYear: number;
  loudAtNight: boolean;
  hasWindow: boolean;
  todayWindowAvgBrutto: number | null;
}

export interface PlannerDeviceSavingResult {
  todayCycleSavingPln: number;
  annualStableSavingPln: number;
  blockedByQuietHours: boolean;
}

export interface PlannerSavingsSummary {
  byId: Record<string, PlannerDeviceSavingResult>;
  totalAnnualStableSavingPln: number;
  totalTodayCycleSavingPln: number;
  hasEligibleWindow: boolean;
}

/**
 * Spójne wyliczenie oszczędności w podwidoku „2. Kiedy włączać”:
 * - koszt pojedynczego cyklu (todayCycleSavingPln) opiera się na dzisiejszym oknie vs szczycie,
 * - szacunek roczny (annualStableSavingPln) używa stabilnego uśrednionego spreadu (rollingSpreadBrutto),
 * - głośne urządzenia w nocy przy ciszy nocnej w bloku są wykluczone z sumy (0 zł).
 */
export function computePlannerSavingsSummary(input: {
  items: PlannerDeviceMetricInput[];
  todayWorst3AvgBrutto: number | null;
  rollingSpreadBrutto: number;
  plannerMode: 'day' | 'night' | 'g12w';
  flatQuietHours: boolean;
}): PlannerSavingsSummary {
  const byId: Record<string, PlannerDeviceSavingResult> = {};
  let totalAnnualStableSavingPln = 0;
  let totalTodayCycleSavingPln = 0;
  let hasEligibleWindow = false;
  const safeRollingSpread = Math.max(
    0,
    Number.isFinite(input.rollingSpreadBrutto) ? input.rollingSpreadBrutto : 0,
  );

  for (const item of input.items) {
    const blockedByQuietHours =
      input.plannerMode === 'night' && input.flatQuietHours && item.loudAtNight;

    if (
      blockedByQuietHours ||
      !item.hasWindow ||
      item.todayWindowAvgBrutto === null ||
      input.todayWorst3AvgBrutto === null
    ) {
      byId[item.id] = {
        todayCycleSavingPln: 0,
        annualStableSavingPln: 0,
        blockedByQuietHours,
      };
      continue;
    }

    hasEligibleWindow = true;
    const todayDiff = Math.max(
      0,
      input.todayWorst3AvgBrutto - item.todayWindowAvgBrutto,
    );
    const todayCycleSavingPln = Number((item.kwh * todayDiff).toFixed(2));
    const annualStableSavingPln = Math.max(
      0,
      Math.round(item.kwh * item.cyclesPerYear * safeRollingSpread),
    );
    byId[item.id] = {
      todayCycleSavingPln,
      annualStableSavingPln,
      blockedByQuietHours: false,
    };
    totalTodayCycleSavingPln += todayCycleSavingPln;
    totalAnnualStableSavingPln += annualStableSavingPln;
  }

  return {
    byId,
    totalAnnualStableSavingPln,
    totalTodayCycleSavingPln: Number(totalTodayCycleSavingPln.toFixed(2)),
    hasEligibleWindow,
  };
}
