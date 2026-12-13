import Slider from '@react-native-community/slider';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SlotPicker } from '@/components/item-editor';
import { Banner, Button, Card, Header, MacroTriplet, Screen, T } from '@/components/ui';
import { dayKey } from '@/domain/dates';
import { amountText, QUICK_PICKS, snackCheer, snackGrams, snackMacros } from '@/domain/snack';
import type { Meal, Slot } from '@/domain/types';
import { newId, useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

export default function Snack() {
  const pack = useWork((w) => w.pack);
  const [pct, setPct] = useState(50);
  const [slot, setSlot] = useState<Slot>('snack');

  if (!pack) {
    return (
      <Screen>
        <Header title="Snack pack" />
        <Banner title="No pack to log" body="Snap the pack or scan its barcode first." />
        <Button label="Open camera" onPress={() => router.replace('/snap')} />
      </Screen>
    );
  }

  const m = snackMacros(pack.per100, pack.packGrams, pct);
  const kcal = Math.round(m.kcal);
  const set = (v: number) => setPct(Math.max(0, Math.min(100, Math.round(v))));
  const sourceText = pack.source === 'openfoodfacts' ? 'Open Food Facts' : pack.estimated ? 'Estimated from pack type' : 'Label read';

  function log() {
    if (!pack) return;
    const now = new Date();
    const grams = Math.round(snackGrams(pack.packGrams, pct) * 10) / 10;
    const meal: Meal = {
      id: newId('m'),
      at: now.toISOString(),
      day: dayKey(now),
      slot,
      kind: pack.source === 'openfoodfacts' ? 'barcode' : 'pack',
      title: pack.name,
      cuisine: 'OTH',
      photoUri: pack.photoUri,
      items: [
        {
          id: newId('i'),
          name: pack.brand ? `${pack.name} (${pack.brand})` : pack.name,
          grams,
          per100: pack.per100,
          source: pack.source,
          sourceLabel: pack.source === 'openfoodfacts' ? 'Open Food Facts' : 'Pack label',
          confidence: pack.estimated ? 0.6 : 0.95,
          step: Math.max(1, Math.round(pack.packGrams / 10)),
        },
      ],
      note: amountText(pack.packGrams, pct, pack.pieces, pack.pieceName),
    };
    useStore.getState().addMeal(meal);
    useWork.getState().setPack(null);
    router.replace({ pathname: '/logged/[id]', params: { id: meal.id } });
  }

  return (
    <Screen bottom={8}>
      <Header title="Snack pack" />
      <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: C.stampBg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          {pack.photoUri ? <Image source={{ uri: pack.photoUri }} style={{ width: 72, height: 72 }} contentFit="cover" accessibilityLabel="Pack photo" /> : <T size={30}>🍘</T>}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T w="heavy" size={17} numberOfLines={2}>
            {pack.name}
          </T>
          <T w="semibold" size={13} color={C.muted}>
            Whole pack {pack.packGrams} g{pack.pieces ? ` · ${pack.pieces} ${pack.pieceName ?? 'pieces'}` : ''}
          </T>
          <T size={12} color={C.faint}>
            {sourceText} · per 100 g: {Math.round(pack.per100.kcal)} kcal
          </T>
        </View>
      </Card>

      {pack.estimated ? <Banner title="Couldn’t read the nutrition panel" body="These values are an estimate for this kind of snack. Snap the back of the pack for exact numbers." /> : null}

      <Card style={{ gap: 14 }}>
        <View>
          <T w="heavy" size={18} accessibilityRole="header">
            How much did you eat?
          </T>
          <T size={13} color={C.muted}>
            Slide, or tap a quick pick
          </T>
        </View>
        <Slider
          minimumValue={0}
          maximumValue={100}
          step={pack.pieces ? 100 / pack.pieces : 1}
          value={pct}
          onValueChange={set}
          minimumTrackTintColor={C.accent}
          maximumTrackTintColor={C.ring}
          thumbTintColor={C.accent}
          accessibilityLabel="Amount eaten, percent of pack"
          style={{ height: 40 }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {QUICK_PICKS.map((q) => {
            const on = q.v === pct;
            return (
              <Pressable key={q.v} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set(q.v)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accent : C.white, alignItems: 'center', justifyContent: 'center' }}>
                <T w="bold" size={13} color={on ? C.white : C.ink}>
                  {q.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        <View style={{ alignItems: 'center', gap: 2, paddingVertical: 4 }} accessibilityLiveRegion="polite">
          <T w="heavy" size={40}>
            {kcal}{' '}
            <T w="bold" size={16} color={C.muted}>
              kcal
            </T>
          </T>
          <T w="semibold" size={13} color={C.muted}>
            {amountText(pack.packGrams, pct, pack.pieces, pack.pieceName)}
          </T>
          <T w="bold" size={14} color={C.accent}>
            {snackCheer(pct)}
          </T>
        </View>
        <MacroTriplet p={m.protein} c={m.carbs} f={m.fat} />
      </Card>

      <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
        {pack.source === 'openfoodfacts' ? 'Values from Open Food Facts for this barcode.' : 'Values read from the pack’s nutrition label.'} Packs with a barcode are checked against Open Food Facts too.
      </T>
      <SlotPicker value={slot} onChange={setSlot} />
      <Button label={`Log snack · ${kcal} kcal`} onPress={log} disabled={pct <= 0} />
    </Screen>
  );
}
