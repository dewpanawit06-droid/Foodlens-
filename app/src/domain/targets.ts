import type { Activity, Profile, Targets } from './types';

const ACTIVITY: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

/** Mifflin–St Jeor BMR. */
export function bmr(p: Profile): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === 'male' ? base + 5 : base - 161;
}

export function tdee(p: Profile): number {
  return bmr(p) * ACTIVITY[p.activity];
}

/**
 * Daily targets from a profile.
 * - Lose: −400 kcal (moderate, sustainable); Gain: +300 kcal.
 * - Never below 1,200 kcal (women) / 1,500 kcal (men).
 * - Protein 1.6 g/kg (1.8 when losing), fat 28 % of kcal, carbs fill the rest.
 */
export function suggestTargets(p: Profile): Targets {
  let kcal = tdee(p);
  if (p.goal === 'lose') kcal -= 400;
  if (p.goal === 'gain') kcal += 300;
  const floor = p.sex === 'male' ? 1500 : 1200;
  kcal = Math.max(floor, Math.round(kcal / 10) * 10);
  const protein = Math.round(p.weightKg * (p.goal === 'lose' ? 1.8 : 1.6));
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat };
}

export const DEFAULT_PROFILE: Profile = {
  age: 28,
  heightCm: 172,
  weightKg: 70,
  sex: 'male',
  goal: 'keep',
  activity: 'light',
};
