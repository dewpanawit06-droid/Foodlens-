import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { DraftsList } from '@/components/drafts-list';
import { MealRow } from '@/components/meal-row';
import { Card, Screen, SectionTitle, T } from '@/components/ui';
import { addDays, dayKey, dowLetter, longDate, shortDate } from '@/domain/dates';
import { dayMacros } from '@/domain/nutrition';
import { mealsOn, useStore } from '@/store';
import { C } from '@/theme';

const CHART_H = 132;

export default function History() {
  const today = dayKey();
  const meals = useStore((s) => s.meals);
  const drafts = useStore((s) => s.drafts);
  const target = useStore((s) => s.targets.kcal);
  const [sel, setSel] = useState(today);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), [today]);
  const totals = useMemo(() => days.map((d) => Math.round(dayMacros(mealsOn(meals, d)).kcal)), [days, meals]);
  const logged = totals.filter((k) => k > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0;
  const max = Math.max(target * 1.25, ...totals, 1);
  const selMeals = mealsOn(meals, sel);
  const selKcal = totals[days.indexOf(sel)] ?? Math.round(dayMacros(selMeals).kcal);
  const buffetId = useStore((s) => s.buffet?.id);
  const toReview = drafts.filter((d) => d.status !== 'analyzing' && !(d.mode === 'buffet' && d.buffetId === buffetId));
  const olderDays = useMemo(() => {
    const set = new Set(meals.map((m) => m.day).filter((d) => d < days[0]));
    return [...set].sort().reverse().slice(0, 30);
  }, [meals, days]);

  return (
    <Screen bottom={8}>
      <View style={{ gap: 2 }}>
        <T w="semibold" size={13} color={C.muted}>
          Last 7 days
        </T>
        <T w="heavy" size={28} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
          History
        </T>
      </View>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T w="heavy" size={16}>
            Calories per day
          </T>
          <T w="semibold" size={12} color={C.muted}>
            {avg ? `Avg ${avg.toLocaleString('en-US')} · ` : ''}target {target.toLocaleString('en-US')}
          </T>
        </View>
        <View style={{ height: CHART_H + 26 }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: CHART_H - (target / max) * CHART_H, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: C.accent, opacity: 0.6 }} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: CHART_H + 26, gap: 8 }}>
            {days.map((d, i) => {
              const k = totals[i];
              const on = d === sel;
              const over = k > target;
              return (
                <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${longDate(d)}: ${k} kcal`} onPress={() => setSel(d)} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ height: CHART_H, justifyContent: 'flex-end', width: '100%', alignItems: 'center' }}>
                    <View style={{ width: '78%', maxWidth: 30, height: Math.max(k ? 6 : 3, (k / max) * CHART_H), borderRadius: 8, backgroundColor: k === 0 ? C.divider : on ? (over ? C.over : C.accent) : over ? '#FCD9A0' : C.barSoft }} />
                  </View>
                  <T w={on ? 'heavy' : 'bold'} size={11} color={on ? C.ink : C.muted}>
                    {d === today ? 'Today' : dowLetter(d)}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      {toReview.length ? (
        <>
          <SectionTitle title="To review" />
          <DraftsList drafts={toReview} today={today} />
        </>
      ) : null}

      <SectionTitle
        title={sel === today ? 'Today' : longDate(sel)}
        right={
          <T w="bold" size={14} color={C.muted}>
            {selKcal.toLocaleString('en-US')} kcal
          </T>
        }
      />
      {selMeals.length ? (
        <View style={{ gap: 8 }}>
          {selMeals.map((m) => (
            <MealRow key={m.id} meal={m} chevron />
          ))}
        </View>
      ) : (
        <Card>
          <T size={14} color={C.muted}>
            Nothing logged {sel === today ? 'yet today' : 'this day'}.
          </T>
        </Card>
      )}

      {olderDays.length ? (
        <>
          <SectionTitle title="Earlier" />
          <Card style={{ paddingVertical: 4 }}>
            {olderDays.map((d, i) => (
              <View key={d} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, alignItems: 'center', borderBottomWidth: i === olderDays.length - 1 ? 0 : 1, borderBottomColor: C.divider }}>
                <T w="semibold" size={14}>
                  {shortDate(d)}
                </T>
                <T w="bold" size={14} color={C.muted}>
                  {Math.round(dayMacros(mealsOn(meals, d)).kcal).toLocaleString('en-US')} kcal
                </T>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
