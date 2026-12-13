import { itemMacros, mealMacros } from './nutrition';
import type { Meal } from './types';

function esc(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One row per food item, with the meal it belongs to. */
export function mealsToCsv(meals: Meal[]): string {
  const head = ['day', 'time', 'slot', 'meal', 'cuisine', 'item', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'source'];
  const rows = [head.join(',')];
  const sorted = [...meals].sort((a, b) => a.at.localeCompare(b.at));
  for (const m of sorted) {
    for (const it of m.items) {
      const x = itemMacros(it);
      rows.push(
        [m.day, m.at, m.slot, m.title, m.cuisine, it.name, Math.round(it.grams), Math.round(x.kcal), x.protein.toFixed(1), x.carbs.toFixed(1), x.fat.toFixed(1), it.sourceLabel]
          .map(esc)
          .join(','),
      );
    }
  }
  return rows.join('\n') + '\n';
}

export function mealSummary(m: Meal): string {
  const t = mealMacros(m);
  return `${m.title}: ${Math.round(t.kcal)} kcal · P ${Math.round(t.protein)} · C ${Math.round(t.carbs)} · F ${Math.round(t.fat)}`;
}
