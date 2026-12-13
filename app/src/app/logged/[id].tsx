import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button, T } from '@/components/ui';
import { addDays, dayKey, dowLetter, shortDate, SLOT_LABEL } from '@/domain/dates';
import { dayMacros, mealMacros } from '@/domain/nutrition';
import { computeStreak, cuisineName, cuisinesInRange, isNewStamp } from '@/domain/streak';
import { mealsOn, useStore } from '@/store';
import { C } from '@/theme';

const STAMP_COLORS = ['#047857', '#B91C1C', '#1D4ED8', '#B45309', '#7C3AED', '#0E7490'];
const CONFETTI = [
  [40, 60, '#FBBF24', 0],
  [92, 30, '#6EE7B7', 1],
  [150, 80, '#93C5FD', 0],
  [236, 40, '#F9A8D4', 1],
  [290, 90, '#FFFFFF', 0],
  [340, 50, '#FBBF24', 1],
  [60, 150, '#FFFFFF', 1],
  [320, 170, '#6EE7B7', 0],
  [200, 20, '#FBBF24', 0],
] as const;

function stampWord(code: string): string {
  const n = cuisineName(code);
  return n === 'Other' ? 'MEAL' : n.length <= 6 ? n.toUpperCase() : code;
}

export default function Logged() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const meal = meals.find((m) => m.id === id);

  const [stamp] = useState(() => new Animated.Value(0));
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(stamp, { toValue: 1, friction: 5, tension: 70, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(fall, { toValue: 1, duration: 2400, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [stamp, fall]);

  const today = dayKey();
  const done = () => router.dismissTo('/');
  if (!meal) {
    return (
      <View style={{ flex: 1, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Button label="Back to today" onPress={done} />
      </View>
    );
  }

  const kcal = Math.round(mealMacros(meal).kcal);
  const left = Math.round(targets.kcal - dayMacros(mealsOn(meals, meal.day)).kcal);
  const streak = computeStreak(meals, today);
  const fresh = isNewStamp(meals, meal);
  const weekStart = addDays(today, -6);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const logged = new Set(meals.map((m) => m.day));
  const cuisines = cuisinesInRange(meals, weekStart, today);

  return (
    <View style={{ flex: 1, backgroundColor: C.accent }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }} aria-hidden>
        {CONFETTI.map(([x, y, color, round], i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: `${(x / 390) * 100}%`,
              top: y,
              width: round ? 8 : 10,
              height: round ? 8 : 6,
              borderRadius: round ? 4 : 0,
              backgroundColor: color,
              opacity: fall.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-60, 140] }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '220deg'] }) }],
            }}
          />
        ))}
      </View>

      <View style={{ paddingTop: insets.top + 24, paddingBottom: 44, alignItems: 'center', gap: 22, paddingHorizontal: 24 }}>
        <Animated.View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Passport stamp: ${cuisineName(meal.cuisine)}, ${shortDate(meal.day)}${fresh ? ', new stamp' : ''}`}
          style={{
            width: 172,
            height: 172,
            borderRadius: 86,
            borderWidth: 5,
            borderColor: C.stampBg,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: stamp.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }, { rotate: stamp.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '-8deg'] }) }],
          }}
        >
          <View style={{ width: 144, height: 144, borderRadius: 72, borderWidth: 2, borderStyle: 'dashed', borderColor: C.stampBg, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 10 }}>
            <T w="heavy" size={10} color={C.stampBg} style={{ letterSpacing: 1.4 }} numberOfLines={1}>
              {fresh ? 'NEW STAMP' : 'FOOD PASSPORT'}
            </T>
            <T w="heavy" size={stampWord(meal.cuisine).length > 5 ? 28 : 34} color={C.stampBg} style={{ letterSpacing: 1.2 }}>
              {stampWord(meal.cuisine)}
            </T>
            {meal.titleLocal ? (
              <T w="bold" size={14} color={C.stampBg} numberOfLines={1}>
                {meal.titleLocal}
              </T>
            ) : null}
            <T w="heavy" size={11} color={C.stampBg} style={{ letterSpacing: 1.6 }}>
              {shortDate(meal.day).toUpperCase()}
            </T>
          </View>
        </Animated.View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <T w="heavy" size={30} color={C.white} accessibilityRole="header">
            {SLOT_LABEL[meal.slot]} logged!
          </T>
          <T w="semibold" size={15} color="#D1FAE5" style={{ textAlign: 'center' }}>
            +{kcal.toLocaleString('en-US')} kcal · {left >= 0 ? `${left.toLocaleString('en-US')} kcal left` : `${(-left).toLocaleString('en-US')} kcal over`}
            {meal.day === today ? ' today' : ''}
          </T>
        </View>
      </View>

      <View style={{ flex: 1, marginTop: -24, backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: insets.bottom + 20, gap: 14 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${streak.current}-day streak. Open passport`} onPress={() => router.push('/passport')} style={{ backgroundColor: C.white, borderRadius: 18, padding: 14, paddingHorizontal: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="flame" size={20} color={C.flame} />
            <T w="heavy" size={16}>
              {streak.current}-day streak
            </T>
            <T w="semibold" size={12} color={C.muted} style={{ marginLeft: 'auto' }}>
              {streak.frozen.length ? '1 freeze used' : streak.current > 1 ? 'Logged every day' : 'Great start'}
            </T>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {week.map((d) => {
              const isToday = d === today;
              const on = logged.has(d);
              const frozen = streak.frozen.includes(d);
              return (
                <View key={d} style={{ alignItems: 'center', gap: 4, flex: 1 }} accessibilityLabel={`${d}${on ? ', logged' : frozen ? ', freeze' : ''}`}>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: isToday && on ? C.flame : on ? C.accent : frozen ? '#BFDBFE' : C.divider,
                      borderWidth: isToday && on ? 3 : 0,
                      borderColor: '#FED7AA',
                    }}
                  />
                  <T w={isToday ? 'heavy' : 'bold'} size={11} color={isToday ? C.ink : C.muted}>
                    {dowLetter(d)}
                  </T>
                </View>
              );
            })}
          </View>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push('/passport')} style={{ backgroundColor: C.white, borderRadius: 18, padding: 14, paddingHorizontal: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <T w="heavy" size={16}>
              Food passport
            </T>
            <T w="semibold" size={12} color={C.muted}>
              {cuisines.length} cuisine{cuisines.length === 1 ? '' : 's'} this week
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {cuisines.slice(0, 4).map((c, i) => (
              <View key={c} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: STAMP_COLORS[i % STAMP_COLORS.length], alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${[-6, 5, -3, 7][i % 4]}deg` }] }}>
                <T w="heavy" size={12} color={STAMP_COLORS[i % STAMP_COLORS.length]}>
                  {c}
                </T>
              </View>
            ))}
            <View accessibilityLabel="Next cuisine to try" style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: '#94A3B8', alignItems: 'center', justifyContent: 'center' }}>
              <T w="bold" size={20} color={C.muted}>
                ?
              </T>
            </View>
          </View>
        </Pressable>

        <View style={{ marginTop: 'auto', gap: 10 }}>
          <Button label="Done" onPress={done} />
          <Button label="Plan tomorrow" kind="ghost" onPress={() => router.replace('/tomorrow')} />
        </View>
      </View>
    </View>
  );
}
