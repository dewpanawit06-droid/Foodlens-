import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { Card, Header, Screen, T } from '@/components/ui';
import { addDays, dayKey, dowLetter } from '@/domain/dates';
import { computeStreak, passport } from '@/domain/streak';
import { useStore } from '@/store';
import { C } from '@/theme';

const INKS = ['#047857', '#B91C1C', '#1D4ED8', '#B45309', '#7C3AED', '#0E7490', '#BE185D'];

export default function Passport() {
  const meals = useStore((s) => s.meals);
  const today = dayKey();
  const streak = computeStreak(meals, today);
  const stamps = passport(meals);
  const got = stamps.filter((s) => s.count > 0);
  const next = stamps.find((s) => s.count === 0);
  const logged = new Set(meals.map((m) => m.day));
  // Last 4 weeks, oldest first.
  const days = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));

  return (
    <Screen bottom={8}>
      <Header title="Streak & passport" />

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.streakBg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flame" size={30} color={C.flame} />
          </View>
          <View>
            <T w="heavy" size={28}>
              {streak.current} day{streak.current === 1 ? '' : 's'}
            </T>
            <T w="semibold" size={13} color={C.muted}>
              Best ever: {streak.best} day{streak.best === 1 ? '' : 's'}
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel="Last 4 weeks">
          {days.map((d) => {
            const on = logged.has(d);
            const frozen = streak.frozen.includes(d);
            const isToday = d === today;
            return (
              <View key={d} style={{ width: '12.4%', aspectRatio: 1, borderRadius: 999, backgroundColor: on ? (isToday ? C.flame : C.accent) : frozen ? '#BFDBFE' : C.divider, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${d}${on ? ' logged' : frozen ? ' freeze' : ''}`}>
                <T w="bold" size={11} color={on ? C.white : C.muted}>
                  {Number(d.slice(8))}
                </T>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {days.slice(-7).map((d) => (
            <T key={d} w="bold" size={10} color={C.faint} style={{ width: '12.4%', textAlign: 'center' }}>
              {dowLetter(d)}
            </T>
          ))}
        </View>
        <T size={13} color={C.muted} style={{ lineHeight: 19 }}>
          A day counts when you log at least one meal. Miss one? A weekly freeze saves your streak once a week.
        </T>
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T w="heavy" size={17}>
            Food passport
          </T>
          <T w="semibold" size={13} color={C.muted}>
            {got.length} of {stamps.length} stamps
          </T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, justifyContent: 'space-between' }}>
          {stamps.map((s, i) => {
            const on = s.count > 0;
            const ink = INKS[i % INKS.length];
            return (
              <View key={s.code} style={{ width: '23%', alignItems: 'center', gap: 4 }} accessibilityLabel={`${s.name}: ${on ? `${s.count} meals` : 'not yet'}`}>
                <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: on ? 3 : 2, borderStyle: on ? 'solid' : 'dashed', borderColor: on ? ink : '#CBD5E1', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: on ? `${[-6, 5, -3, 7][i % 4]}deg` : '0deg' }] }}>
                  <T w="heavy" size={13} color={on ? ink : '#94A3B8'}>
                    {s.code}
                  </T>
                  {on ? (
                    <T w="bold" size={10} color={ink}>
                      ×{s.count}
                    </T>
                  ) : null}
                </View>
                <T w="semibold" size={11} color={on ? C.ink : C.faint} numberOfLines={1}>
                  {s.name}
                </T>
              </View>
            );
          })}
        </View>
        <T size={13} color={C.muted} style={{ lineHeight: 19 }}>
          Each new cuisine you log adds a stamp.{next ? ` Try one new dish this week to unlock ${next.name}.` : ' You’ve collected them all!'}
        </T>
      </Card>
    </Screen>
  );
}
