import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { DraftsList } from '@/components/drafts-list';
import { Banner, Button, Card, Chips, Header, Screen, Stepper, T } from '@/components/ui';
import { buffetCheer, buffetRange, buffetToItems, buffetTotal, countersMacros, potMacros, roundMacros } from '@/domain/buffet';
import { dayKey, slotForTime, timeHM } from '@/domain/dates';
import { dayMacros, itemMacros, itemsMacros } from '@/domain/nutrition';
import type { BuffetRound, Meal } from '@/domain/types';
import { deletePhoto } from '@/services/photos';
import { mealsOn, newId, useStore } from '@/store';
import { C } from '@/theme';

const LEFTOVERS = [
  { value: 0, label: 'All eaten' },
  { value: 0.25, label: '¼ left' },
  { value: 0.33, label: '⅓ left' },
  { value: 0.5, label: '½ left' },
];
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export default function Buffet() {
  const buffet = useStore((s) => s.buffet);
  const drafts = useStore((s) => s.drafts);
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const update = useStore((s) => s.updateBuffet);
  const [tab, setTab] = useState<'serve' | 'table'>('serve');
  const [open, setOpen] = useState<string | null>(null);

  if (!buffet) {
    return (
      <Screen>
        <Header title="Buffet" />
        <Card style={{ gap: 8 }}>
          <T w="heavy" size={17}>
            All-you-can-eat, made easy
          </T>
          <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
            Snap each plate as you go. Food Lens adds the rounds up, takes off what you leave, counts sushi by the piece and splits a shared hot pot.
          </T>
        </Card>
        <Button label="Start a buffet" onPress={() => router.replace({ pathname: '/snap', params: { mode: 'buffet' } })} />
      </Screen>
    );
  }

  const today = dayKey();
  const room = Math.max(0, targets.kcal - dayMacros(mealsOn(meals, today)).kcal);
  const total = buffetTotal(buffet).kcal;
  const range = buffetRange(total);
  const scale = Math.max(total, room, 1);
  const over = total - room;
  const waiting = drafts.filter((d) => d.buffetId === buffet.id);
  const minutes = Math.round((Date.now() - new Date(buffet.startedAt).getTime()) / 60000);
  const sushi = buffet.counters[0];
  const potRaw = itemsMacros(buffet.pot.items).kcal;
  const potShare = potMacros(buffet).kcal;
  const nextRound = buffet.rounds.length + waiting.length + 1;

  const setRound = (id: string, patch: Partial<BuffetRound>) => update((b) => ({ ...b, rounds: b.rounds.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const moveToPot = (r: BuffetRound) => update((b) => ({ ...b, rounds: b.rounds.filter((x) => x.id !== r.id), pot: { ...b.pot, items: [...b.pot.items, ...r.items] } }));
  const removeRound = (r: BuffetRound) => {
    deletePhoto(r.photoUri);
    update((b) => ({ ...b, rounds: b.rounds.filter((x) => x.id !== r.id) }));
  };

  function finish() {
    if (!buffet) return;
    const go = () => {
      if (!buffet) return;
      const items = buffetToItems(buffet, () => newId('i'));
      const st = useStore.getState();
      for (const d of st.drafts.filter((x) => x.buffetId === buffet.id)) st.removeDraft(d.id);
      if (!items.length) {
        st.setBuffet(null);
        router.dismissTo('/');
        return;
      }
      const start = new Date(buffet.startedAt);
      const meal: Meal = {
        id: newId('m'),
        at: buffet.startedAt,
        day: dayKey(start),
        slot: slotForTime(start),
        kind: 'buffet',
        title: buffet.name === 'Buffet' ? `Buffet · ${buffet.rounds.length} round${buffet.rounds.length === 1 ? '' : 's'}` : buffet.name,
        cuisine: 'OTH',
        items,
        photoUri: buffet.rounds[0]?.photoUri,
        note: `Range ${fmt(range.low)}–${fmt(range.high)} kcal`,
      };
      st.addMeal(meal);
      st.setBuffet(null);
      router.replace({ pathname: '/logged/[id]', params: { id: meal.id } });
    };
    if (Platform.OS === 'web' || !waiting.length) return go();
    Alert.alert('Finish now?', `${waiting.length} photo${waiting.length === 1 ? ' is' : 's are'} still being analysed and won’t be counted.`, [
      { text: 'Wait', style: 'cancel' },
      { text: 'Finish', onPress: go },
    ]);
  }

  return (
    <Screen bottom={8}>
      <Header title={buffet.name === 'Buffet' ? 'Buffet' : `Buffet: ${buffet.name}`} subtitle={`Live · started ${timeHM(buffet.startedAt)} · ${minutes} min`} />

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T w="heavy" size={32}>
            {fmt(total)}
          </T>
          <T w="semibold" size={14} color={C.muted}>
            kcal so far
          </T>
          <T size={12} color={C.faint} style={{ marginLeft: 'auto' }}>
            about {fmt(range.low)}–{fmt(range.high)}
          </T>
        </View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: C.ring, flexDirection: 'row', overflow: 'hidden' }} accessibilityLabel={`Room today ${fmt(room)} kcal`}>
          <View style={{ width: `${(Math.min(total, room) / scale) * 100}%`, backgroundColor: C.accent }} />
          {over > 0 ? <View style={{ width: `${(over / scale) * 100}%`, backgroundColor: C.over }} /> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T w="semibold" size={12} color={C.muted}>
            Room today: {fmt(room)} kcal
          </T>
          {over > 0 ? (
            <T w="bold" size={12} color={C.carbs}>
              +{fmt(over)} past today
            </T>
          ) : null}
        </View>
        <T w="bold" size={14} color={C.accent}>
          {buffetCheer(total, room)}
        </T>
      </Card>

      <Chips
        value={tab}
        onChange={setTab}
        options={[
          { value: 'serve', label: 'Buffet line' },
          { value: 'table', label: 'Cook at table' },
        ]}
      />

      {tab === 'serve' ? (
        <>
          {waiting.length ? <DraftsList drafts={waiting} today={today} /> : null}
          {buffet.rounds.length === 0 && !waiting.length ? <Banner tone="info" title="Snap your first plate" body="Each photo becomes a round. Snap again after eating if you leave some." /> : null}
          {buffet.rounds.map((r, i) => {
            const k = roundMacros(r).kcal;
            const full = itemsMacros(r.items).kcal;
            const isOpen = open === r.id;
            return (
              <Card key={r.id} style={{ gap: 10, padding: 12 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : r.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {r.photoUri ? (
                    <Image source={{ uri: r.photoUri }} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="cover" />
                  ) : (
                    <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <T w="heavy" size={13} color={C.accent}>
                        R{i + 1}
                      </T>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <T w="bold" size={14} numberOfLines={1}>
                      {r.label}
                    </T>
                    <T size={12} color={C.muted}>
                      {timeHM(r.at)} · {r.leftover > 0 ? `${LEFTOVERS.find((l) => l.value === r.leftover)?.label ?? 'some left'} · −${fmt(full - k)}` : 'all eaten'}
                    </T>
                  </View>
                  <T w="heavy" size={16}>
                    {fmt(k)}
                  </T>
                </Pressable>
                {isOpen ? (
                  <View style={{ gap: 10 }}>
                    {r.items.map((it) => (
                      <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <T size={13} color={C.muted} style={{ flex: 1 }} numberOfLines={1}>
                          {it.name} · {it.grams} g
                        </T>
                        <T w="semibold" size={13} color={C.muted}>
                          {fmt(itemMacros(it).kcal)}
                        </T>
                      </View>
                    ))}
                    <T w="bold" size={13}>
                      How much did you leave?
                    </T>
                    <Chips value={r.leftover} onChange={(v) => setRound(r.id, { leftover: v })} options={LEFTOVERS} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button label="Raw food for the pot" kind="secondary" onPress={() => moveToPot(r)} style={{ flex: 1 }} />
                      <Button label="Remove" kind="ghost" onPress={() => removeRound(r)} />
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })}
          {sushi ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T w="bold" size={15}>
                  {sushi.name}, tap per piece
                </T>
                <T size={12} color={C.muted}>
                  ~{sushi.kcalEach} kcal each · {fmt(countersMacros({ counters: [sushi] }).kcal)} kcal
                </T>
              </View>
              <Stepper
                value={String(sushi.count)}
                label={sushi.name}
                onDec={() => update((b) => ({ ...b, counters: b.counters.map((c, j) => (j === 0 ? { ...c, count: Math.max(0, c.count - 1) } : c)) }))}
                onInc={() => update((b) => ({ ...b, counters: b.counters.map((c, j) => (j === 0 ? { ...c, count: c.count + 1 } : c)) }))}
              />
            </Card>
          ) : null}
        </>
      ) : (
        <>
          <Card style={{ gap: 8 }}>
            <T w="heavy" size={15}>
              Raw plates for the pot
            </T>
            {buffet.pot.items.length === 0 ? (
              <T size={13} color={C.muted} style={{ lineHeight: 19 }}>
                Snap raw plates before they go in the pot, then open the round and tap “Raw food for the pot”. Or add items by hand.
              </T>
            ) : (
              buffet.pot.items.map((it) => (
                <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 32, alignItems: 'center' }}>
                  <T size={14} style={{ flex: 1 }} numberOfLines={1}>
                    {it.name} · {it.grams} g
                  </T>
                  <T w="bold" size={14}>
                    {fmt(itemMacros(it).kcal)}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${it.name}`} onPress={() => update((b) => ({ ...b, pot: { ...b.pot, items: b.pot.items.filter((x) => x.id !== it.id) } }))} hitSlop={8} style={{ paddingLeft: 12 }}>
                    <T w="bold" size={16} color={C.danger}>
                      ×
                    </T>
                  </Pressable>
                </View>
              ))
            )}
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/add-food', params: { target: 'pot' } })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T w="heavy" size={14} color={C.accent}>
                + Add to the pot
              </T>
            </Pressable>
          </Card>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <T w="bold" size={15}>
                  Sharing the pot with
                </T>
                <T size={12} color={C.muted}>
                  Pot {fmt(potRaw)} kcal ÷ {buffet.pot.shareWith}
                </T>
              </View>
              <Stepper
                value={buffet.pot.shareWith === 1 ? 'Just me' : `${buffet.pot.shareWith} people`}
                label="People sharing"
                width={74}
                onDec={() => update((b) => ({ ...b, pot: { ...b.pot, shareWith: Math.max(1, b.pot.shareWith - 1) } }))}
                onInc={() => update((b) => ({ ...b, pot: { ...b.pot, shareWith: Math.min(12, b.pot.shareWith + 1) } }))}
              />
            </View>
            <Chips
              value={buffet.pot.extrasKcal > 0 ? 'yes' : 'no'}
              onChange={(v) => update((b) => ({ ...b, pot: { ...b.pot, extrasKcal: v === 'yes' ? 150 : 0 } }))}
              options={[
                { value: 'yes', label: '+ Broth & dipping sauce (~150)' },
                { value: 'no', label: 'No sauce' },
              ]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 10 }}>
              <T w="bold" size={15}>
                Your share
              </T>
              <T w="heavy" size={15}>
                {fmt(potShare)} kcal
              </T>
            </View>
          </Card>
        </>
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label={`Snap round ${nextRound}`} icon="camera" onPress={() => router.push({ pathname: '/snap', params: { mode: 'buffet' } })} style={{ flex: 1 }} />
        <Button label="Finish" kind="secondary" onPress={finish} />
      </View>
    </Screen>
  );
}
