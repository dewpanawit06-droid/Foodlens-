import { FOOD_ROWS } from '../data/foods';
import { itemMacros, sanitizePer100 } from './nutrition';
import type { FoodItem, Per100 } from './types';

export interface RefFood {
  id: string;
  name: string;
  nameLocal: string;
  cuisine: string;
  per100: Per100;
  aliases: string[];
}

export const REF_FOODS: RefFood[] = FOOD_ROWS.map(([id, name, nameLocal, cuisine, kcal, protein, carbs, fat, fiber, aliases]) => ({
  id,
  name,
  nameLocal,
  cuisine,
  per100: { kcal, protein, carbs, fat, fiber },
  aliases,
}));

const BY_ID = new Map(REF_FOODS.map((f) => [f.id, f]));
export function refById(id: string): RefFood | undefined {
  return BY_ID.get(id);
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['with', 'and', 'the', 'a', 'of', 'in', 'on', 'cooked', 'fresh', 'plain', 'side', 'small', 'large', 'bowl', 'plate', 'est', 'hidden']);

function tokens(s: string): string[] {
  return normalize(s)
    .split(' ')
    .filter((t) => t && !STOP.has(t));
}

/**
 * Score how well a free-text name matches a reference food (0..1).
 * Exact alias / name hits score 1; otherwise token overlap (Dice).
 */
export function matchScore(query: string, food: RefFood): number {
  const q = normalize(query);
  if (!q) return 0;
  const names = [food.name, food.nameLocal, ...food.aliases].filter(Boolean).map(normalize);
  if (names.includes(q)) return 1;
  // Local-script (e.g. Thai) exact substring hit
  if (food.nameLocal && q.includes(normalize(food.nameLocal)) && normalize(food.nameLocal).length >= 3) return 0.95;
  const qt = new Set(tokens(query));
  if (qt.size === 0) return 0;
  let best = 0;
  for (const n of names) {
    const nt = new Set(tokens(n));
    if (nt.size === 0) continue;
    let inter = 0;
    for (const t of qt) if (nt.has(t)) inter++;
    const dice = (2 * inter) / (qt.size + nt.size);
    // All alias tokens present in the query is a strong signal ("pad kra pao gai + egg").
    const covers = inter === nt.size ? 0.15 : 0;
    best = Math.max(best, Math.min(1, dice + covers));
  }
  return best;
}

export function findFood(query: string, minScore = 0.6): { food: RefFood; score: number } | null {
  let best: { food: RefFood; score: number } | null = null;
  for (const f of REF_FOODS) {
    const s = matchScore(query, f);
    if (s > (best?.score ?? 0)) best = { food: f, score: s };
  }
  return best && best.score >= minScore ? best : null;
}

export function searchFoods(query: string, limit = 12): RefFood[] {
  const q = normalize(query);
  if (!q) return REF_FOODS.slice(0, limit);
  return REF_FOODS.map((f) => {
    const names = [f.name, f.nameLocal, ...f.aliases].map(normalize);
    const prefix = names.some((n) => n.startsWith(q)) ? 0.5 : names.some((n) => n.includes(q)) ? 0.3 : 0;
    return { f, s: matchScore(query, f) + prefix };
  })
    .filter((x) => x.s > 0.25)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.f);
}

/**
 * Combine an AI estimate with the reference table.
 * - If a confident table match exists and its kcal/100 g agrees with the AI within 40 %,
 *   use the table values (more consistent) and keep the AI's grams.
 * - If they disagree by more than 40 %, the AI saw something specific (extra oil, a
 *   different recipe), so keep the AI values but mention the table.
 */
export function reconcile(item: FoodItem): FoodItem {
  const per100 = sanitizePer100(item.per100);
  const base: FoodItem = { ...item, per100 };
  if (item.source !== 'ai') return base;
  const hit = findFood(item.name, 0.72) ?? (item.nameLocal ? findFood(item.nameLocal, 0.9) : null);
  if (!hit) return base;
  const ref = hit.food.per100;
  const diff = Math.abs(ref.kcal - per100.kcal) / Math.max(ref.kcal, per100.kcal, 1);
  if (diff > 0.4) return { ...base, sourceLabel: 'Claude estimate (differs from typical recipe)' };
  return {
    ...base,
    per100: { ...ref },
    nameLocal: item.nameLocal || hit.food.nameLocal || undefined,
    source: 'reference',
    sourceLabel: 'Food Lens reference (USDA-based)',
    confidence: Math.min(1, item.confidence + 0.1),
  };
}

export function itemFromRef(ref: RefFood, grams: number, id: string): FoodItem {
  return {
    id,
    name: ref.name,
    nameLocal: ref.nameLocal || undefined,
    grams,
    per100: { ...ref.per100 },
    source: 'reference',
    sourceLabel: 'Food Lens reference (USDA-based)',
    confidence: 0.8,
    step: stepFor(grams, ref.per100.kcal),
  };
}

/** Sensible +/- step: smaller for calorie-dense foods. */
export function stepFor(grams: number, kcalPer100: number): number {
  if (kcalPer100 >= 600) return 5;
  if (grams <= 30) return 5;
  if (grams <= 120) return 10;
  return 25;
}

export function itemKcal(item: FoodItem): number {
  return Math.round(itemMacros(item).kcal);
}
