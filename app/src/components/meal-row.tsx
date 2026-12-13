import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { SLOT_LABEL, timeHM } from '@/domain/dates';
import { mealMacros } from '@/domain/nutrition';
import { cuisineName } from '@/domain/streak';
import type { Meal } from '@/domain/types';
import { useStore } from '@/store';
import { C, CUISINE_TINT, R } from '@/theme';
import { Icon } from './icons';
import { T } from './ui';

export function MealRow({ meal, chevron = false }: { meal: Meal; chevron?: boolean }) {
  const showLocal = useStore((s) => s.settings.showLocalNames);
  const kcal = Math.round(mealMacros(meal).kcal);
  const cuisine = meal.cuisine && meal.cuisine !== 'OTH' ? ` · ${cuisineName(meal.cuisine)}` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${meal.title}, ${SLOT_LABEL[meal.slot]}, ${kcal} kcal. Edit`}
      onPress={() => router.push({ pathname: '/meal/[id]', params: { id: meal.id } })}
      style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: R.row, padding: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ width: 48, height: 48, borderRadius: 12, overflow: 'hidden', backgroundColor: CUISINE_TINT[meal.cuisine] ?? CUISINE_TINT.OTH, alignItems: 'center', justifyContent: 'center' }}>
        {meal.photoUri ? (
          <Image source={{ uri: meal.photoUri }} style={{ width: 48, height: 48 }} contentFit="cover" />
        ) : (
          <T w="heavy" size={11} color="#334155">
            {meal.kind === 'pack' || meal.kind === 'barcode' ? 'SNK' : meal.cuisine}
          </T>
        )}
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <T w="bold" size={14} numberOfLines={1}>
          {meal.title}
        </T>
        <T size={12} color={C.muted} numberOfLines={1}>
          {SLOT_LABEL[meal.slot]} · {timeHM(meal.at)}
          {cuisine}
          {showLocal && meal.titleLocal ? ` · ${meal.titleLocal}` : ''}
        </T>
      </View>
      <T w="bold" size={14}>
        {kcal}
      </T>
      {chevron ? <Icon name="chevron" size={16} color={C.faint} /> : null}
    </Pressable>
  );
}
