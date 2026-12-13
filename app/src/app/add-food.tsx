import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Button, Card, Chips, Header, s, Screen, SectionTitle, Stepper, T } from '@/components/ui';
import { itemFromRef, searchFoods, stepFor, type RefFood } from '@/domain/foods';
import { sanitizePer100 } from '@/domain/nutrition';
import { recipeServingItem } from '@/domain/recipes';
import type { FoodItem } from '@/domain/types';
import { newId, useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

type Tab = 'search' | 'menu' | 'custom';

/** Typical first guess for a portion when adding by hand. */
function defaultGrams(f: RefFood): number {
  if (f.per100.kcal >= 600) return 10;
  if (/rice|noodle|pasta|ข้าว/i.test(f.name)) return 180;
  if (/drink|tea|coffee|milk|juice|soda|beer/i.test(f.name)) return 250;
  return 100;
}

export default function AddFood() {
  const recipes = useStore((st) => st.recipes);
  const addItem = useWork((w) => w.addItem);
  const [tab, setTab] = useState<Tab>('search');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<{ food: RefFood; grams: number } | null>(null);
  const [custom, setCustom] = useState({ name: '', grams: '100', kcal: '', protein: '', carbs: '', fat: '' });
  const results = useMemo(() => (q.trim() ? searchFoods(q, 20) : searchFoods('', 20)), [q]);

  const { target } = useLocalSearchParams<{ target?: string }>();
  const done = (it: FoodItem) => {
    if (target === 'pot') useStore.getState().updateBuffet((b) => ({ ...b, pot: { ...b.pot, items: [...b.pot.items, it] } }));
    else addItem(it);
    router.back();
  };

  const num = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0);
  const customOk = custom.name.trim() && num(custom.grams) > 0 && num(custom.kcal) > 0;
  function addCustom() {
    const g = num(custom.grams);
    const k = 100 / g;
    const per100 = sanitizePer100({ kcal: num(custom.kcal) * k, protein: num(custom.protein) * k, carbs: num(custom.carbs) * k, fat: num(custom.fat) * k });
    done({ id: newId('i'), name: custom.name.trim(), grams: Math.round(g), per100, source: 'manual', sourceLabel: 'Entered by you', confidence: 0.9, step: stepFor(g, per100.kcal) });
  }

  return (
    <Screen bottom={8}>
      <Header title="Add an item" onBack={() => router.back()} />
      <Chips
        value={tab}
        onChange={(v) => setTab(v)}
        options={[
          { value: 'search', label: 'Search foods' },
          { value: 'menu', label: `My menu${recipes.length ? ` (${recipes.length})` : ''}` },
          { value: 'custom', label: 'Custom' },
        ]}
      />

      {tab === 'search' && !picked ? (
        <>
          <TextInput value={q} onChangeText={setQ} placeholder="Rice, egg, ส้มตำ, ramen…" placeholderTextColor={C.faint} style={s.input} autoFocus accessibilityLabel="Search foods" returnKeyType="search" />
          <Card style={{ paddingVertical: 4 }}>
            {results.length === 0 ? (
              <T size={14} color={C.muted} style={{ paddingVertical: 14 }}>
                Nothing found. Try another word, or use Custom.
              </T>
            ) : (
              results.map((f, i) => (
                <Pressable key={f.id} accessibilityRole="button" onPress={() => setPicked({ food: f, grams: defaultGrams(f) })} style={{ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: i === results.length - 1 ? 0 : 1, borderBottomColor: C.divider }}>
                  <View style={{ flex: 1 }}>
                    <T w="bold" size={14}>
                      {f.name}
                    </T>
                    {f.nameLocal ? (
                      <T size={12} color={C.muted}>
                        {f.nameLocal}
                      </T>
                    ) : null}
                  </View>
                  <T w="semibold" size={12} color={C.faint}>
                    {Math.round(f.per100.kcal)} kcal / 100 g
                  </T>
                </Pressable>
              ))
            )}
          </Card>
        </>
      ) : null}

      {tab === 'search' && picked ? (
        <Card style={{ gap: 14 }}>
          <View>
            <T w="heavy" size={18}>
              {picked.food.name}
            </T>
            {picked.food.nameLocal ? (
              <T size={14} color={C.muted}>
                {picked.food.nameLocal}
              </T>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T w="bold" size={15}>
              How much?
            </T>
            <Stepper
              value={`${picked.grams} g`}
              label="Amount"
              width={64}
              onDec={() => setPicked({ ...picked, grams: Math.max(5, picked.grams - stepFor(picked.grams, picked.food.per100.kcal)) })}
              onInc={() => setPicked({ ...picked, grams: picked.grams + stepFor(picked.grams, picked.food.per100.kcal) })}
            />
          </View>
          <T w="heavy" size={26}>
            {Math.round((picked.food.per100.kcal * picked.grams) / 100)}{' '}
            <T w="bold" size={14} color={C.muted}>
              kcal
            </T>
          </T>
          <Button label="Add" onPress={() => done(itemFromRef(picked.food, picked.grams, newId('i')))} />
          <Button label="Back to results" kind="ghost" onPress={() => setPicked(null)} />
        </Card>
      ) : null}

      {tab === 'menu' ? (
        recipes.length ? (
          <Card style={{ paddingVertical: 4 }}>
            {recipes.map((r, i) => {
              const it = recipeServingItem(r, 'x');
              return (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => done(recipeServingItem(r, newId('i')))} style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: i === recipes.length - 1 ? 0 : 1, borderBottomColor: C.divider }}>
                  <View style={{ flex: 1 }}>
                    <T w="bold" size={14}>
                      {r.name}
                    </T>
                    <T size={12} color={C.muted}>
                      1 serving · {it.grams} g
                    </T>
                  </View>
                  <T w="heavy" size={14}>
                    {Math.round((it.per100.kcal * it.grams) / 100)} kcal
                  </T>
                </Pressable>
              );
            })}
          </Card>
        ) : (
          <Card style={{ gap: 10 }}>
            <T size={14} color={C.muted}>
              Dishes you cook often go here, so logging them takes one tap.
            </T>
            <Button label="Create a dish" kind="secondary" onPress={() => router.push('/my-menu/new')} />
          </Card>
        )
      ) : null}

      {tab === 'custom' ? (
        <Card style={{ gap: 12 }}>
          <SectionTitle title="From a label or menu" />
          <TextInput value={custom.name} onChangeText={(v) => setCustom({ ...custom, name: v })} placeholder="Name" placeholderTextColor={C.faint} style={s.input} accessibilityLabel="Name" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(
              [
                ['grams', 'Portion (g)'],
                ['kcal', 'kcal'],
              ] as const
            ).map(([k, label]) => (
              <View key={k} style={{ flex: 1, gap: 4 }}>
                <T style={s.label}>{label}</T>
                <TextInput value={custom[k]} onChangeText={(v) => setCustom({ ...custom, [k]: v })} keyboardType="decimal-pad" style={s.input} accessibilityLabel={label} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(
              [
                ['protein', 'Protein g'],
                ['carbs', 'Carbs g'],
                ['fat', 'Fat g'],
              ] as const
            ).map(([k, label]) => (
              <View key={k} style={{ flex: 1, gap: 4 }}>
                <T style={s.label}>{label}</T>
                <TextInput value={custom[k]} onChangeText={(v) => setCustom({ ...custom, [k]: v })} keyboardType="decimal-pad" style={s.input} accessibilityLabel={label} />
              </View>
            ))}
          </View>
          <T size={12} color={C.muted}>
            Numbers are for the whole portion. Leave macros empty if you only know kcal.
          </T>
          <Button label="Add" onPress={addCustom} disabled={!customOk} />
        </Card>
      ) : null}
    </Screen>
  );
}
