'use client';

import { useEffect, useState } from 'react';
import {
  APPLIANCE_MAP,
  DEFAULT_SURVEY_PROFILE,
  buildPresetInventory,
  migratePersistedAudit,
  type ApplianceId,
  type ApplianceUserState,
  type HomeAuditPresetId,
  type HomeSurveyProfile,
  type PersistedAuditV2,
} from '@/lib/appliances';
import { PLANNER_DEVICES_KEY } from './types';

export const APPLIANCE_AUDIT_V2_KEY = 'taniprad_appliance_audit_v2';
export const APPLIANCE_AUDIT_V1_KEY = 'taniprad_appliance_audit_v1';
export const WIZARD_DRAFT_KEY = 'taniprad_wizard_draft_v1';

export interface WizardDraftState {
  step: 1 | 2 | 3;
  survey: HomeSurveyProfile;
  items: ApplianceUserState[];
  billText: string;
  isDirty: boolean;
  editingExisting: boolean;
}

export interface HomeInventorySnapshot {
  presetId: HomeAuditPresetId;
  survey: HomeSurveyProfile;
  items: ApplianceUserState[];
  completedWizard: boolean;
}

function readWizardDraft(): WizardDraftState | null {
  try {
    const raw = window.sessionStorage.getItem(WIZARD_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WizardDraftState>;
    if (
      (parsed.step === 1 || parsed.step === 2 || parsed.step === 3) &&
      parsed.survey &&
      typeof parsed.survey === 'object' &&
      Array.isArray(parsed.items) &&
      parsed.items.length === 30 &&
      typeof parsed.billText === 'string'
    ) {
      return {
        step: parsed.step,
        survey: parsed.survey,
        items: parsed.items,
        billText: parsed.billText,
        isDirty: Boolean(parsed.isDirty),
        editingExisting: Boolean(parsed.editingExisting),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeWizardDraft(draft: WizardDraftState | null) {
  try {
    if (draft === null) {
      window.sessionStorage.removeItem(WIZARD_DRAFT_KEY);
    } else {
      window.sessionStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // ignore storage errors
  }
}

function safeParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeV2(payload: PersistedAuditV2) {
  try {
    window.localStorage.setItem(APPLIANCE_AUDIT_V2_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function useHomeInventory() {
  // Deterministyczny stan początkowy SSR (zero błędów hydracji)
  const [presetId, setPresetId] = useState<HomeAuditPresetId>('flat_family');
  const [survey, setSurvey] = useState<HomeSurveyProfile>(DEFAULT_SURVEY_PROFILE);
  const [items, setItems] = useState<ApplianceUserState[]>(() =>
    buildPresetInventory('flat_family'),
  );
  const [completedWizard, setCompletedWizard] = useState(false);
  const [migratedFromV1, setMigratedFromV1] = useState(false);
  const [savedTargetBillPln, setSavedTargetBillPln] = useState<number | null>(null);
  const [wizardDraft, setWizardDraft] = useState<WizardDraftState | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const rawV2 = safeParse(window.localStorage.getItem(APPLIANCE_AUDIT_V2_KEY));
      const rawV1 = safeParse(window.localStorage.getItem(APPLIANCE_AUDIT_V1_KEY));
      const rawLegacy = safeParse(window.localStorage.getItem(PLANNER_DEVICES_KEY));
      const migrated = migratePersistedAudit(rawV2, rawV1, rawLegacy);
      setPresetId(migrated.state.presetId);
      setSurvey(migrated.state.survey);
      setItems(migrated.state.items);
      setCompletedWizard(migrated.state.completedWizard);
      setMigratedFromV1(migrated.migratedFromV1);
      setSavedTargetBillPln(migrated.state.targetBillPln ?? null);
      const savedDraft = readWizardDraft();
      if (savedDraft) setWizardDraft(savedDraft);
    } catch {
      // ignore storage errors
    } finally {
      delete document.documentElement.dataset.auditSaved;
      setHydrated(true);
    }
  }, []);

  function saveWizardDraft(draft: WizardDraftState | null) {
    setWizardDraft(draft);
    writeWizardDraft(draft);
  }

  function clearWizardDraft() {
    setWizardDraft(null);
    writeWizardDraft(null);
  }

  // BRAK automatycznego zapisu w useEffect — zapis wyłącznie na jawnej akcji użytkownika!

  function persist(next: Partial<PersistedAuditV2>) {
    const payload: PersistedAuditV2 = {
      schemaVersion: 2,
      completedWizard: next.completedWizard ?? completedWizard,
      presetId: next.presetId ?? presetId,
      survey: next.survey ?? survey,
      items: next.items ?? items,
      targetBillPln:
        'targetBillPln' in next ? (next.targetBillPln ?? null) : savedTargetBillPln,
    };
    writeV2(payload);
  }

  function completeWizard(
    nextSurvey: HomeSurveyProfile,
    nextItems: ApplianceUserState[],
    nextTargetBillPln: number | null,
  ) {
    setSurvey(nextSurvey);
    setItems(nextItems);
    setPresetId('custom');
    setCompletedWizard(true);
    setMigratedFromV1(false);
    setSavedTargetBillPln(nextTargetBillPln);
    clearWizardDraft();
    persist({
      completedWizard: true,
      presetId: 'custom',
      survey: nextSurvey,
      items: nextItems,
      targetBillPln: nextTargetBillPln,
    });
  }

  function skipToExample(
    nextPreset: Exclude<HomeAuditPresetId, 'custom'> = 'flat_family',
  ) {
    const nextItems = buildPresetInventory(nextPreset);
    const nextSurvey: HomeSurveyProfile = {
      housing: nextPreset.startsWith('house')
        ? 'house'
        : nextPreset === 'flat_studio'
          ? 'studio'
          : 'flat',
      residents:
        nextPreset === 'flat_studio'
          ? 1
          : nextPreset === 'flat_small'
            ? 2
            : nextPreset === 'flat_family'
              ? 3
              : 4,
      heating: nextPreset === 'house_heat_ev' ? 'heat_pump' : 'district_gas',
      waterHeating: 'non_electric',
      cooking: 'electric',
      lifestyle: 'standard',
    };
    setPresetId(nextPreset);
    setSurvey(nextSurvey);
    setItems(nextItems);
    setCompletedWizard(true);
    setMigratedFromV1(false);
    clearWizardDraft();
    persist({
      completedWizard: true,
      presetId: nextPreset,
      survey: nextSurvey,
      items: nextItems,
    });
  }

  function applyPreset(next: Exclude<HomeAuditPresetId, 'custom'>) {
    skipToExample(next);
  }

  function toggleAppliance(
    id: ApplianceId,
    options?: { markCompleted?: boolean },
  ) {
    const nextItems = items.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item,
    );
    const nextCompleted =
      options?.markCompleted === false ? completedWizard : true;
    setPresetId('custom');
    setItems(nextItems);
    setCompletedWizard(nextCompleted);
    if (nextCompleted) {
      persist({ completedWizard: true, presetId: 'custom', items: nextItems });
    }
  }

  function updateAppliance(
    id: ApplianceId,
    patch: Partial<Pick<ApplianceUserState, 'tier' | 'usage' | 'customAnnualKwh'>>,
  ) {
    const spec = APPLIANCE_MAP[id];
    const nextItems = items.map((item) => {
      if (item.id !== id) return item;
      const nextUsage =
        patch.usage !== undefined
          ? Math.max(spec.minUsage, Math.min(spec.maxUsage, patch.usage))
          : item.usage;
      const nextCustom =
        'customAnnualKwh' in patch ? patch.customAnnualKwh : item.customAnnualKwh;
      return {
        ...item,
        tier: patch.tier ?? item.tier,
        usage: nextUsage,
        customAnnualKwh: nextCustom,
      };
    });
    setPresetId('custom');
    setItems(nextItems);
    setCompletedWizard(true);
    persist({ completedWizard: true, presetId: 'custom', items: nextItems });
  }

  function saveTargetBill(val: number | null) {
    setSavedTargetBillPln(val);
    if (completedWizard) {
      persist({ targetBillPln: val });
    }
  }

  function dismissMigrationNotice() {
    setMigratedFromV1(false);
    persist({ completedWizard: true });
  }

  function restoreSnapshot(snap: HomeInventorySnapshot) {
    setPresetId(snap.presetId);
    setSurvey(snap.survey);
    setItems(snap.items);
    setCompletedWizard(snap.completedWizard);
    clearWizardDraft();
    persist({
      presetId: snap.presetId,
      survey: snap.survey,
      items: snap.items,
      completedWizard: snap.completedWizard,
    });
  }

  function replaceItems(nextItems: ApplianceUserState[]) {
    setPresetId('custom');
    setItems(nextItems);
    setCompletedWizard(true);
    persist({ completedWizard: true, presetId: 'custom', items: nextItems });
  }

  return {
    presetId,
    survey,
    items,
    completedWizard,
    migratedFromV1,
    savedTargetBillPln,
    wizardDraft,
    hydrated,
    completeWizard,
    skipToExample,
    applyPreset,
    toggleAppliance,
    updateAppliance,
    replaceItems,
    saveTargetBill,
    dismissMigrationNotice,
    restoreSnapshot,
    saveWizardDraft,
    clearWizardDraft,
  };
}
