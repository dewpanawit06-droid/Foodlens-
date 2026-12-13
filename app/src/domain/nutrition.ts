import type { FoodItem, Macros, Meal, Per100 } from './types';

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodiumMg: 0 };

export function itemMacros(item: Pick<FoodItem, 'grams' | 'per100'>): Macros {
  return scale(item.per100, item.grams);
}

export function scale(p: Per100, grams: number): Macros {
  const f = Math.max(0, grams) / 100;
  return {
    kcal: p.kcal * f,
    protein: p.protein * f,
    carbs: p.carbs * f,
    fat: p.fat * f,
    fiber: (p.fiber ?? 0) * f,
    sugar: (p.sugar ?? 0) * f,
    sodiumMg: (p.sodiumMg ?? 0) * f,
  };
}

export function add(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fiber: a.fiber + b.fiber,
    sugar: a.sugar + b.sugar,
    sodiumMg: a.sodiumMg + b.sodiumMg,
  };
}

export function times(m: Macros, k: number): Macros {
  return {
    kcal: m.kcal * k,
    protein: m.protein * k,
    carbs: m.carbs * k,
    fat: m.fat * k,
    fiber: m.fiber * k,
    sugar: m.sugar * k,
    sodiumMg: m.sodiumMg * k,
  };
}

export function itemsMacros(items: Pick<FoodItem, 'grams' | 'per100'>[]): Macros {
  return items.reduce((acc, it) => add(acc, itemMacros(it)), ZERO);
}

export function mealMacros(meal: Pick<Meal, 'items'>): Macros {
  return itemsMacros(meal.items);
}

export function dayMacros(meals: Pick<Meal, 'items'>[]): Macros {
  return meals.reduce((acc, m) => add(acc, mealMacros(m)), ZERO);
}

/**
 * Honest range for a set of items. Low-confidence items widen it.
 * At confidence 1 the spread is ±5 %; at 0 it is ±40 %.
 */
export function kcalRange(items: Pick<FoodItem, 'grams' | 'per100' | 'confidence'>[]): { low: number; high: number } {
  let low = 0;
  let high = 0;
  for (const it of items) {
    const k = itemMacros(it).kcal;
    const spread = 0.05 + (1 - clamp(it.confidence, 0, 1)) * 0.35;
    low += k * (1 - spread);
    high += k * (1 + spread);
  }
  return { low: Math.round(low / 10) * 10, high: Math.round(high / 10) * 10 };
}

/** Sanity check: kcal implied by macros (4/4/9) vs stated kcal. */
export function atwaterKcal(p: Per100): number {
  return p.protein * 4 + p.carbs * 4 + p.fat * 9;
}

/** Fix per-100 values that are physically impossible (e.g. > 100 g of macros per 100 g). */
export function sanitizePer100(p: Per100): Per100 {
  const nn = (v: number | undefined) => (v == null || !Number.isFinite(v) || v < 0 ? 0 : v);
  let protein = nn(p.protein);
  let carbs = nn(p.carbs);
  let fat = nn(p.fat);
  const sum = protein + carbs + fat;
  if (sum > 100) {
    const k = 100 / sum;
    protein *= k;
    carbs *= k;
    fat *= k;
  }
  let kcal = nn(p.kcal);
  const implied = protein * 4 + carbs * 4 + fat * 9;
  // If kcal is missing or wildly off (>35 %), trust the macros.
  if (kcal === 0 || (implied > 0 && Math.abs(kcal - implied) / implied > 0.35)) kcal = implied;
  kcal = Math.min(kcal, 900);
  return {
    kcal,
    protein,
    carbs,
    fat,
    fiber: p.fiber != null ? nn(p.fiber) : undefined,
    sugar: p.sugar != null ? nn(p.sugar) : undefined,
    sodiumMg: p.sodiumMg != null ? nn(p.sodiumMg) : undefined,
  };
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function r0(v: number): number {
  return Math.round(v);
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
