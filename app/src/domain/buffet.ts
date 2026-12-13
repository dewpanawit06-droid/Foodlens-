import { add, itemsMacros, times, ZERO } from './nutrition';
import type { BuffetSession, FoodItem, Macros } from './types';

export function roundMacros(r: { items: FoodItem[]; leftover: number }): Macros {
  return times(itemsMacros(r.items), 1 - Math.min(1, Math.max(0, r.leftover)));
}

export function countersMacros(s: Pick<BuffetSession, 'counters'>): Macros {
  return s.counters.reduce(
    (acc, c) => add(acc, { kcal: c.kcalEach * c.count, protein: c.proteinEach * c.count, carbs: c.carbsEach * c.count, fat: c.fatEach * c.count, fiber: 0, sugar: 0, sodiumMg: 0 }),
    ZERO,
  );
}

/** Your share of the cook-at-table pot plus broth/sauce extras. */
export function potMacros(s: Pick<BuffetSession, 'pot'>): Macros {
  const share = Math.max(1, s.pot.shareWith);
  const m = times(itemsMacros(s.pot.items), 1 / share);
  return { ...m, kcal: m.kcal + s.pot.extrasKcal };
}

export function serveMacros(s: BuffetSession): Macros {
  return add(s.rounds.reduce((acc, r) => add(acc, roundMacros(r)), ZERO), countersMacros(s));
}

export function buffetTotal(s: BuffetSession): Macros {
  return add(serveMacros(s), potMacros(s));
}

/** Buffets are hard to judge — use a wider honest range (−12 % / +15 %). */
export function buffetRange(kcal: number): { low: number; high: number } {
  return { low: Math.round((kcal * 0.88) / 10) * 10, high: Math.round((kcal * 1.15) / 10) * 10 };
}

export function buffetCheer(total: number, room: number): string {
  const over = total - room;
  if (over > 500) return 'Feast mode! Tomorrow’s plan is already going lighter.';
  if (over > 0) return 'A little past today, no stress. Tomorrow goes lighter.';
  if (room - total < 250) return 'Nearly at today’s room. Dessert round?';
  return 'Plenty of room. Enjoy every round!';
}

/** Flatten a finished session into food items for one meal record. */
export function buffetToItems(s: BuffetSession, newId: () => string): FoodItem[] {
  const out: FoodItem[] = [];
  for (const r of s.rounds) {
    const k = 1 - Math.min(1, Math.max(0, r.leftover));
    for (const it of r.items) if (it.grams * k > 0) out.push({ ...it, id: newId(), grams: Math.round(it.grams * k) });
  }
  for (const c of s.counters) {
    if (c.count <= 0) continue;
    const g = 30 * c.count; // nominal 30 g a piece
    const per = (v: number) => (v * c.count * 100) / g;
    out.push({
      id: newId(),
      name: `${c.name} × ${c.count}`,
      grams: g,
      per100: { kcal: per(c.kcalEach), protein: per(c.proteinEach), carbs: per(c.carbsEach), fat: per(c.fatEach) },
      source: 'manual',
      sourceLabel: 'Counted pieces',
      confidence: 0.7,
      step: 30,
    });
  }
  const share = Math.max(1, s.pot.shareWith);
  for (const it of s.pot.items) out.push({ ...it, id: newId(), name: `${it.name} (your share)`, grams: Math.round(it.grams / share) });
  if (s.pot.extrasKcal > 0) {
    out.push({ id: newId(), name: 'Broth & dipping sauce (est.)', grams: 100, per100: { kcal: s.pot.extrasKcal, protein: 1, carbs: s.pot.extrasKcal / 8, fat: s.pot.extrasKcal / 18 }, source: 'manual', sourceLabel: 'Typical estimate', confidence: 0.5, hidden: true, step: 25 });
  }
  return out;
}
