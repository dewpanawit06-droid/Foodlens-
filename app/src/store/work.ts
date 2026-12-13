import { create } from 'zustand';

import type { FoodItem } from '../domain/types';
import type { PackInfo } from '../services/ai-map';

/**
 * Short-lived editing state shared between a screen and the "Add food" picker.
 * Not persisted: the durable copy is always the draft or meal in the main store.
 */
interface Work {
  items: FoodItem[];
  setItems: (items: FoodItem[]) => void;
  addItem: (it: FoodItem) => void;
  /** A pack waiting for the "how much did you eat" screen. */
  pack: (PackInfo & { photoUri?: string }) | null;
  setPack: (p: (PackInfo & { photoUri?: string }) | null) => void;
}

export const useWork = create<Work>()((set) => ({
  items: [],
  setItems: (items) => set({ items }),
  addItem: (it) => set((s) => ({ items: [...s.items, it] })),
  pack: null,
  setPack: (pack) => set({ pack }),
}));
