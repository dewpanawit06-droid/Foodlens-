/// <reference types="jest" />
import type { Draft } from '../domain/types';
import { mapLabel, mapMealAnalysis } from './ai-map';
import type { LabelReading, MealAnalysis } from './ai-schema';
import { lookupBarcode, parseGrams, parseOffProduct } from './openfoodfacts';
import { afterFailure, BACKOFF_MS, dueDrafts, recoverStuck } from './queue';

let n = 0;
const id = () => `id${n++}`;

const nutr = (kcal: number, p: number, c: number, f: number) => ({
  kcalPer100: kcal,
  proteinPer100: p,
  carbsPer100: c,
  fatPer100: f,
  fiberPer100: 0,
  sugarPer100: 0,
  sodiumMgPer100: 0,
});

describe('meal analysis mapping', () => {
  const a: MealAnalysis = {
    isFood: true,
    title: 'Pad kra pao gai + egg',
    titleLocal: 'ผัดกะเพราไก่ไข่ดาว',
    cuisine: 'THA',
    slotGuess: 'lunch',
    notes: '',
    items: [
      { name: 'Cooking oil', nameLocal: '', grams: 10, ...nutr(884, 0, 0, 100), confidence: 0.5, hidden: true },
      { name: 'Basil chicken stir-fry', nameLocal: 'ผัดกะเพราไก่', grams: 150, ...nutr(140, 16, 4, 6.5), confidence: 0.7, hidden: false },
      { name: 'Jasmine rice', nameLocal: 'ข้าวสวย', grams: 200, ...nutr(130, 2.7, 28, 0.3), confidence: 0.8, hidden: false },
      { name: '', nameLocal: '', grams: 50, ...nutr(100, 1, 1, 1), confidence: 0.1, hidden: false },
      { name: 'Ghost', nameLocal: '', grams: 0, ...nutr(100, 1, 1, 1), confidence: 0.1, hidden: false },
    ],
  };

  test('drops empty items, puts hidden last, reconciles with the table', () => {
    const r = mapMealAnalysis(a, id);
    expect(r.items.map((i) => i.name)).toEqual(['Basil chicken stir-fry', 'Jasmine rice', 'Cooking oil']);
    expect(r.items[0].source).toBe('reference');
    expect(r.items[2].hidden).toBe(true);
    expect(r.items[2].step).toBe(5);
    expect(r.slotGuess).toBe('lunch');
    expect(r.titleLocal).toBe('ผัดกะเพราไก่ไข่ดาว');
  });

  test('not-food photos produce no items', () => {
    expect(mapMealAnalysis({ ...a, isFood: false }, id)).toMatchObject({ notFood: true, items: [] });
  });
});

describe('label mapping', () => {
  const l: LabelReading = {
    isLabel: true,
    productName: 'Crispy seaweed',
    brand: 'Tao Kae Noi',
    packGrams: 32,
    pieces: 10,
    pieceName: 'sheets',
    ...nutr(520, 10, 40, 36),
    estimated: false,
  };
  test('keeps pack size and pieces', () => {
    expect(mapLabel(l)).toMatchObject({ packGrams: 32, pieces: 10, pieceName: 'sheets', source: 'label' });
  });
  test('defaults pack size to 100 g', () => {
    expect(mapLabel({ ...l, packGrams: 0, pieces: 0 })?.packGrams).toBe(100);
  });
});

describe('open food facts', () => {
  test('parses quantity strings', () => {
    expect(parseGrams('32 g')).toBe(32);
    expect(parseGrams('330ml')).toBe(330);
    expect(parseGrams('6 x 25 g')).toBe(150);
    expect(parseGrams('1.5 kg')).toBe(1500);
    expect(parseGrams('')).toBeUndefined();
  });

  test('parses a product and converts kJ / sodium', () => {
    const p = parseOffProduct('8850', {
      product_name: 'Snack',
      brands: 'Brand A, Brand B',
      quantity: '40 g',
      nutriments: { energy_100g: 2092, proteins_100g: 6, carbohydrates_100g: 60, fat_100g: 28, sodium_100g: 0.5 },
    });
    expect(p?.per100.kcal).toBeCloseTo(500, 0);
    expect(p?.per100.sodiumMg).toBe(500);
    expect(p?.brand).toBe('Brand A');
    expect(p?.packGrams).toBe(40);
    expect(parseOffProduct('1', { product_name: 'x', nutriments: {} })).toBeNull();
  });

  test('lookup handles not found and bad codes', async () => {
    const f404 = (async () => ({ status: 404, ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await lookupBarcode('885000000001', f404)).toBeNull();
    expect(await lookupBarcode('12', f404)).toBeNull();
    const ok = (async () => ({ status: 200, ok: true, json: async () => ({ status: 1, product: { product_name: 'Water', nutriments: { 'energy-kcal_100g': 0, proteins_100g: 0, carbohydrates_100g: 0 } } }) })) as unknown as typeof fetch;
    expect((await lookupBarcode('885000000001', ok))?.name).toBe('Water');
  });
});

describe('offline queue', () => {
  const d: Draft = { id: 'd', createdAt: '', day: '2026-12-13', photoUri: 'file://x.jpg', mode: 'meal', status: 'queued', attempts: 0 };
  test('backoff grows 1 min → 5 min → 30 min → 2 h and stays at 2 h', () => {
    let cur = d;
    const now = 1_000_000;
    const waits: number[] = [];
    for (let i = 0; i < 5; i++) {
      cur = afterFailure(cur, 'offline', true, now);
      waits.push(Date.parse(cur.nextAttemptAt!) - now);
    }
    expect(waits).toEqual([...BACKOFF_MS, BACKOFF_MS[3]]);
    expect(cur.status).toBe('queued');
  });

  test('non-retryable failures stop and keep the photo', () => {
    const f = afterFailure(d, 'bad key', false, 0);
    expect(f).toMatchObject({ status: 'failed', photoUri: 'file://x.jpg' });
  });

  test('due drafts and stuck recovery', () => {
    const now = Date.parse('2026-12-13T10:00:00Z');
    const later = { ...d, id: 'l', nextAttemptAt: '2026-12-13T11:00:00Z' };
    const ready = { ...d, id: 'r', status: 'ready' as const };
    expect(dueDrafts([d, later, ready], now).map((x) => x.id)).toEqual(['d']);
    expect(recoverStuck([{ ...d, status: 'analyzing' }])[0].status).toBe('queued');
  });
});
