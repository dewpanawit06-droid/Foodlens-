import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { itemMacros, itemsMacros, kcalRange } from '@/domain/nutrition';
import type { FoodItem, ItemSource, Slot } from '@/domain/types';
import { useStore } from '@/store';
import { C } from '@/theme';
import { Icon } from './icons';
import { Card, MacroTriplet, Stepper, T } from './ui';

const SOURCE: Record<ItemSource, string> = {
  reference: 'Reference',
  ai: 'Claude estimate',
  label: 'Pack label',
  openfoodfacts: 'Open Food Facts',
  recipe: 'My menu',
  manual: 'Entered by you',
};

/** Editable list of food items with +/- gram steppers and remove buttons. */
export function ItemEditor({ items, onChange, addTarget }: { items: FoodItem[]; onChange: (items: FoodItem[]) => void; addTarget: string }) {
  const showLocal = useStore((s) => s.settings.showLocalNames);
  const setGrams = (id: string, g: number) => onChange(items.map((it) => (it.id === id ? { ...it, grams: Math.max(0, Math.round(g)) } : it)));
  return (
    <Card style={{ paddingVertical: 6 }}>
      {items.map((it, i) => {
        const k = Math.round(itemMacros(it).kcal);
        return (
          <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: C.divider }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T w="bold" size={14} numberOfLines={2}>
                {it.name}
              </T>
              {showLocal && it.nameLocal ? (
                <T size={12} color={C.muted} numberOfLines={1}>
                  {it.nameLocal}
                </T>
              ) : null}
              <T size={11} color={C.faint} numberOfLines={1}>
                {k} kcal · {it.hidden ? 'hidden extra' : SOURCE[it.source]}
              </T>
            </View>
            <Stepper value={`${it.grams} g`} label={it.name} onDec={() => setGrams(it.id, it.grams - it.step)} onInc={() => setGrams(it.id, it.grams + it.step)} width={50} />
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${it.name}`} onPress={() => onChange(items.filter((x) => x.id !== it.id))} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="trash" size={18} color={C.danger} />
            </Pressable>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/add-food', params: { target: addTarget } })} style={{ minHeight: 48, justifyContent: 'center' }}>
        <T w="heavy" size={14} color={C.accent}>
          + Add an item
        </T>
      </Pressable>
    </Card>
  );
}

export function TotalsCard({ items }: { items: FoodItem[] }) {
  const t = itemsMacros(items);
  const r = kcalRange(items);
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ minWidth: 86 }}>
        <T w="heavy" size={26}>
          {Math.round(t.kcal).toLocaleString('en-US')}
        </T>
        <T w="semibold" size={12} color={C.muted}>
          kcal{items.length ? ` · ${r.low}–${r.high}` : ''}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <MacroTriplet p={t.protein} c={t.carbs} f={t.fat} />
      </View>
    </Card>
  );
}

export function SlotPicker({ value, onChange }: { value: Slot; onChange: (s: Slot) => void }) {
  const opts: [Slot, string][] = [
    ['breakfast', 'Breakfast'],
    ['lunch', 'Lunch'],
    ['dinner', 'Dinner'],
    ['snack', 'Snack'],
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel="Meal">
      {opts.map(([id, label]) => {
        const on = id === value;
        return (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(id)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accent : C.white, alignItems: 'center', justifyContent: 'center' }}>
            <T w="bold" size={12} color={on ? C.white : C.ink}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
