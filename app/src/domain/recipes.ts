import type { Dish } from '../data/dishes';
import { stepFor } from './foods';
import { itemsMacros } from './nutrition';
import type { FoodItem, Macros, Recipe } from './types';

export function recipeTotals(r: Pick<Recipe, 'ingredients'>): Macros {
  return itemsMacros(r.ingredients);
}

/** Macros for one serving. */
export function recipePerServing(r: Pick<Recipe, 'ingredients' | 'servings'>): Macros {
  const t = itemsMacros(r.ingredients);
  const n = Math.max(1, r.servings);
  return { kcal: t.kcal / n, protein: t.protein / n, carbs: t.carbs / n, fat: t.fat / n, fiber: t.fiber / n, sugar: t.sugar / n, sodiumMg: t.sodiumMg / n };
}

/** One serving of a saved dish as a loggable food item. */
export function recipeServingItem(r: Recipe, id: string): FoodItem {
  const total = r.ingredients.reduce((g, i) => g + i.grams, 0) || 1;
  const m = itemsMacros(r.ingredients);
  const grams = Math.round(total / Math.max(1, r.servings));
  const k = 100 / total;
  return {
    id,
    name: r.name,
    nameLocal: r.nameLocal,
    grams,
    per100: { kcal: m.kcal * k, protein: m.protein * k, carbs: m.carbs * k, fat: m.fat * k, fiber: m.fiber * k },
    source: 'recipe',
    sourceLabel: 'My menu',
    confidence: 0.9,
    step: stepFor(grams, m.kcal * k),
  };
}


/** Saved dishes appear in tomorrow's plan as cook-at-home options for lunch and dinner. */
export function recipeDishes(recipes: Recipe[]): Dish[] {
  const out: Dish[] = [];
  for (const r of recipes) {
    const m = recipePerServing(r);
    const price = Math.round(r.ingredients.reduce((s, i) => s + (i.priceHint ?? 0), 0) / Math.max(1, r.servings));
    for (const slot of ['lunch', 'dinner'] as const) {
      out.push({
        id: `r_${r.id}_${slot}`,
        slot,
        name: r.name,
        nameLocal: r.nameLocal,
        cuisine: r.cuisine,
        where: 'home',
        whereLabel: 'My menu · cook at home',
        price,
        kcal: Math.round(m.kcal),
        protein: Math.round(m.protein),
        carbs: Math.round(m.carbs),
        fat: Math.round(m.fat),
        ingredients: r.ingredients.map((i) => ({ name: i.name, qty: `${Math.round(i.grams / Math.max(1, r.servings))} g`, aisle: i.aisle ?? 'other', price: Math.round((i.priceHint ?? 0) / Math.max(1, r.servings)) })),
      });
    }
  }
  return out;
}
