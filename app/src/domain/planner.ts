import { DISHES, type Dish, type DishIngredient } from '../data/dishes';
import type { Slot, Targets } from './types';

export const PLAN_SLOTS: { slot: Slot; time: string }[] = [
  { slot: 'breakfast', time: '7:30' },
  { slot: 'lunch', time: '12:00' },
  { slot: 'dinner', time: '18:30' },
  { slot: 'snack', time: '15:30' },
];

export type WhereFilter = 'mix' | 'home' | 'out';

export interface PlanInput {
  targets: Targets;
  /** Daily budget in the user's currency. 0 = no limit. */
  budget: number;
  where: WhereFilter;
  /** How short on protein the user was today (g). Positive → favour protein. */
  proteinGap: number;
  /** kcal over target today (positive) → plan a little lighter tomorrow, capped. */
  kcalOver: number;
  /** Shuffle seed. */
  seed: number;
  /** Locked choices per slot (dish id). */
  locked?: Partial<Record<Slot, string>>;
  /** Dish ids to avoid (recently eaten). */
  avoid?: string[];
  /** Extra dishes, e.g. the user's own recipes. */
  extra?: Dish[];
}

export interface Plan {
  dishes: Record<Slot, Dish>;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  cost: number;
  kcalTarget: number;
  overBudget: boolean;
}

/** Deterministic PRNG (mulberry32) so a given seed always gives the same plan. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function optionsFor(slot: Slot, input: Pick<PlanInput, 'where' | 'extra'>): Dish[] {
  const all = [...DISHES, ...(input.extra ?? [])].filter((d) => d.slot === slot);
  const filtered = input.where === 'mix' ? all : all.filter((d) => d.where === input.where);
  return filtered.length ? filtered : all;
}

/**
 * Pick one dish per slot, scoring every combination:
 *   - distance from the kcal target (lighter if the user went over today, max −300),
 *   - protein shortfall (weighted up when today was short),
 *   - budget overrun (heavy penalty),
 *   - small random jitter from the seed so Shuffle gives variety among good plans.
 */
export function makePlan(input: PlanInput): Plan {
  const rand = rng(input.seed * 7919 + 17);
  const kcalTarget = input.targets.kcal - Math.min(300, Math.max(0, input.kcalOver) * 0.5);
  const proteinWeight = input.proteinGap > 20 ? 3 : 1.5;
  const avoid = new Set(input.avoid ?? []);

  const lists = PLAN_SLOTS.map(({ slot }) => {
    const locked = input.locked?.[slot];
    const opts = optionsFor(slot, input);
    if (locked) {
      const d = [...DISHES, ...(input.extra ?? [])].find((x) => x.id === locked);
      if (d) return [{ d, j: 0 }];
    }
    return opts.map((d) => ({ d, j: rand() * 60 + (avoid.has(d.id) ? 80 : 0) }));
  });

  let best: { score: number; pick: Dish[] } | null = null;
  const pick: Dish[] = [];
  let jitter = 0;
  const walk = (i: number) => {
    if (i === lists.length) {
      const k = pick.reduce((s, d) => s + d.kcal, 0);
      const p = pick.reduce((s, d) => s + d.protein, 0);
      const cost = pick.reduce((s, d) => s + d.price, 0);
      const kcalPenalty = Math.abs(k - kcalTarget);
      const proteinPenalty = Math.max(0, input.targets.protein - p) * 4 * proteinWeight;
      const budgetPenalty = input.budget > 0 ? Math.max(0, cost - input.budget) * 6 : 0;
      const score = kcalPenalty + proteinPenalty + budgetPenalty + jitter;
      if (!best || score < best.score) best = { score, pick: [...pick] };
      return;
    }
    for (const { d, j } of lists[i]) {
      pick.push(d);
      jitter += j;
      walk(i + 1);
      jitter -= j;
      pick.pop();
    }
  };
  walk(0);

  const chosen = (best as { score: number; pick: Dish[] } | null)?.pick ?? lists.map((l) => l[0].d);
  const dishes = Object.fromEntries(PLAN_SLOTS.map(({ slot }, i) => [slot, chosen[i]])) as Record<Slot, Dish>;
  return summarize(dishes, input.budget, kcalTarget);
}

export function summarize(dishes: Record<Slot, Dish>, budget: number, kcalTarget: number): Plan {
  const list = Object.values(dishes);
  const cost = list.reduce((s, d) => s + d.price, 0);
  return {
    dishes,
    kcal: list.reduce((s, d) => s + d.kcal, 0),
    protein: list.reduce((s, d) => s + d.protein, 0),
    carbs: list.reduce((s, d) => s + d.carbs, 0),
    fat: list.reduce((s, d) => s + d.fat, 0),
    cost,
    kcalTarget: Math.round(kcalTarget),
    overBudget: budget > 0 && cost > budget,
  };
}

/** Next option in a slot after the current one (for the "swap" button). */
export function nextOption(slot: Slot, currentId: string, input: Pick<PlanInput, 'where' | 'extra'>): Dish {
  const opts = optionsFor(slot, input);
  const i = opts.findIndex((d) => d.id === currentId);
  return opts[(i + 1) % opts.length];
}

export interface ShoppingItem {
  key: string;
  name: string;
  qty: string;
  aisle: DishIngredient['aisle'];
  price: number;
  dishes: string[];
}

/** Merge ingredients of all cook-at-home dishes in a plan into one list. */
export function shoppingList(dishes: Dish[]): ShoppingItem[] {
  const map = new Map<string, ShoppingItem>();
  for (const d of dishes) {
    if (d.where !== 'home' || !d.ingredients) continue;
    for (const ing of d.ingredients) {
      const key = ing.name.toLowerCase();
      const cur = map.get(key);
      if (cur) {
        cur.qty = `${cur.qty} + ${ing.qty}`;
        cur.price += ing.price;
        if (!cur.dishes.includes(d.name)) cur.dishes.push(d.name);
      } else {
        map.set(key, { key, name: ing.name, qty: ing.qty, aisle: ing.aisle, price: ing.price, dishes: [d.name] });
      }
    }
  }
  const order = ['meat', 'produce', 'dairy', 'pantry', 'other'];
  return [...map.values()].sort((a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

export const AISLE_LABEL: Record<DishIngredient['aisle'], string> = {
  meat: 'MEAT, FISH & EGGS',
  produce: 'PRODUCE',
  dairy: 'DAIRY',
  pantry: 'PANTRY',
  other: 'OTHER',
};
