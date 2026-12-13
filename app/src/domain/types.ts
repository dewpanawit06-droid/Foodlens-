/** Nutrients per 100 g (or per 100 ml for drinks). */
export interface Per100 {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  sodiumMg?: number;
}

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
}

export type ItemSource = 'reference' | 'ai' | 'label' | 'openfoodfacts' | 'recipe' | 'manual';

export interface FoodItem {
  id: string;
  name: string;
  nameLocal?: string;
  grams: number;
  per100: Per100;
  source: ItemSource;
  /** Human-readable source, e.g. "USDA-based reference" or "Claude estimate". */
  sourceLabel: string;
  /** 0..1 – how sure the estimate is. Drives the kcal range. */
  confidence: number;
  /** Not visible in photos (cooking oil, sugar in drinks). */
  hidden?: boolean;
  /** Step used by the +/- buttons. */
  step: number;
}

export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type MealKind = 'photo' | 'barcode' | 'pack' | 'manual' | 'buffet' | 'recipe';

export interface Meal {
  id: string;
  /** ISO timestamp of when it was eaten. */
  at: string;
  /** Local calendar day, YYYY-MM-DD, fixed at log time so travel doesn't move meals. */
  day: string;
  slot: Slot;
  kind: MealKind;
  title: string;
  titleLocal?: string;
  /** Cuisine code: THA, JPN, CHN, ITA… or OTH. */
  cuisine: string;
  items: FoodItem[];
  photoUri?: string;
  plateId?: string;
  note?: string;
}

export type DraftStatus = 'queued' | 'analyzing' | 'ready' | 'failed';

/** A photo waiting to become a meal. Never deleted until saved or discarded. */
export interface Draft {
  id: string;
  createdAt: string;
  day: string;
  photoUri: string;
  plateId?: string;
  mode: 'meal' | 'buffet' | 'pack';
  status: DraftStatus;
  attempts: number;
  nextAttemptAt?: string;
  error?: string;
  /** Filled once analysis succeeds. */
  result?: AnalysisResult;
  /** For buffet rounds: which session. */
  buffetId?: string;
}

export interface AnalysisResult {
  title: string;
  titleLocal?: string;
  cuisine: string;
  slotGuess?: Slot;
  items: FoodItem[];
  notes?: string;
  /** True when the photo doesn't look like food. */
  notFood?: boolean;
}

export interface Plate {
  id: string;
  name: string;
  shape: 'flat' | 'bowl';
  diameterCm: number;
  depthCm?: number;
  isDefault?: boolean;
}

export type Goal = 'lose' | 'keep' | 'gain';
export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';

export interface Profile {
  age: number;
  heightCm: number;
  weightKg: number;
  sex: Sex;
  goal: Goal;
  activity: Activity;
}

export interface Targets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  grams: number;
  per100: Per100;
  step: number;
  /** Optional unit display, e.g. 50 g per egg. */
  unitGrams?: number;
  unitName?: string;
  priceHint?: number;
  aisle?: 'meat' | 'produce' | 'pantry' | 'dairy' | 'other';
}

export interface Recipe {
  id: string;
  name: string;
  nameLocal?: string;
  cuisine: string;
  servings: number;
  ingredients: RecipeIngredient[];
  createdAt: string;
}

export interface BuffetRound {
  id: string;
  label: string;
  at: string;
  items: FoodItem[];
  /** Fraction left after eating, 0..1. */
  leftover: number;
  photoUri?: string;
}

export interface BuffetSession {
  id: string;
  name: string;
  startedAt: string;
  rounds: BuffetRound[];
  /** Tap-counted pieces (sushi etc). */
  counters: { id: string; name: string; kcalEach: number; proteinEach: number; carbsEach: number; fatEach: number; count: number }[];
  /** Cook-at-table pot shared with others. */
  pot: { items: FoodItem[]; shareWith: number; extrasKcal: number };
  finishedAt?: string;
}

export interface UsageMonth {
  month: string; // YYYY-MM
  calls: number;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}
