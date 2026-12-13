import type { Slot } from '../domain/types';

/** One shopping ingredient for a cook-at-home dish (per serving). */
export interface DishIngredient {
  name: string;
  qty: string;
  aisle: 'meat' | 'produce' | 'pantry' | 'dairy' | 'other';
  price: number;
}

export interface Dish {
  id: string;
  slot: Slot;
  name: string;
  nameLocal?: string;
  cuisine: string;
  where: 'home' | 'out';
  /** Short hint, e.g. "Street stall" or "Cook at home · 15 min". */
  whereLabel: string;
  /** What to search for in maps / delivery apps. */
  search?: string;
  /** Typical price in the user's currency (defaults tuned for Thailand, ฿). */
  price: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: DishIngredient[];
}

export const DISHES: Dish[] = [
  // Breakfast
  { id: 'b_jok', slot: 'breakfast', name: 'Jok with pork & egg', nameLocal: 'โจ๊กหมูใส่ไข่', cuisine: 'THA', where: 'out', whereLabel: 'Street stall', search: 'jok congee', price: 45, kcal: 350, protein: 22, carbs: 45, fat: 9 },
  { id: 'b_tkg', slot: 'breakfast', name: 'Tamago kake gohan + miso', nameLocal: '卵かけご飯', cuisine: 'JPN', where: 'home', whereLabel: 'Cook at home · 5 min', price: 30, kcal: 420, protein: 20, carbs: 60, fat: 10,
    ingredients: [{ name: 'Eggs', qty: '2', aisle: 'meat', price: 10 }, { name: 'Jasmine rice', qty: '1 cup cooked', aisle: 'pantry', price: 8 }, { name: 'Miso paste', qty: '1 tbsp', aisle: 'pantry', price: 8 }] },
  { id: 'b_yogurt', slot: 'breakfast', name: 'Greek yogurt + granola', cuisine: 'OTH', where: 'out', whereLabel: 'Convenience store', search: 'convenience store', price: 65, kcal: 380, protein: 24, carbs: 45, fat: 11 },
  { id: 'b_eggs_toast', slot: 'breakfast', name: 'Eggs on toast + soy milk', cuisine: 'OTH', where: 'home', whereLabel: 'Cook at home · 10 min', price: 25, kcal: 400, protein: 22, carbs: 45, fat: 14,
    ingredients: [{ name: 'Eggs', qty: '2', aisle: 'meat', price: 10 }, { name: 'Wholegrain bread', qty: '2 slices', aisle: 'pantry', price: 8 }, { name: 'Soy milk', qty: '1 carton', aisle: 'dairy', price: 12 }] },
  { id: 'b_moo_ping', slot: 'breakfast', name: 'Moo ping + sticky rice', nameLocal: 'หมูปิ้งข้าวเหนียว', cuisine: 'THA', where: 'out', whereLabel: 'Street stall', search: 'moo ping', price: 40, kcal: 450, protein: 20, carbs: 55, fat: 16 },
  { id: 'b_oats', slot: 'breakfast', name: 'Oats with banana & peanut butter', cuisine: 'OTH', where: 'home', whereLabel: 'Cook at home · 5 min', price: 25, kcal: 420, protein: 14, carbs: 62, fat: 13,
    ingredients: [{ name: 'Rolled oats', qty: '60 g', aisle: 'pantry', price: 8 }, { name: 'Banana', qty: '1', aisle: 'produce', price: 5 }, { name: 'Peanut butter', qty: '1 tbsp', aisle: 'pantry', price: 6 }] },
  { id: 'b_onigiri', slot: 'breakfast', name: 'Salmon onigiri + latte', nameLocal: 'おにぎり', cuisine: 'JPN', where: 'out', whereLabel: 'Convenience store', search: 'convenience store', price: 75, kcal: 380, protein: 13, carbs: 55, fat: 11 },

  // Lunch
  { id: 'l_kmg', slot: 'lunch', name: 'Khao man gai', nameLocal: 'ข้าวมันไก่', cuisine: 'THA', where: 'out', whereLabel: 'Street stall', search: 'khao man gai chicken rice', price: 60, kcal: 600, protein: 35, carbs: 70, fat: 20 },
  { id: 'l_teriyaki', slot: 'lunch', name: 'Chicken teriyaki bento', nameLocal: '照り焼き弁当', cuisine: 'JPN', where: 'out', whereLabel: 'Food court', search: 'teriyaki bento', price: 120, kcal: 650, protein: 38, carbs: 80, fat: 16 },
  { id: 'l_minestrone', slot: 'lunch', name: 'Minestrone + grilled chicken', cuisine: 'ITA', where: 'out', whereLabel: 'Café', search: 'cafe grilled chicken', price: 220, kcal: 520, protein: 40, carbs: 45, fat: 18 },
  { id: 'l_kra_pao', slot: 'lunch', name: 'Basil chicken rice', nameLocal: 'ข้าวกะเพราไก่', cuisine: 'THA', where: 'home', whereLabel: 'Cook at home · 15 min', price: 45, kcal: 550, protein: 38, carbs: 65, fat: 14,
    ingredients: [{ name: 'Chicken breast', qty: '150 g', aisle: 'meat', price: 30 }, { name: 'Holy basil', qty: '1 handful', aisle: 'produce', price: 5 }, { name: 'Jasmine rice', qty: '1 cup cooked', aisle: 'pantry', price: 8 }, { name: 'Bird’s eye chili + garlic', qty: 'a few', aisle: 'produce', price: 5 }] },
  { id: 'l_fried_rice', slot: 'lunch', name: 'Egg fried rice + cucumber', nameLocal: 'ข้าวผัดไข่', cuisine: 'CHN', where: 'home', whereLabel: 'Cook at home · 10 min', price: 30, kcal: 560, protein: 18, carbs: 78, fat: 18,
    ingredients: [{ name: 'Eggs', qty: '2', aisle: 'meat', price: 10 }, { name: 'Jasmine rice', qty: '1.5 cups cooked', aisle: 'pantry', price: 10 }, { name: 'Cucumber', qty: '1', aisle: 'produce', price: 8 }] },
  { id: 'l_pho', slot: 'lunch', name: 'Pho bo', nameLocal: 'phở bò', cuisine: 'VNM', where: 'out', whereLabel: 'Restaurant', search: 'pho', price: 110, kcal: 480, protein: 30, carbs: 60, fat: 12 },
  { id: 'l_som_tam_gai', slot: 'lunch', name: 'Som tam + gai yang + sticky rice', nameLocal: 'ส้มตำไก่ย่าง', cuisine: 'THA', where: 'out', whereLabel: 'Isaan stall', search: 'som tam gai yang', price: 90, kcal: 620, protein: 38, carbs: 70, fat: 18 },
  { id: 'l_bibimbap', slot: 'lunch', name: 'Bibimbap', nameLocal: '비빔밥', cuisine: 'KOR', where: 'out', whereLabel: 'Restaurant', search: 'bibimbap', price: 180, kcal: 600, protein: 25, carbs: 85, fat: 16 },

  // Dinner
  { id: 'd_salmon', slot: 'dinner', name: 'Grilled salmon, rice & greens', cuisine: 'JPN', where: 'home', whereLabel: 'Cook at home · 20 min', price: 140, kcal: 620, protein: 40, carbs: 55, fat: 24,
    ingredients: [{ name: 'Salmon fillet', qty: '150 g', aisle: 'meat', price: 110 }, { name: 'Jasmine rice', qty: '1 cup cooked', aisle: 'pantry', price: 8 }, { name: 'Bok choy', qty: '1 bunch', aisle: 'produce', price: 20 }] },
  { id: 'd_tom_yum', slot: 'dinner', name: 'Tom yum goong + rice', nameLocal: 'ต้มยำกุ้ง', cuisine: 'THA', where: 'out', whereLabel: 'Restaurant', search: 'tom yum', price: 120, kcal: 450, protein: 28, carbs: 55, fat: 12 },
  { id: 'd_pasta', slot: 'dinner', name: 'Chicken tomato pasta', cuisine: 'ITA', where: 'home', whereLabel: 'Cook at home · 20 min', price: 70, kcal: 640, protein: 42, carbs: 80, fat: 15,
    ingredients: [{ name: 'Chicken breast', qty: '150 g', aisle: 'meat', price: 30 }, { name: 'Pasta', qty: '90 g dry', aisle: 'pantry', price: 15 }, { name: 'Tomato sauce', qty: '½ jar', aisle: 'pantry', price: 25 }] },
  { id: 'd_stirfry_tofu', slot: 'dinner', name: 'Tofu & veg stir-fry + rice', nameLocal: 'ผัดผักเต้าหู้', cuisine: 'CHN', where: 'home', whereLabel: 'Cook at home · 15 min', price: 45, kcal: 520, protein: 24, carbs: 68, fat: 16,
    ingredients: [{ name: 'Firm tofu', qty: '200 g', aisle: 'meat', price: 20 }, { name: 'Mixed vegetables', qty: '200 g', aisle: 'produce', price: 20 }, { name: 'Jasmine rice', qty: '1 cup cooked', aisle: 'pantry', price: 8 }] },
  { id: 'd_suki', slot: 'dinner', name: 'Suki nam with chicken', nameLocal: 'สุกี้น้ำไก่', cuisine: 'THA', where: 'out', whereLabel: 'Street stall', search: 'suki', price: 60, kcal: 380, protein: 30, carbs: 40, fat: 10 },
  { id: 'd_ramen', slot: 'dinner', name: 'Shoyu ramen', nameLocal: '醤油ラーメン', cuisine: 'JPN', where: 'out', whereLabel: 'Ramen shop', search: 'ramen', price: 220, kcal: 650, protein: 30, carbs: 80, fat: 22 },
  { id: 'd_green_curry', slot: 'dinner', name: 'Green curry chicken + rice', nameLocal: 'แกงเขียวหวานไก่', cuisine: 'THA', where: 'out', whereLabel: 'Curry-on-rice stall', search: 'green curry', price: 60, kcal: 640, protein: 30, carbs: 70, fat: 26 },

  // Snack
  { id: 's_fruit', slot: 'snack', name: 'Fruit cup (mango, papaya)', nameLocal: 'ผลไม้', cuisine: 'OTH', where: 'out', whereLabel: 'Fruit cart', search: 'fruit', price: 30, kcal: 120, protein: 1, carbs: 30, fat: 0 },
  { id: 's_yogurt', slot: 'snack', name: 'Greek yogurt + berries', cuisine: 'OTH', where: 'home', whereLabel: 'At home', price: 40, kcal: 180, protein: 15, carbs: 20, fat: 4,
    ingredients: [{ name: 'Greek yogurt', qty: '150 g', aisle: 'dairy', price: 30 }, { name: 'Berries', qty: 'a handful', aisle: 'produce', price: 10 }] },
  { id: 's_eggs', slot: 'snack', name: '2 boiled eggs', nameLocal: 'ไข่ต้ม', cuisine: 'OTH', where: 'out', whereLabel: 'Convenience store', search: 'convenience store', price: 20, kcal: 150, protein: 13, carbs: 1, fat: 10 },
  { id: 's_edamame', slot: 'snack', name: 'Edamame', nameLocal: '枝豆', cuisine: 'JPN', where: 'out', whereLabel: 'Convenience store', search: 'convenience store', price: 35, kcal: 150, protein: 13, carbs: 10, fat: 6 },
  { id: 's_soy_milk', slot: 'snack', name: 'Soy milk + banana', cuisine: 'OTH', where: 'out', whereLabel: 'Convenience store', search: 'convenience store', price: 30, kcal: 210, protein: 8, carbs: 38, fat: 4 },
  { id: 's_nuts', slot: 'snack', name: 'Handful of almonds', cuisine: 'OTH', where: 'home', whereLabel: 'At home', price: 20, kcal: 170, protein: 6, carbs: 6, fat: 15,
    ingredients: [{ name: 'Almonds', qty: '30 g', aisle: 'pantry', price: 20 }] },
];
