/// <reference types="jest" />
import { buffetRange, buffetToItems, buffetTotal, potMacros } from './buffet';
import { mealsToCsv } from './csv';
import { addDays, dayKey, daysBetween, longDate, slotForTime } from './dates';
import { findFood, matchScore, reconcile, refById, REF_FOODS, searchFoods } from './foods';
import { atwaterKcal, dayMacros, itemMacros, kcalRange, sanitizePer100 } from './nutrition';
import { makePlan, nextOption, PLAN_SLOTS, shoppingList } from './planner';
import { snackCheer, snackMacros, amountText } from './snack';
import { computeStreak, isNewStamp, passport } from './streak';
import { bmr, suggestTargets } from './targets';
import type { BuffetSession, FoodItem, Meal } from './types';

const item = (o: Partial<FoodItem> = {}): FoodItem => ({
  id: 'i1',
  name: 'Jasmine rice',
  grams: 200,
  per100: { kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3 },
  source: 'reference',
  sourceLabel: 'ref',
  confidence: 0.8,
  step: 25,
  ...o,
});

const meal = (day: string, o: Partial<Meal> = {}): Meal => ({
  id: `m-${day}-${Math.random()}`,
  at: `${day}T12:00:00`,
  day,
  slot: 'lunch',
  kind: 'photo',
  title: 'Lunch',
  cuisine: 'THA',
  items: [item()],
  ...o,
});

describe('nutrition', () => {
  test('scales per-100 values by grams', () => {
    const m = itemMacros(item());
    expect(m.kcal).toBeCloseTo(260);
    expect(m.carbs).toBeCloseTo(56.4);
  });

  test('negative grams count as zero', () => {
    expect(itemMacros(item({ grams: -50 })).kcal).toBe(0);
  });

  test('day totals add meals', () => {
    expect(dayMacros([meal('2026-12-01'), meal('2026-12-01')]).kcal).toBeCloseTo(520);
  });

  test('range widens with low confidence', () => {
    const sure = kcalRange([item({ confidence: 1 })]);
    const unsure = kcalRange([item({ confidence: 0.2 })]);
    expect(sure.high - sure.low).toBeLessThan(unsure.high - unsure.low);
    expect(sure.low).toBeLessThanOrEqual(260);
    expect(sure.high).toBeGreaterThanOrEqual(260);
  });

  test('sanitize trusts macros when kcal is way off and caps impossible macros', () => {
    const p = sanitizePer100({ kcal: 5, protein: 20, carbs: 10, fat: 5 });
    expect(p.kcal).toBeCloseTo(atwaterKcal(p));
    const q = sanitizePer100({ kcal: 400, protein: 80, carbs: 80, fat: 40 });
    expect(q.protein + q.carbs + q.fat).toBeCloseTo(100);
    const r = sanitizePer100({ kcal: NaN, protein: -3, carbs: 10, fat: 0 });
    expect(r.protein).toBe(0);
    expect(r.kcal).toBeCloseTo(40);
  });
});

describe('targets', () => {
  test('Mifflin–St Jeor BMR', () => {
    expect(bmr({ age: 30, heightCm: 180, weightKg: 80, sex: 'male', goal: 'keep', activity: 'light' })).toBeCloseTo(1780);
    expect(bmr({ age: 30, heightCm: 165, weightKg: 60, sex: 'female', goal: 'keep', activity: 'light' })).toBeCloseTo(1320.25);
  });

  test('targets add up and respect the floor', () => {
    const t = suggestTargets({ age: 28, heightCm: 172, weightKg: 70, sex: 'male', goal: 'lose', activity: 'light' });
    expect(t.protein).toBe(126);
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(15);
    const tiny = suggestTargets({ age: 70, heightCm: 145, weightKg: 40, sex: 'female', goal: 'lose', activity: 'sedentary' });
    expect(tiny.kcal).toBe(1200);
  });
});

describe('dates', () => {
  test('local day keys and arithmetic', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-01', '2026-12-13')).toBe(12);
    expect(longDate('2026-12-07')).toBe('Monday, 7 December');
  });

  test('slot from time of day', () => {
    expect(slotForTime(new Date(2026, 0, 1, 7, 40))).toBe('breakfast');
    expect(slotForTime(new Date(2026, 0, 1, 12, 15))).toBe('lunch');
    expect(slotForTime(new Date(2026, 0, 1, 15, 30))).toBe('snack');
    expect(slotForTime(new Date(2026, 0, 1, 19, 5))).toBe('dinner');
    expect(slotForTime(new Date(2026, 0, 1, 23, 30))).toBe('snack');
  });
});

