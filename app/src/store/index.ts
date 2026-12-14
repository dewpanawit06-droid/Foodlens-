import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { dayKey, monthKey } from '../domain/dates';
import { DEFAULT_PROFILE, suggestTargets } from '../domain/targets';
import type { BuffetSession, Draft, Meal, Plate, Profile, Recipe, Slot, Targets, UsageMonth } from '../domain/types';
import type { WhereFilter } from '../domain/planner';
import { newId } from '../utils/id';

export interface Settings {
  /** chat = paste the reply from your own Claude/Gemini app (free); direct = API key; proxy = your server. */
  aiMode: 'chat' | 'direct' | 'proxy';
  chatApp: 'claude' | 'gemini';
  proxyUrl: string;
  /** Optional shared secret your server checks (FOODLENS_APP_TOKEN). */
  proxyToken: string;
  monthlyCapUsd: number;
  currency: string;
  showLocalNames: boolean;
  addHiddenExtras: boolean;
  reminders: boolean;
}

export interface PlanPrefs {
  budget: number;
  where: WhereFilter;
  seed: number;
  locked: Partial<Record<Slot, string>>;
  /** Plan made for this day (resets daily). */
  forDay: string;
}

export interface State {
  onboarded: boolean;
  profile: Profile;
  targets: Targets;
  meals: Meal[];
  drafts: Draft[];
  plates: Plate[];
  recipes: Recipe[];
  buffet: BuffetSession | null;
  plan: PlanPrefs;
  shoppingDone: Record<string, boolean>;
  settings: Settings;
  usage: UsageMonth[];

  finishOnboarding: (profile: Profile, targets: Targets) => void;
  setTargets: (t: Targets) => void;
  setProfile: (p: Profile) => void;

  addMeal: (m: Meal) => void;
  updateMeal: (m: Meal) => void;
  deleteMeal: (id: string) => void;

  addDraft: (d: Draft) => void;
  updateDraft: (id: string, patch: Partial<Draft>) => void;
  removeDraft: (id: string) => void;

  savePlate: (p: Plate) => void;
  deletePlate: (id: string) => void;
  setDefaultPlate: (id: string) => void;

  saveRecipe: (r: Recipe) => void;
  deleteRecipe: (id: string) => void;

  setBuffet: (b: BuffetSession | null) => void;
  updateBuffet: (fn: (b: BuffetSession) => BuffetSession) => void;

  setPlan: (p: Partial<PlanPrefs>) => void;
  toggleShopping: (key: string) => void;
  setSettings: (s: Partial<Settings>) => void;
  addUsage: (inputTokens: number, outputTokens: number, usd: number) => void;

  wipe: () => void;
}

const DEFAULT_PLATES: Plate[] = [
  { id: 'plate-dinner', name: 'Dinner plate', shape: 'flat', diameterCm: 26, isDefault: true },
  { id: 'plate-rice-bowl', name: 'Rice bowl', shape: 'bowl', diameterCm: 12, depthCm: 6 },
];

export const DEFAULT_SETTINGS: Settings = {
  aiMode: 'chat',
  chatApp: 'claude',
  proxyUrl: '',
  proxyToken: '',
  monthlyCapUsd: 5,
  currency: '฿',
  showLocalNames: true,
  addHiddenExtras: true,
  reminders: false,
};

const initial = () => ({
  onboarded: false,
  profile: DEFAULT_PROFILE,
  targets: suggestTargets(DEFAULT_PROFILE),
  meals: [] as Meal[],
  drafts: [] as Draft[],
  plates: DEFAULT_PLATES,
  recipes: [] as Recipe[],
  buffet: null as BuffetSession | null,
  plan: { budget: 350, where: 'mix' as WhereFilter, seed: 1, locked: {}, forDay: '' },
  shoppingDone: {} as Record<string, boolean>,
  settings: DEFAULT_SETTINGS,
  usage: [] as UsageMonth[],
});

export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial(),

      finishOnboarding: (profile, targets) => set({ onboarded: true, profile, targets }),
      setTargets: (targets) => set({ targets }),
      setProfile: (profile) => set({ profile }),

      addMeal: (m) => set((s) => ({ meals: [...s.meals, m] })),
      updateMeal: (m) => set((s) => ({ meals: s.meals.map((x) => (x.id === m.id ? m : x)) })),
      deleteMeal: (id) => set((s) => ({ meals: s.meals.filter((x) => x.id !== id) })),

      addDraft: (d) => set((s) => ({ drafts: [...s.drafts, d] })),
      updateDraft: (id, patch) => set((s) => ({ drafts: s.drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
      removeDraft: (id) => set((s) => ({ drafts: s.drafts.filter((d) => d.id !== id) })),

      savePlate: (p) =>
        set((s) => {
          const exists = s.plates.some((x) => x.id === p.id);
          let plates = exists ? s.plates.map((x) => (x.id === p.id ? p : x)) : [...s.plates, p];
          if (p.isDefault) plates = plates.map((x) => ({ ...x, isDefault: x.id === p.id }));
          return { plates };
        }),
      deletePlate: (id) =>
        set((s) => {
          const plates = s.plates.filter((x) => x.id !== id);
          if (plates.length && !plates.some((x) => x.isDefault)) plates[0] = { ...plates[0], isDefault: true };
          return { plates };
        }),
      setDefaultPlate: (id) => set((s) => ({ plates: s.plates.map((x) => ({ ...x, isDefault: x.id === id })) })),

      saveRecipe: (r) => set((s) => ({ recipes: s.recipes.some((x) => x.id === r.id) ? s.recipes.map((x) => (x.id === r.id ? r : x)) : [...s.recipes, r] })),
      deleteRecipe: (id) => set((s) => ({ recipes: s.recipes.filter((x) => x.id !== id) })),

      setBuffet: (buffet) => set({ buffet }),
      updateBuffet: (fn) => set((s) => (s.buffet ? { buffet: fn(s.buffet) } : {})),

      setPlan: (p) => set((s) => ({ plan: { ...s.plan, ...p } })),
      toggleShopping: (key) => set((s) => ({ shoppingDone: { ...s.shoppingDone, [key]: !s.shoppingDone[key] } })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      addUsage: (inputTokens, outputTokens, usd) =>
        set((s) => {
          const month = monthKey();
          const cur = s.usage.find((u) => u.month === month) ?? { month, calls: 0, inputTokens: 0, outputTokens: 0, usd: 0 };
          const next = { ...cur, calls: cur.calls + 1, inputTokens: cur.inputTokens + inputTokens, outputTokens: cur.outputTokens + outputTokens, usd: cur.usd + usd };
          return { usage: [...s.usage.filter((u) => u.month !== month), next].slice(-24) };
        }),

      wipe: () => set({ ...initial() }),
    }),
    {
      name: 'foodlens-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        onboarded: s.onboarded,
        profile: s.profile,
        targets: s.targets,
        meals: s.meals,
        drafts: s.drafts,
        plates: s.plates,
        recipes: s.recipes,
        buffet: s.buffet,
        plan: s.plan,
        shoppingDone: s.shoppingDone,
        settings: s.settings,
        usage: s.usage,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

/** True once the persisted store has been read from disk. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}

export function monthUsage(usage: UsageMonth[]): UsageMonth {
  const m = monthKey();
  return usage.find((u) => u.month === m) ?? { month: m, calls: 0, inputTokens: 0, outputTokens: 0, usd: 0 };
}

export function mealsOn(meals: Meal[], day: string = dayKey()): Meal[] {
  return meals.filter((m) => m.day === day).sort((a, b) => a.at.localeCompare(b.at));
}

export { newId };
