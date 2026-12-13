import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Share, TextInput, View } from 'react-native';

import { ItemEditor } from '@/components/item-editor';
import { Button, Card, Chips, Header, MacroTriplet, s, Screen, Stepper, T } from '@/components/ui';
import { dayKey, slotForTime } from '@/domain/dates';
import { stepFor } from '@/domain/foods';
import { itemsMacros } from '@/domain/nutrition';
import { recipeServingItem } from '@/domain/recipes';
import { CUISINES } from '@/domain/streak';
import type { FoodItem, Meal, Recipe, RecipeIngredient } from '@/domain/types';
import { newId, useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

const QUICK_CUISINES = ['THA', 'JPN', 'CHN', 'KOR', 'VNM', 'IND', 'ITA', 'OTH'];

function toItem(i: RecipeIngredient): FoodItem {
  return { id: i.id, name: i.name, grams: i.grams, per100: i.per100, source: 'reference', sourceLabel: i.aisle ? `Aisle: ${i.aisle}` : 'Ingredient', confidence: 0.9, step: i.step };
}

function aisleFor(name: string): RecipeIngredient['aisle'] {
  const n = name.toLowerCase();
  if (/chicken|pork|beef|fish|shrimp|prawn|egg|tofu|salmon|squid|duck/.test(n)) return 'meat';
  if (/milk|yogurt|cheese|butter|cream/.test(n)) return 'dairy';
  if (/rice|noodle|oil|sauce|sugar|flour|pasta|bread|paste|salt/.test(n)) return 'pantry';
  if (/basil|cabbage|onion|garlic|chili|tomato|carrot|lime|veg|mushroom|bean|lettuce|cucumber|herb/.test(n)) return 'produce';
  return 'other';
}

export default function RecipeBuilder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = useStore((st) => st.recipes.find((r) => r.id === id));
  const items = useWork((w) => w.items);
  const setItems = useWork((w) => w.setItems);
  const [name, setName] = useState(existing?.name ?? '');
  const [servings, setServings] = useState(existing?.servings ?? 2);
  const [cuisine, setCuisine] = useState(existing?.cuisine ?? 'THA');
  const cur = useStore((st) => st.settings.currency);

  useEffect(() => {
    setItems(existing ? existing.ingredients.map(toItem) : []);
    // Load once per recipe id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const total = itemsMacros(items);
  const per = (v: number) => Math.round(v / Math.max(1, servings));

  function build(): Recipe {
    const prev = new Map(existing?.ingredients.map((i) => [i.id, i]) ?? []);
    return {
      id: existing?.id ?? newId('r'),
      name: name.trim() || 'My dish',
      cuisine,
      servings,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      ingredients: items.map((it) => ({ ...prev.get(it.id), id: it.id, name: it.name, grams: it.grams, per100: it.per100, step: it.step || stepFor(it.grams, it.per100.kcal), aisle: prev.get(it.id)?.aisle ?? aisleFor(it.name) })),
    };
  }

  function save() {
    useStore.getState().saveRecipe(build());
    router.back();
  }

  function logServing() {
    const r = build();
    const st = useStore.getState();
    st.saveRecipe(r);
    const now = new Date();
    const meal: Meal = { id: newId('m'), at: now.toISOString(), day: dayKey(now), slot: slotForTime(now), kind: 'recipe', title: r.name, cuisine: r.cuisine, items: [recipeServingItem(r, newId('i'))] };
    st.addMeal(meal);
    router.replace({ pathname: '/logged/[id]', params: { id: meal.id } });
  }

  function shareList() {
    const lines = [`${name || 'My dish'} — shopping list (${servings} servings)`, ...items.map((it) => `• ${it.name}: ${it.grams} g`)];
    Share.share({ message: lines.join('\n') }).catch(() => {});
  }

  function remove() {
    const go = () => {
      if (existing) useStore.getState().deleteRecipe(existing.id);
      router.back();
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Delete this dish?', 'It will be removed from My menu and future plans.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <Screen bottom={8}>
      <Header title={existing ? 'My menu · edit dish' : 'My menu · new dish'} />
      <View style={{ gap: 6 }}>
        <T style={s.label}>Dish name</T>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. Pad kra pao gai, home style" placeholderTextColor={C.faint} style={s.input} accessibilityLabel="Dish name" />
      </View>
      <Chips value={cuisine} onChange={setCuisine} options={QUICK_CUISINES.map((c) => ({ value: c, label: CUISINES.find((x) => x.code === c)?.name ?? 'Other' }))} />

      <T w="heavy" size={16}>
        Ingredients
      </T>
      <ItemEditor items={items} onChange={setItems} addTarget="work" />

      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="bold" size={15}>
          Makes
        </T>
        <Stepper value={`${servings} serving${servings === 1 ? '' : 's'}`} label="Servings" width={84} onDec={() => setServings(Math.max(1, servings - 1))} onInc={() => setServings(Math.min(20, servings + 1))} />
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ minWidth: 90 }}>
          <T w="heavy" size={26}>
            {per(total.kcal)}
          </T>
          <T w="semibold" size={12} color={C.muted}>
            kcal / serving
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <MacroTriplet p={per(total.protein)} c={per(total.carbs)} f={per(total.fat)} />
        </View>
      </Card>

      <Button label="Save to my menu" onPress={save} disabled={!items.length} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Log 1 serving now" kind="secondary" onPress={logServing} disabled={!items.length} style={{ flex: 1 }} />
        <Button label="Shopping list" kind="secondary" icon="list" onPress={shareList} disabled={!items.length} style={{ flex: 1 }} />
      </View>
      {existing ? <Button label="Delete dish" kind="danger" onPress={remove} /> : null}
      <T size={12} color={C.faint}>
        Prices in {cur} can be added later; saved dishes join tomorrow’s plan as cook-at-home options.
      </T>
    </Screen>
  );
}
