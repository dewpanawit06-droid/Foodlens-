import { sanitizePer100 } from '../domain/nutrition';
import type { PackInfo } from './ai-map';

/**
 * Open Food Facts product lookup (free, worldwide, ODbL licence).
 * https://openfoodfacts.github.io/openfoodfacts-server/api/
 */
const BASE = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'product_name,product_name_en,product_name_th,brands,quantity,product_quantity,nutriments,serving_size';

interface OffNutriments {
  'energy-kcal_100g'?: number;
  energy_100g?: number; // kJ
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
  fiber_100g?: number;
  sugars_100g?: number;
  sodium_100g?: number; // grams
}

interface OffProduct {
  product_name?: string;
  product_name_en?: string;
  product_name_th?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: number | string;
  nutriments?: OffNutriments;
}

export function parseOffProduct(code: string, p: OffProduct): PackInfo | null {
  const n = p.nutriments ?? {};
  const kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : undefined);
  if (kcal == null && n.proteins_100g == null && n.carbohydrates_100g == null) return null;
  const qty = Number(p.product_quantity) || parseGrams(p.quantity) || 100;
  return {
    name: (p.product_name_en || p.product_name || p.product_name_th || 'Product').trim(),
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    packGrams: qty,
    per100: sanitizePer100({
      kcal: kcal ?? 0,
      protein: n.proteins_100g ?? 0,
      carbs: n.carbohydrates_100g ?? 0,
      fat: n.fat_100g ?? 0,
      fiber: n.fiber_100g,
      sugar: n.sugars_100g,
      sodiumMg: n.sodium_100g != null ? n.sodium_100g * 1000 : undefined,
    }),
    source: 'openfoodfacts',
    barcode: code,
  };
}

/** "32 g", "330ml", "6 x 25 g" → grams. */
export function parseGrams(q?: string): number | undefined {
  if (!q) return undefined;
  const s = q.toLowerCase().replace(',', '.');
  const multi = s.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(g|ml)/);
  if (multi) return Number(multi[1]) * Number(multi[2]);
  const kg = s.match(/(\d+(?:\.\d+)?)\s*(kg|l)\b/);
  if (kg) return Number(kg[1]) * 1000;
  const g = s.match(/(\d+(?:\.\d+)?)\s*(g|ml)\b/);
  return g ? Number(g[1]) : undefined;
}

export async function lookupBarcode(code: string, fetcher: typeof fetch = fetch): Promise<PackInfo | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return null;
  const res = await fetcher(`${BASE}/${clean}.json?fields=${FIELDS}`, {
    headers: { 'User-Agent': 'FoodLens/1.0 (personal calorie tracker)' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts error ${res.status}`);
  const body = (await res.json()) as { status?: number; product?: OffProduct };
  if (body.status === 0 || !body.product) return null;
  return parseOffProduct(clean, body.product);
}
