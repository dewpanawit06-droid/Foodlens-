import { z } from 'zod';

import { CUISINES } from '../domain/streak';
import { type MealAnalysis, SYSTEM_MEAL } from './ai-schema';

/**
 * "Analyse in your chat app" mode: no API key. The user sends the photo plus these
 * instructions to Claude or Gemini in their own chat app (covered by their plan),
 * copies the reply, and Food Lens reads it back.
 */

export type ChatApp = 'claude' | 'gemini';
export const CHAT_APP_NAME: Record<ChatApp, string> = { claude: 'Claude', gemini: 'Gemini' };

const TEMPLATE = {
  isFood: true,
  title: 'Short dish title in English',
  titleLocal: 'Title in local script or ""',
  cuisine: 'THA',
  slotGuess: 'lunch',
  items: [
    {
      name: 'Component name',
      nameLocal: 'Local name or ""',
      grams: 0,
      kcalPer100: 0,
      proteinPer100: 0,
      carbsPer100: 0,
      fatPer100: 0,
      fiberPer100: 0,
      sugarPer100: 0,
      sodiumMgPer100: 0,
      confidence: 0.8,
      hidden: false,
    },
  ],
  notes: 'One short sentence about anything uncertain, or ""',
};

const CODES = ['OTH', ...CUISINES.map((c) => c.code)];
const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack', 'unknown'] as const;

/** The text the user pastes into their chat app together with the photo. */
const PROMPT_START = 'Analyse the meal in the attached photo for my calorie-tracking app (Food Lens).';

/** True when the text is our own instructions (still on the clipboard), not an answer. */
export function isChatPrompt(text: string): boolean {
  return text.includes(PROMPT_START);
}

export function buildChatPrompt(hint: string): string {
  const rules = SYSTEM_MEAL.replace('Return only the structured result.', '').trim();
  return [
    PROMPT_START,
    '',
    rules,
    '',
    `Context: ${hint}`,
    '',
    'Reply with ONLY one JSON object in a ```json code block, no other text. Use exactly these keys (numbers as numbers, nutrients per 100 g):',
    JSON.stringify(TEMPLATE),
    `"cuisine" must be one of: ${CODES.join(', ')}. "slotGuess" one of: ${SLOTS.join(', ')}. If the photo shows no food, set "isFood": false and "items": [].`,
  ].join('\n');
}

/**
 * Chat apps write "~150 g", "150–200", "15 g (1 tbsp)" or "1,200". Read the first number
 * (a range counts as its middle) instead of gluing every digit together.
 */
export function readNumber(v: string): number {
  const s = v.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  const range = s.match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|to|ถึง)\s*(\d+(?:\.\d+)?)/i);
  if (range) return (Number(range[1]) + Number(range[2])) / 2;
  const first = s.match(/-?\d+(?:\.\d+)?/);
  return first ? Number(first[0]) : NaN;
}

const num = z.preprocess((v) => (typeof v === 'string' ? readNumber(v) : v), z.number().finite()).catch(0);
const str = z.preprocess((v) => (v == null ? '' : String(v)), z.string()).catch('');
const bool = (d: boolean) => z.preprocess((v) => (typeof v === 'string' ? v.toLowerCase() === 'true' : v), z.boolean()).catch(d);

const LenientItem = z.object({
  name: str,
  nameLocal: str,
  grams: num,
  kcalPer100: num,
  proteinPer100: num,
  carbsPer100: num,
  fatPer100: num,
  fiberPer100: num,
  sugarPer100: num,
  sodiumMgPer100: num,
  confidence: num,
  hidden: bool(false),
});

const LenientMeal = z.object({
  isFood: bool(true),
  title: str,
  titleLocal: str,
  cuisine: str,
  slotGuess: str,
  items: z.array(z.unknown()).catch([]),
  notes: str,
});

export class ChatAnswerError extends Error {}

/** Pull the JSON object out of whatever the chat app replied (code fences, extra text, trailing commas). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new ChatAnswerError('No answer found. Copy the whole reply from the chat app, including the { … } part.');
  const raw = body
    .slice(start, end + 1)
    .replace(/[“”]/g, '"')
    .replace(/,(\s*[}\]])/g, '$1');
  try {
    return JSON.parse(raw);
  } catch {
    throw new ChatAnswerError('The reply was cut off or not in the right format. Ask the chat app to “reply with the JSON only” and copy it again.');
  }
}

/** Parse a pasted chat reply into the same shape the API returns. */
export function parseChatAnswer(text: string): MealAnalysis {
  if (isChatPrompt(text)) throw new ChatAnswerError('That’s the instructions, not the answer. Copy the reply from the chat app.');
  const m = LenientMeal.parse(extractJson(text));
  const items = m.items
    .map((x) => LenientItem.safeParse(x))
    .filter((r) => r.success)
    .map((r) => ({ ...r.data, confidence: Math.min(1, Math.max(0, r.data.confidence || 0.6)) }))
    .filter((it) => it.name.trim() && it.grams > 0);
  if (m.isFood && items.length === 0) throw new ChatAnswerError('The reply has no food items. Check you sent the photo, then copy the reply again.');
  return {
    isFood: m.isFood,
    title: m.title.trim() || items[0]?.name || 'Meal',
    titleLocal: m.titleLocal,
    cuisine: CODES.includes(m.cuisine.toUpperCase()) ? m.cuisine.toUpperCase() : 'OTH',
    slotGuess: (SLOTS as readonly string[]).includes(m.slotGuess) ? (m.slotGuess as MealAnalysis['slotGuess']) : 'unknown',
    items,
    notes: m.notes,
  };
}
