import { addDays, daysBetween } from './dates';
import type { Meal } from './types';

export interface StreakInfo {
  current: number;
  best: number;
  /** Days (YYYY-MM-DD) saved by a weekly freeze. */
  frozen: string[];
  loggedToday: boolean;
}

/**
 * A day counts when at least one meal is logged.
 * One missed day per ISO-ish 7-day window is forgiven by a "freeze",
 * so a single slip doesn't wipe a long streak. A streak that hasn't
 * been logged today yet is still alive (it ends only after a full missed day).
 */
export function computeStreak(meals: Pick<Meal, 'day'>[], today: string): StreakInfo {
  const days = new Set(meals.map((m) => m.day));
  const loggedToday = days.has(today);

  const walk = (start: string): { len: number; frozen: string[] } => {
    let len = 0;
    const frozen: string[] = [];
    let lastFreeze: string | null = null;
    let d = start;
    // Hard cap: 10 years.
    for (let i = 0; i < 3660; i++) {
      if (days.has(d)) {
        len++;
      } else {
        const canFreeze = len > 0 && (lastFreeze === null || daysBetween(d, lastFreeze) >= 7) && days.has(addDays(d, -1));
        if (!canFreeze) break;
        frozen.push(d);
        lastFreeze = d;
      }
      d = addDays(d, -1);
    }
    return { len, frozen };
  };

  const start = loggedToday ? today : addDays(today, -1);
  const cur = walk(start);

  // Best streak: scan each run start.
  let best = cur.len;
  const sorted = [...days].sort();
  for (const d of sorted) {
    if (!days.has(addDays(d, 1))) {
      // d is the end of a run
      best = Math.max(best, walk(d).len);
    }
  }
  return { current: cur.len, best, frozen: cur.frozen, loggedToday };
}

export interface Cuisine {
  code: string;
  name: string;
}

export const CUISINES: Cuisine[] = [
  { code: 'THA', name: 'Thai' },
  { code: 'JPN', name: 'Japanese' },
  { code: 'CHN', name: 'Chinese' },
  { code: 'KOR', name: 'Korean' },
  { code: 'VNM', name: 'Vietnamese' },
  { code: 'IND', name: 'Indian' },
  { code: 'MYS', name: 'Malaysian' },
  { code: 'IDN', name: 'Indonesian' },
  { code: 'PHL', name: 'Filipino' },
  { code: 'ITA', name: 'Italian' },
  { code: 'FRA', name: 'French' },
  { code: 'ESP', name: 'Spanish' },
  { code: 'GRC', name: 'Greek' },
  { code: 'MEX', name: 'Mexican' },
  { code: 'USA', name: 'American' },
  { code: 'MEA', name: 'Middle Eastern' },
  { code: 'TUR', name: 'Turkish' },
  { code: 'DEU', name: 'German' },
  { code: 'GBR', name: 'British' },
  { code: 'BRA', name: 'Brazilian' },
];

export function cuisineName(code: string): string {
  return CUISINES.find((c) => c.code === code)?.name ?? 'Other';
}

export interface Stamp {
  code: string;
  name: string;
  count: number;
  firstDay?: string;
}

/** Passport: one stamp per cuisine, with meal counts. */
export function passport(meals: Pick<Meal, 'cuisine' | 'day'>[]): Stamp[] {
  return CUISINES.map((c) => {
    const ms = meals.filter((m) => m.cuisine === c.code);
    const first = ms.map((m) => m.day).sort()[0];
    return { code: c.code, name: c.name, count: ms.length, firstDay: first };
  });
}

/** True when this meal's cuisine has never been logged before (a new stamp). */
export function isNewStamp(meals: Pick<Meal, 'cuisine' | 'id'>[], meal: Pick<Meal, 'cuisine' | 'id'>): boolean {
  if (!CUISINES.some((c) => c.code === meal.cuisine)) return false;
  return !meals.some((m) => m.id !== meal.id && m.cuisine === meal.cuisine);
}

export function cuisinesInRange(meals: Pick<Meal, 'cuisine' | 'day'>[], from: string, to: string): string[] {
  const set = new Set<string>();
  for (const m of meals) if (m.day >= from && m.day <= to && CUISINES.some((c) => c.code === m.cuisine)) set.add(m.cuisine);
  return [...set];
}
