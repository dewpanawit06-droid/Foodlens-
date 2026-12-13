import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { suggestTargets } from '@/domain/targets';
import type { Activity, Goal, Profile, Sex, Targets } from '@/domain/types';
import { useStore } from '@/store';
import { C } from '@/theme';
import { Button, Card, Chips, Header, MacroTriplet, Screen, Stepper, T } from './ui';

type Row = { key: 'age' | 'heightCm' | 'weightKg'; label: string; unit: string; step: number; min: number; max: number };
const ROWS: Row[] = [
  { key: 'age', label: 'Age', unit: '', step: 1, min: 14, max: 100 },
  { key: 'heightCm', label: 'Height', unit: ' cm', step: 1, min: 120, max: 230 },
  { key: 'weightKg', label: 'Weight', unit: ' kg', step: 1, min: 30, max: 250 },
];

/** Profile → suggested daily targets, with manual fine-tuning. Used by first run and Settings. */
export function TargetsEditor({ first }: { first: boolean }) {
  const store = useStore();
  const [p, setP] = useState<Profile>(store.profile);
  const [custom, setCustom] = useState<Targets | null>(first ? null : store.targets);
  const suggested = suggestTargets(p);
  const t = custom ?? suggested;
  const changeProfile = (next: Profile) => {
    setP(next);
    setCustom(null);
  };
  const bump = (k: keyof Targets, d: number) => setCustom({ ...t, [k]: Math.max(0, t[k] + d) });

  function save() {
    if (first) {
      store.finishOnboarding(p, t);
      router.replace('/');
    } else {
      store.setProfile(p);
      store.setTargets(t);
      router.back();
    }
  }

  return (
    <Screen bottom={8}>
      {first ? (
        <View style={{ gap: 6, paddingTop: 8 }}>
          <T w="heavy" size={13} color={C.accent} style={{ letterSpacing: 1 }}>
            WELCOME TO FOOD LENS
          </T>
          <T w="heavy" size={28} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
            Your daily targets
          </T>
          <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
            A starting point from your body and goal. Change it any time.
          </T>
        </View>
      ) : (
        <Header title="Daily targets" subtitle="From your body and goal" />
      )}

      <Card style={{ gap: 12 }}>
        <Chips
          value={p.sex}
          onChange={(sex: Sex) => changeProfile({ ...p, sex })}
          options={[
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
          ]}
        />
        {ROWS.map((r) => (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T w="bold" size={15}>
              {r.label}
            </T>
            <Stepper
              value={`${p[r.key]}${r.unit}`}
              label={r.label}
              width={70}
              onDec={() => changeProfile({ ...p, [r.key]: Math.max(r.min, p[r.key] - r.step) })}
              onInc={() => changeProfile({ ...p, [r.key]: Math.min(r.max, p[r.key] + r.step) })}
            />
          </View>
        ))}
        <T w="bold" size={13} color={C.muted}>
          Activity
        </T>
        <Chips
          value={p.activity}
          onChange={(activity: Activity) => changeProfile({ ...p, activity })}
          options={[
            { value: 'sedentary', label: 'Desk' },
            { value: 'light', label: 'Light' },
            { value: 'moderate', label: 'Active' },
            { value: 'active', label: 'Very active' },
          ]}
        />
        <T w="bold" size={13} color={C.muted}>
          Goal
        </T>
        <Chips
          value={p.goal}
          onChange={(goal: Goal) => changeProfile({ ...p, goal })}
          options={[
            { value: 'lose', label: 'Lose weight' },
            { value: 'keep', label: 'Stay' },
            { value: 'gain', label: 'Build up' },
          ]}
        />
      </Card>

      <Card style={{ gap: 12, backgroundColor: C.accentSoft, borderWidth: 1, borderColor: C.accentSoftLine }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <T w="heavy" size={11} color={C.accent} style={{ letterSpacing: 1 }}>
              {custom ? 'YOUR TARGETS' : 'SUGGESTED'}
            </T>
            <T w="heavy" size={30}>
              {t.kcal.toLocaleString('en-US')}{' '}
              <T w="bold" size={15} color={C.muted}>
                kcal
              </T>
            </T>
          </View>
          <Stepper value="kcal" label="Calories" width={44} onDec={() => bump('kcal', -50)} onInc={() => bump('kcal', 50)} />
        </View>
        <MacroTriplet p={t.protein} c={t.carbs} f={t.fat} />
        {!first ? (
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
            <Stepper value={`P ${t.protein}`} label="Protein" width={56} onDec={() => bump('protein', -5)} onInc={() => bump('protein', 5)} />
            <Stepper value={`C ${t.carbs}`} label="Carbs" width={56} onDec={() => bump('carbs', -10)} onInc={() => bump('carbs', 10)} />
            <Stepper value={`F ${t.fat}`} label="Fat" width={50} onDec={() => bump('fat', -5)} onInc={() => bump('fat', 5)} />
          </View>
        ) : null}
        <T size={12} color={C.muted}>
          Mifflin–St Jeor estimate{custom ? ', adjusted by you' : ''}. Not medical advice.
        </T>
      </Card>

      <Button label={first ? 'Use these targets' : 'Save targets'} onPress={save} />
      {custom && !first ? <Button label="Reset to suggested" kind="ghost" onPress={() => setCustom(null)} /> : null}
    </Screen>
  );
}
