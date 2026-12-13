import { reconcile, stepFor } from '../domain/foods';
import { sanitizePer100 } from '../domain/nutrition';
import type { AnalysisResult, FoodItem, Per100, Slot } from '../domain/types';
import type { LabelReading, MealAnalysis } from './ai-schema';

const per100Of = (x: {
  kcalPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
  fiberPer100: number;
  sugarPer100: number;
  sodiumMgPer100: number;
}): Per100 =>
  sanitizePer100({
    kcal: x.kcalPer100,
    protein: x.proteinPer100,
    carbs: x.carbsPer100,
    fat: x.fatPer100,
    fiber: x.fiberPer100,
    sugar: x.sugarPer100,
    sodiumMg: x.sodiumMgPer100,
  });

/** Turn Claude's meal analysis into reviewed items (merged with the reference table). */
export function mapMealAnalysis(a: MealAnalysis, newId: () => string): AnalysisResult {
  if (!a.isFood) return { title: 'Not food', cuisine: 'OTH', items: [], notFood: true, notes: a.notes || undefined };
  const items: FoodItem[] = a.items
    .filter((it) => it.name.trim() && it.grams > 0)
    .map((it) => {
      const grams = Math.round(Math.min(2000, it.grams));
      const base: FoodItem = {
        id: newId(),
        name: it.name.trim(),
        nameLocal: it.nameLocal?.trim() || undefined,
        grams,
        per100: per100Of(it),
        source: 'ai',
        sourceLabel: it.hidden ? 'Typical recipe (hidden, est.)' : 'Claude estimate',
        confidence: Math.min(1, Math.max(0, it.confidence)),
        hidden: it.hidden,
        step: 0,
      };
      const r = it.hidden ? { ...base, per100: sanitizePer100(base.per100) } : reconcile(base);
      return { ...r, step: stepFor(r.grams, r.per100.kcal) };
    });
  // Visible food first, hidden extras last.
  items.sort((x, y) => Number(!!x.hidden) - Number(!!y.hidden));
  return {
    title: a.title.trim() || items[0]?.name || 'Meal',
    titleLocal: a.titleLocal?.trim() || undefined,
    cuisine: a.cuisine || 'OTH',
    slotGuess: a.slotGuess === 'unknown' ? undefined : (a.slotGuess as Slot),
    items,
    notes: a.notes?.trim() || undefined,
  };
}

export interface PackInfo {
  name: string;
  brand?: string;
  packGrams: number;
  pieces?: number;
  pieceName?: string;
  per100: Per100;
  source: 'label' | 'openfoodfacts';
  estimated?: boolean;
  barcode?: string;
}

export function mapLabel(l: LabelReading): PackInfo | null {
  if (!l.isLabel && !l.productName) return null;
  return {
    name: l.productName.trim() || 'Snack',
    brand: l.brand.trim() || undefined,
    packGrams: l.packGrams > 0 ? l.packGrams : 100,
    pieces: l.pieces > 1 ? Math.round(l.pieces) : undefined,
    pieceName: l.pieceName.trim() || undefined,
    per100: per100Of(l),
    source: 'label',
    estimated: l.estimated,
  };
}
