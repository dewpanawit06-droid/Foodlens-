import { scale } from './nutrition';
import type { Macros, Per100 } from './types';

export const QUICK_PICKS = [
  { v: 30, label: 'A few' },
  { v: 50, label: 'Half' },
  { v: 80, label: 'Most' },
  { v: 100, label: 'All' },
];

export function snackGrams(packGrams: number, pct: number): number {
  return (packGrams * Math.min(100, Math.max(0, pct))) / 100;
}

export function snackMacros(per100: Per100, packGrams: number, pct: number): Macros {
  return scale(per100, snackGrams(packGrams, pct));
}

export function snackCheer(pct: number): string {
  if (pct <= 0) return 'Slide to how much you ate.';
  if (pct <= 30) return 'Just a taste. Nice one!';
  if (pct <= 60) return 'Half now, half for later. Smart.';
  if (pct < 100) return 'Most of it. Still counts!';
  return 'Whole pack. No judgment, it is logged.';
}

/** "4 of 10 sheets · 12.8 g" when pieces are known, else just grams. */
export function amountText(packGrams: number, pct: number, pieces?: number, pieceName = 'pieces'): string {
  const g = Math.round(snackGrams(packGrams, pct) * 10) / 10;
  if (pieces && pieces > 1) return `${Math.round((pieces * pct) / 100)} of ${pieces} ${pieceName} · ${g} g`;
  return `${g} g of ${packGrams} g`;
}
