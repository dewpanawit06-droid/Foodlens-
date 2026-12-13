import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, TextInput, View } from 'react-native';

import { ItemEditor, SlotPicker, TotalsCard } from '@/components/item-editor';
import { Banner, Button, Card, Header, s, Screen, T } from '@/components/ui';
import { shortDate, timeHM } from '@/domain/dates';
import { itemsMacros } from '@/domain/nutrition';
import { cuisineName } from '@/domain/streak';
import type { Slot } from '@/domain/types';
import { deletePhoto } from '@/services/photos';
import { useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

export default function EditMeal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const meal = useStore((st) => st.meals.find((m) => m.id === id));
  const items = useWork((w) => w.items);
  const setItems = useWork((w) => w.setItems);
  const [slot, setSlot] = useState<Slot>(meal?.slot ?? 'lunch');
  const [title, setTitle] = useState(meal?.title ?? '');

  useEffect(() => {
    if (meal) setItems(meal.items);
    // Load once per meal id; later edits live in the work store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!meal) {
    return (
      <Screen>
        <Header title="Edit meal" />
        <Banner title="This meal no longer exists." />
      </Screen>
    );
  }

  const kcal = Math.round(itemsMacros(items).kcal);
  const cuisine = cuisineName(meal.cuisine);

  function save() {
    if (!meal) return;
    useStore.getState().updateMeal({ ...meal, slot, title: title.trim() || meal.title, items });
    router.back();
  }

  function remove() {
    const go = () => {
      if (!meal) return;
      deletePhoto(meal.photoUri);
      useStore.getState().deleteMeal(meal.id);
      router.back();
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Delete this meal?', 'It will be removed from your day and history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <Screen bottom={8}>
      <Header title="Edit meal" subtitle={`Logged ${shortDate(meal.day)} · ${timeHM(meal.at)}`} />
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {meal.photoUri ? <Image source={{ uri: meal.photoUri }} style={{ width: 64, height: 64, borderRadius: 14 }} contentFit="cover" accessibilityLabel="Meal photo" /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <T w="heavy" size={11} color={C.muted} style={{ letterSpacing: 1 }}>
            {cuisine === 'Other' ? 'MEAL' : cuisine.toUpperCase()}
          </T>
          <TextInput value={title} onChangeText={setTitle} style={[s.input, { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 17, borderWidth: 0, paddingHorizontal: 0, minHeight: 32, paddingVertical: 0 }]} accessibilityLabel="Meal name" />
          {meal.titleLocal ? (
            <T size={13} color={C.muted}>
              {meal.titleLocal}
            </T>
          ) : null}
        </View>
      </Card>
      <SlotPicker value={slot} onChange={setSlot} />
      <ItemEditor items={items} onChange={setItems} addTarget="work" />
      <TotalsCard items={items} />
      {meal.note ? (
        <T size={12} color={C.muted}>
          {meal.note}
        </T>
      ) : null}
      <Button label={`Save changes · ${kcal.toLocaleString('en-US')} kcal`} onPress={save} disabled={!items.length} />
      <Button label="Delete this meal" kind="danger" onPress={remove} />
    </Screen>
  );
}