describe('streak & passport', () => {
  const today = '2026-12-13';
  test('consecutive days', () => {
    const ms = [0, 1, 2, 3].map((n) => meal(addDays(today, -n)));
    expect(computeStreak(ms, today)).toMatchObject({ current: 4, loggedToday: true });
  });

  test('not logged yet today keeps yesterday’s streak alive', () => {
    const ms = [1, 2, 3].map((n) => meal(addDays(today, -n)));
    expect(computeStreak(ms, today).current).toBe(3);
  });

  test('one missed day per week is frozen, two in a week breaks it', () => {
    const days = [0, 1, 2, 4, 5, 6]; // missed day 3
    const s = computeStreak(days.map((n) => meal(addDays(today, -n))), today);
    expect(s.current).toBe(6);
    expect(s.frozen).toEqual([addDays(today, -3)]);
    const s2 = computeStreak([0, 2, 4, 5].map((n) => meal(addDays(today, -n))), today);
    expect(s2.current).toBe(2); // day 1 frozen, day 3 can't be
  });

  test('best streak remembers older runs', () => {
    const old = [20, 21, 22, 23, 24, 25, 26, 27].map((n) => meal(addDays(today, -n)));
    const s = computeStreak([...old, meal(today)], today);
    expect(s.current).toBe(1);
    expect(s.best).toBe(8);
  });

  test('empty history', () => {
    expect(computeStreak([], today)).toMatchObject({ current: 0, best: 0, loggedToday: false });
  });

  test('passport counts cuisines and spots new stamps', () => {
    const ms = [meal(today, { cuisine: 'THA', id: 'a' }), meal(today, { cuisine: 'THA', id: 'b' }), meal(today, { cuisine: 'JPN', id: 'c' })];
    const p = passport(ms);
    expect(p.find((s) => s.code === 'THA')?.count).toBe(2);
    expect(p.find((s) => s.code === 'KOR')?.count).toBe(0);
    expect(isNewStamp(ms, { id: 'c', cuisine: 'JPN' })).toBe(true);
    expect(isNewStamp(ms, { id: 'b', cuisine: 'THA' })).toBe(false);
    expect(isNewStamp(ms, { id: 'x', cuisine: 'OTH' })).toBe(false);
  });
});

describe('food matching', () => {
  test('table rows are sane', () => {
    const ids = new Set<string>();
    for (const f of REF_FOODS) {
      expect(ids.has(f.id)).toBe(false);
      ids.add(f.id);
      const { kcal, protein, carbs, fat } = f.per100;
      expect(protein + carbs + fat).toBeLessThanOrEqual(100.5);
      // Atwater check within 25 % (alcohol & fibre explain small gaps).
      const implied = protein * 4 + carbs * 4 + fat * 9;
      if (kcal > 20 && f.id !== 'beer' && f.id !== 'wine') expect(Math.abs(kcal - implied) / kcal).toBeLessThan(0.25);
    }
    expect(REF_FOODS.length).toBeGreaterThan(180);
  });

  test('finds Thai dishes by English, romanised and Thai names', () => {
    expect(findFood('Pad kra pao gai')?.food.id).toBe('kra_pao_chicken');
    expect(findFood('ผัดกะเพราไก่')?.food.id).toBe('kra_pao_chicken');
    expect(findFood('Fried egg (khai dao)')?.food.id).toBe('egg_fried');
    expect(findFood('steamed jasmine rice')?.food.id).toBe('rice_jasmine');
    expect(findFood('khao man gai')?.food.id).toBe('khao_man_gai');
    expect(findFood('Tonkotsu ramen')?.food.id).toBe('ramen_tonkotsu');
  });

  test('does not invent matches for unrelated text', () => {
    expect(findFood('quantum flux capacitor')).toBeNull();
    expect(matchScore('', refById('rice_jasmine')!)).toBe(0);
  });

  test('search ranks prefix hits', () => {
    expect(searchFoods('salm')[0].name.toLowerCase()).toContain('salmon');
    expect(searchFoods('').length).toBeGreaterThan(0);
  });

  test('reconcile uses the table when AI agrees, keeps AI when it differs >40 %', () => {
    const agree = reconcile(item({ name: 'Jasmine rice', source: 'ai', per100: { kcal: 140, protein: 3, carbs: 30, fat: 0.5 } }));
    expect(agree.source).toBe('reference');
    expect(agree.per100.kcal).toBe(130);
    expect(agree.grams).toBe(200);
    const differ = reconcile(item({ name: 'Jasmine rice', source: 'ai', per100: { kcal: 260, protein: 4, carbs: 40, fat: 9 } }));
    expect(differ.source).toBe('ai');
    expect(differ.per100.kcal).toBeGreaterThan(200);
    const label = reconcile(item({ source: 'label', per100: { kcal: 500, protein: 10, carbs: 50, fat: 28 } }));
    expect(label.source).toBe('label');
  });
});

