import type { ReactNode } from 'react';
import type {
  BillTariffType,
  OperatorId,
  PriceWindow,
  UserBillEntry,
} from '@/lib/energy';
import type { DashboardTab } from '@/lib/seo';

export type PriceMode = 'full' | 'rce_brutto' | 'rce_netto';
export type PlannerMode = 'day' | 'night' | 'g12w';
export type FontTier = 'normal' | 'large' | 'xlarge';
export type BillsChartMode = 'monthly' | 'rate';
export type DeviceId =
  | 'washer'
  | 'dishwasher'
  | 'dryer'
  | 'boiler'
  | 'ac'
  | 'heat_pump'
  | 'bess'
  | 'ev';

export interface ApplianceComputed {
  id: DeviceId;
  icon: ReactNode;
  name: string;
  kwh: number;
  cyclesPerYear: number;
  win: PriceWindow | null;
  tomorrowWin: PriceWindow | null;
  loudAtNight: boolean;
  dayOnly?: boolean;
}

export const BILLS_STORAGE_KEY = 'taniprad_user_bills_v1';
export const OPERATOR_STORAGE_KEY = 'taniprad_operator_v1';
export const PLANNER_DEVICES_KEY = 'taniprad_planner_devices_v1';
export const QUIET_HOURS_KEY = 'taniprad_quiet_hours_v1';
export const FONT_SCALE_STORAGE_KEY = 'taniprad_font_scale_v1';

export const VALID_OPERATORS: readonly OperatorId[] = [
  'tauron',
  'pge',
  'enea',
  'energa',
  'eon',
];
export const VALID_BILL_TARIFFS: readonly BillTariffType[] = [
  'G11',
  'G12',
  'G12w',
  'dynamic',
];
export const VALID_BILL_MONTHS: readonly (1 | 2 | 6 | 12)[] = [1, 2, 6, 12];
export const VALID_DEVICE_IDS: readonly DeviceId[] = [
  'washer',
  'dishwasher',
  'dryer',
  'boiler',
  'ac',
  'heat_pump',
  'bess',
  'ev',
];

export const BILL_PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MAX_BILLS_IMPORT_BYTES = 1024 * 1024;
export const MAX_BILL_KWH = 1_000_000;
export const MAX_BILL_AMOUNT_PLN = 10_000_000;

export const SAMPLE_BILLS: UserBillEntry[] = [
  { id: 'sample-2026-09', period: '2026-09', kwh: 265, amountPln: 320.25, tariff: 'G11', monthsCount: 1 },
  { id: 'sample-2026-10', period: '2026-10', kwh: 298, amountPln: 354.9, tariff: 'G11', monthsCount: 1 },
  { id: 'sample-2026-11', period: '2026-11', kwh: 342, amountPln: 401.1, tariff: 'G11', monthsCount: 1 },
  { id: 'sample-2026-12', period: '2026-12', kwh: 368, amountPln: 428.4, tariff: 'G11', monthsCount: 1 },
];

export const DESKTOP_TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: 'today', label: 'Ceny dziś' },
  { id: 'planner', label: 'Urządzenia' },
  { id: 'bess_pv', label: 'PV i Magazyn' },
  { id: 'ev', label: 'Auto elektr.' },
  { id: 'bills', label: 'Rachunki' },
  { id: 'map', label: 'Operatorzy' },
];

export const MOBILE_TABS: Array<{
  id: DashboardTab;
  label: string;
  match: DashboardTab[];
}> = [
  { id: 'today', label: 'Dziś', match: ['today'] },
  { id: 'planner', label: 'Urządzenia', match: ['planner'] },
  { id: 'bess_pv', label: 'PV / Auto', match: ['bess_pv', 'ev'] },
  { id: 'bills', label: 'Rachunki', match: ['bills'] },
  { id: 'map', label: 'Operatorzy', match: ['map'] },
];

export const POLAND_CITIES: Array<{
  name: string;
  x: number;
  y: number;
  osd: OperatorId;
  anchor?: 'start' | 'end' | 'middle';
}> = [
  { name: 'Gdańsk', x: 224, y: 66, osd: 'energa', anchor: 'start' },
  { name: 'Szczecin', x: 74, y: 120, osd: 'enea', anchor: 'start' },
  { name: 'Poznań', x: 146, y: 196, osd: 'enea', anchor: 'middle' },
  { name: 'Warszawa', x: 298, y: 198, osd: 'eon', anchor: 'end' },
  { name: 'Lublin', x: 372, y: 266, osd: 'pge', anchor: 'middle' },
  { name: 'Wrocław', x: 136, y: 282, osd: 'tauron', anchor: 'middle' },
  { name: 'Katowice', x: 228, y: 332, osd: 'tauron', anchor: 'middle' },
  { name: 'Kraków', x: 274, y: 356, osd: 'tauron', anchor: 'start' },
];
