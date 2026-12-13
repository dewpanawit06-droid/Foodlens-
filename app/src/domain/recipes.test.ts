/// <reference types="jest" />
import { plateLine } from './plates';
import { recipeDishes, recipePerServing, recipeServingItem } from './recipes';
import type { Recipe } from './types';

const r: Recipe = {
  id: 'r1',
  name: 'Kra pao gai',
  cuisine: 'THA',
  servings: 2,
  createdAt: '2026-12-01T00:00:00Z',
  ingredients: [
    { id: 'a', name: 'Chicken breast', grams: 300, per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 }, step: 50, aisle: 'meat', priceHint: 90 },
    { id: 'b', name: 'Cooking oil', grams: 20, per100: { kcal: 884, protein: 0, carbs: 0, fat: 100 }, step: 5, aisle: 'pantry', priceHint: 4 },
  ],
};

describe('recipes', () => {
  it('splits totals per serving', () => {
    const m = recipePerServing(r);
    expect(Math.round(m.kcal)).toBe(Math.round((495 + 176.8) / 2));
    expect(Math.round(m.protein)).toBe(47);
  });

  it('turns one serving into a food item with the same kcal', () => {
    const it = recipeServingItem(r, 'x');
    expect(it.grams).toBe(160);
    expect(Math.round((it.per100.kcal * it.grams) / 100)).toBe(Math.round(recipePerServing(r).kcal));
    expect(it.source).toBe('recipe');
  });

  it('offers saved dishes for lunch and dinner with per-serving price and ingredients', () => {
    const ds = recipeDishes([r]);
    expect(ds.map((d) => d.slot)).toEqual(['lunch', 'dinner']);
    expect(ds[0].price).toBe(47);
    expect(ds[0].ingredients?.[0]).toEqual({ name: 'Chicken breast', qty: '150 g', aisle: 'meat', price: 45 });
  });

  it('handles zero servings safely', () => {
    expect(Number.isFinite(recipePerServing({ ...r, servings: 0 }).kcal)).toBe(true);
  });
});

describe('plates', () => {
  it('describes plates and bowls', () => {
    expect(plateLine({ id: 'p', name: 'x', shape: 'flat', diameterCm: 26 })).toBe('Flat · 26 cm across');
    expect(plateLine({ id: 'p', name: 'x', shape: 'bowl', diameterCm: 12, depthCm: 6 })).toBe('Bowl · 12 cm across, 6 cm deep');
  });
});