describe('planner', () => {
  const targets = { kcal: 2000, protein: 130, carbs: 220, fat: 65 };
  test('plan has every slot and stays near target and within budget', () => {
    const p = makePlan({ targets, budget: 350, where: 'mix', proteinGap: 0, kcalOver: 0, seed: 1 });
    for (const { slot } of PLAN_SLOTS) expect(p.dishes[slot].slot).toBe(slot);
    expect(Math.abs(p.kcal - 2000)).toBeLessThan(450);
    expect(p.cost).toBeLessThanOrEqual(350);
    expect(p.overBudget).toBe(false);
  });

  test('where filter is respected', () => {
    const p = makePlan({ targets, budget: 0, where: 'home', proteinGap: 0, kcalOver: 0, seed: 3 });
    for (const d of Object.values(p.dishes)) expect(d.where).toBe('home');
  });

  test('same seed → same plan; locks hold', () => {
    const a = makePlan({ targets, budget: 400, where: 'mix', proteinGap: 30, kcalOver: 0, seed: 9 });
    const b = makePlan({ targets, budget: 400, where: 'mix', proteinGap: 30, kcalOver: 0, seed: 9 });
    expect(Object.values(a.dishes).map((d) => d.id)).toEqual(Object.values(b.dishes).map((d) => d.id));
    const c = makePlan({ targets, budget: 400, where: 'mix', proteinGap: 0, kcalOver: 0, seed: 4, locked: { lunch: 'l_pho' } });
    expect(c.dishes.lunch.id).toBe('l_pho');
  });

  test('going over today makes tomorrow lighter, capped at 300', () => {
    const p = makePlan({ targets, budget: 0, where: 'mix', proteinGap: 0, kcalOver: 2000, seed: 2 });
    expect(p.kcalTarget).toBe(1700);
  });

  test('swap cycles options and shopping list merges ingredients', () => {
    const n = nextOption('lunch', 'l_kmg', { where: 'mix' });
    expect(n.id).not.toBe('l_kmg');
    const plan = makePlan({ targets, budget: 0, where: 'home', proteinGap: 0, kcalOver: 0, seed: 5 });
    const list = shoppingList(Object.values(plan.dishes));
    expect(list.length).toBeGreaterThan(0);
    const keys = list.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('buffet', () => {
  const session: BuffetSession = {
    id: 'b',
    name: 'Shabu',
    startedAt: '2026-12-07T18:40:00',
    rounds: [
      { id: 'r1', label: 'R1', at: '', items: [item({ grams: 100, per100: { kcal: 280, protein: 20, carbs: 10, fat: 15 } })], leftover: 0 },
      { id: 'r2', label: 'R2', at: '', items: [item({ grams: 100, per100: { kcal: 510, protein: 20, carbs: 50, fat: 25 } })], leftover: 1 / 3 },
    ],
    counters: [{ id: 'sushi', name: 'Sushi', kcalEach: 55, proteinEach: 2.5, carbsEach: 8, fatEach: 1, count: 6 }],
    pot: { items: [item({ grams: 300, per100: { kcal: 300, protein: 20, carbs: 0, fat: 24 } })], shareWith: 3, extrasKcal: 150 },
  };
  test('totals subtract leftovers, divide the pot, add counters', () => {
    expect(potMacros(session).kcal).toBeCloseTo(300 + 150);
    expect(buffetTotal(session).kcal).toBeCloseTo(280 + 340 + 330 + 450);
    const r = buffetRange(1400);
    expect(r.low).toBeLessThan(1400);
    expect(r.high).toBeGreaterThan(1400);
  });

  test('flattened items carry the same kcal', () => {
    let n = 0;
    const items = buffetToItems(session, () => `x${n++}`);
    const k = items.reduce((s, it) => s + itemMacros(it).kcal, 0);
    expect(Math.abs(k - buffetTotal(session).kcal)).toBeLessThan(5);
  });
});

describe('snack & csv', () => {
  test('snack portion maths and copy', () => {
    const m = snackMacros({ kcal: 520, protein: 10, carbs: 40, fat: 36 }, 32, 50);
    expect(m.kcal).toBeCloseTo(83.2);
    expect(snackCheer(100)).toMatch(/Whole pack/);
    expect(amountText(32, 50, 10, 'sheets')).toBe('5 of 10 sheets · 16 g');
  });

  test('csv escapes commas and quotes', () => {
    const csv = mealsToCsv([meal('2026-12-01', { title: 'Rice, "special"' })]);
    expect(csv.split('\n')[0]).toContain('kcal');
    expect(csv).toContain('"Rice, ""special"""');
  });
});
