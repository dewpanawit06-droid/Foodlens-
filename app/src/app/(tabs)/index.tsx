import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { DraftsList } from '@/components/drafts-list';
import { Icon } from '@/components/icons';
import { MealRow } from '@/components/meal-row';
import { CalorieRing } from '@/components/ring';
import { Banner, Button, Card, MacroBar, Screen, SectionTitle, T } from '@/components/ui';
import { buffetTotal } from '@/domain/buffet';
import { dayKey, longDate } from '@/domain/dates';
import { dayMacros } from '@/domain/nutrition';
import { computeStreak } from '@/domain/streak';
import { mealsOn, useStore } from '@/store';
import { C } from '@/theme';

export default function Today() {
  const today = dayKey();
  const meals = useStore((s) => s.meals);
  const drafts = useStore((s) => s.drafts);
  const targets = useStore((s) => s.targets);
  const buffet = useStore((s) => s.buffet);

  const todays = useMemo(() => mealsOn(meals, today), [meals, today]);
  const totals = useMemo(() => dayMacros(todays), [todays]);
  const streak = useMemo(() => computeStreak(meals, today), [meals, today]);
  const pending = useMemo(() => drafts.filter((d) => !(d.mode === 'buffet' && buffet && d.buffetId === buffet.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [drafts, buffet]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ gap: 2 }}>
          <T w="semibold" size={13} color={C.muted}>
            {longDate(today)}
          </T>
          <T w="heavy" size={28} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
            Today
          </T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${streak.current}-day streak. Open passport`}
            onPress={() => router.push('/passport')}
            style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.streakBg, flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Icon name="flame" size={16} />
            <T w="heavy" size={14} color={C.streakInk}>
              {streak.current}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profile and settings"
            onPress={() => router.push('/settings')}
            style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="profile" size={20} />
          </Pressable>
        </View>
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18 }}>
        <CalorieRing eaten={totals.kcal} target={targets.kcal} />
        <View style={{ flex: 1, gap: 12 }}>
          <Stat label="Daily target" value={`${targets.kcal.toLocaleString('en-US')} kcal`} />
          <Stat label="Eaten" value={`${Math.round(totals.kcal).toLocaleString('en-US')} kcal`} />
          <Stat label="Meals logged" value={String(todays.length)} />
        </View>
      </Card>

      <Card style={{ gap: 12, paddingVertical: 16, paddingHorizontal: 18 }}>
        <MacroBar label="Protein" value={totals.protein} target={targets.protein} color={C.protein} track={C.proteinTrack} />
        <MacroBar label="Carbs" value={totals.carbs} target={targets.carbs} color={C.carbs} track={C.carbsTrack} />
        <MacroBar label="Fat" value={totals.fat} target={targets.fat} color={C.fat} track={C.fatTrack} />
      </Card>

      {buffet && !buffet.finishedAt ? (
        <Banner
          tone="info"
          title={`Buffet live: ${buffet.name}`}
          body={`${Math.round(buffetTotal(buffet).kcal).toLocaleString('en-US')} kcal so far`}
          action={<Button label="Open" kind="secondary" onPress={() => router.push('/buffet')} style={{ minHeight: 44 }} />}
        />
      ) : null}

      <DraftsList drafts={pending} today={today} />

      <View style={{ gap: 8 }}>
        <SectionTitle
          title="Meals"
          right={
            <Pressable accessibilityRole="link" onPress={() => router.push('/history')} hitSlop={10}>
              <T w="bold" size={13} color={C.accent}>
                See all
              </T>
            </Pressable>
          }
        />
        {todays.length ? (
          todays.map((m) => <MealRow key={m.id} meal={m} />)
        ) : (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
            <Icon name="camera" size={28} color={C.accent} />
            <T w="bold" size={15}>
              Nothing logged yet today
            </T>
            <T size={13} color={C.muted} style={{ textAlign: 'center' }}>
              Snap your next meal. Food Lens works out the calories, protein, carbs and fat.
            </T>
            <Button label="Snap a meal" icon="camera" onPress={() => router.push('/snap')} style={{ alignSelf: 'stretch' }} />
          </Card>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="My menu" kind="secondary" icon="list" onPress={() => router.push('/my-menu')} style={{ flex: 1 }} />
        <Button label="Buffet" kind="secondary" icon="pot" onPress={() => router.push('/buffet')} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T w="semibold" size={12} color={C.muted}>
        {label}
      </T>
      <T w="bold" size={18}>
        {value}
      </T>
    </View>
  );
}
