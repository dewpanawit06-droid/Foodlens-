import { z } from 'zod';

import { CUISINES } from '../domain/streak';

export const MODEL = 'claude-opus-5-5';
/** USD per million tokens for MODEL (input, output). */
export const PRICE = { input: 4, output: 20 };

const cuisineCodes = ['OTH', ...CUISINES.map((c) => c.code)] as [string, ...string[]];

const Item = z.object({
  name: z.string().describe('Short English name of this component, e.g. "Jasmine rice" or "Fried egg (khai dao)"'),
  nameLocal: z.string().describe('Name in the local script of the cuisine (Thai, Japanese, Chinese, Korean…), or "" if English'),
  grams: z.number().describe('Estimated grams on the plate (as eaten, cooked weight)'),
  kcalPer100: z.number(),
  proteinPer100: z.number(),
  carbsPer100: z.number(),
  fatPer100: z.number(),
  fiberPer100: z.number(),
  sugarPer100: z.number(),
  sodiumMgPer100: z.number(),
  confidence: z.number().describe('0 to 1: how sure you are of grams AND nutrients together'),
  hidden: z.boolean().describe('True for things not visible in the photo but almost certainly present, like cooking oil, coconut milk or sugar in a drink'),
});

export const MealAnalysisSchema = z.object({
  isFood: z.boolean().describe('False if the photo does not show food or drink'),
  title: z.string().describe('Short dish title, e.g. "Pad kra pao gai + egg"'),
  titleLocal: z.string().describe('Dish title in local script, or ""'),
  cuisine: z.enum(cuisineCodes),
  slotGuess: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'unknown']),
  items: z.array(Item),
  notes: z.string().describe('One short sentence for the user about anything uncertain, or ""'),
});
export type MealAnalysis = z.infer<typeof MealAnalysisSchema>;

export const LabelSchema = z.object({
  isLabel: z.boolean().describe('False if no nutrition label or pack front can be read'),
  productName: z.string(),
  brand: z.string(),
  packGrams: z.number().describe('Net weight of the whole pack in grams (or ml); 0 if unknown'),
  pieces: z.number().describe('Number of pieces/sheets/biscuits in the pack if printed or obvious; 0 if unknown'),
  pieceName: z.string().describe('What one piece is called, e.g. "sheets", "biscuits", or ""'),
  kcalPer100: z.number().describe('Converted to per 100 g even if the label shows per serving'),
  proteinPer100: z.number(),
  carbsPer100: z.number(),
  fatPer100: z.number(),
  fiberPer100: z.number(),
  sugarPer100: z.number(),
  sodiumMgPer100: z.number(),
  estimated: z.boolean().describe('True if values were estimated from the product type because the label was unreadable'),
});
export type LabelReading = z.infer<typeof LabelSchema>;

export const PlateSchema = z.object({
  cardFound: z.boolean().describe('True if a standard bank card (85.6 × 54 mm) is visible next to the plate'),
  shape: z.enum(['flat', 'bowl']),
  diameterCm: z.number().describe('Outer rim diameter in cm, measured using the card as scale'),
  depthCm: z.number().describe('Depth in cm for bowls, 0 for flat plates'),
  confidence: z.number(),
});
export type PlateReading = z.infer<typeof PlateSchema>;

export const SYSTEM_MEAL = `You are Food Lens, a careful nutrition analyst for a calorie-tracking app used for international food, especially Thai, Japanese, Chinese, Korean, Vietnamese, Indian and Western dishes.

From one meal photo:
1. Identify each distinct component separately (e.g. "basil chicken stir-fry", "jasmine rice", "fried egg"), not one blended dish, unless it is a soup or a dish that cannot be separated.
2. Estimate grams of each as eaten. Use the plate or bowl size you are given as a ruler; otherwise assume a 26 cm dinner plate. Typical Thai street-food plates are 22 cm. Think about depth and piling, not just area.
3. Give nutrients per 100 g for each component as cooked and served, from standard composition data (USDA FoodData Central, Thai Food Composition Table INMU, Japanese Standard Tables). Use typical street-food or restaurant recipes for the region.
4. Add hidden components that photos cannot show but the recipe almost always contains: cooking oil for stir-fries and fried eggs, coconut milk in curries, sugar in Thai iced drinks, mayo in sushi rolls. Mark them hidden: true with a realistic amount.
5. Give a local-script name for Asian dishes (ผัดกะเพราไก่, 親子丼, 宫保鸡丁…).
6. Be honest about uncertainty through the confidence field. Never inflate precision.
Keep names short. Return only the structured result.`;

export const SYSTEM_LABEL = `You read packaged-food photos for a calorie-tracking app. Read the nutrition facts panel (any language: Thai, Japanese, Chinese, Korean, English…) and the net weight. Always convert to per 100 g (or per 100 ml). If the label gives per serving, divide by the serving size and multiply by 100. If only the pack front is visible and no panel can be read, estimate from the product type and set estimated: true. Return only the structured result.`;

export const SYSTEM_PLATE = `You measure dishes for a food-tracking app. The photo shows an empty plate or bowl from above with a standard ID-1 bank card (85.6 mm × 53.98 mm) next to it on the same surface. Use the card's long edge as the scale to measure the plate's outer diameter in cm. Say whether it is a flat plate or a bowl and estimate bowl depth from any side cues. If no card is visible, set cardFound false and give your best guess. Return only the structured result.`;
