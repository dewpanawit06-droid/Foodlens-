import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, TextInput, View } from 'react-native';

import { ItemEditor, SlotPicker, TotalsCard } from '@/components/item-editor';
import { Banner, Button, Card, Header, s, Screen, T } from '@/components/ui';
import { slotForTime } from '@/domain/dates';
import { itemsMacros } from '@/domain/nutrition';
import { cuisineName } from '@/domain/streak';
import type { Meal, Slot } from '@/domain/types';
import { deletePhoto } from '@/services/photos';
import { retryDraft } from '@/services/processor';
import { newId, useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

export default function Review() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useStore((st) => st.drafts.find((d) => d.id === id));
  const plates = useStore((st) => st.plates);
  const chat = useStore((st) => st.settings.aiMode === 'chat');
  const items = useWork((w) => w.items);
  const setItems = useWork((w) => w.setItems);
  const [slot, setSlot] = useState<Slot>(() => slotForTime(new Date(draft?.createdAt ?? Date.now())));
  const [title, setTitle] = useState('');
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // When the analysis arrives, copy it into the editor once (render-time update, no effect).
  const readyKey = draft?.status === 'ready' && draft.result ? draft.id : null;
  if (readyKey !== loadedFor) {
    setLoadedFor(readyKey);
    if (draft?.result && readyKey) {
      setTitle(draft.result.title);
      if (draft.result.slotGuess) setSlot(draft.result.slotGuess);
    }
  }
  // The item list lives in the shared work store so "Add an item" can append to it.
  useEffect(() => {
    setItems(readyKey && draft?.result ? draft.result.items : []);
    // Only when a different analysis becomes ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyKey, setItems]);

  if (!draft) {
    return (
      <Screen>
        <Header title="Review meal" />
        <Banner title="This photo was already logged or discarded." />
        <Button label="Back to today" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const plate = plates.find((p) => p.id === draft.plateId);
  const result = draft.result;
  const waiting = draft.status === 'queued' || draft.status === 'analyzing' || (chat && draft.status === 'failed');
  const kcal = Math.round(itemsMacros(items).kcal);
  const hasHidden = items.some((i) => i.hidden);

  function log() {
    if (!draft) return;
    const at = draft.createdAt;
    const meal: Meal = {
      id: newId('m'),
      at,
      day: draft.day,
      slot,
      kind: 'photo',
      title: title.trim() || result?.title || items[0]?.name || 'Meal',
      titleLocal: result?.titleLocal,
      cuisine: result?.cuisine ?? 'OTH',
      items,
      photoUri: draft.photoUri,
      plateId: draft.plateId,
    };
    const st = useStore.getState();
    st.addMeal(meal);
    st.removeDraft(draft.id);
    router.replace({ pathname: '/logged/[id]', params: { id: meal.id } });
  }

  function discard() {
    const go = () => {
      if (!draft) return;
      deletePhoto(draft.photoUri);
      useStore.getState().removeDraft(draft.id);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Discard this photo?', 'The photo will be deleted and nothing is logged.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: go },
    ]);
  }

  const subtitle = waiting
    ? 'Analysing…'
    : `${items.length} item${items.length === 1 ? '' : 's'} found${plate ? ` · ${plate.name} ${plate.diameterCm} cm` : ''}`;

  return (
    <Screen bottom={8}>
      <Header title="Review meal" subtitle={subtitle} />

      <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: C.line, height: 200 }}>
        <Image source={{ uri: draft.photoUri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Your meal photo" />
        {waiting ? (
          <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(11,18,16,0.45)', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <ActivityIndicator color="#6EE7B7" size="large" />
            <T w="bold" size={15} color={C.white}>
              {chat ? 'Waiting for your chat app' : draft.status === 'analyzing' ? 'Claude is looking at your food…' : draft.error ? 'Waiting for connection' : 'In the queue'}
            </T>
            {draft.error && !chat ? (
              <T size={12} color="#E2E8F0" style={{ textAlign: 'center', paddingHorizontal: 24 }}>
                {draft.error}
              </T>
            ) : null}
          </View>
        ) : null}
      </View>

      {draft.status === 'failed' && !chat ? (
        <Banner tone="danger" title="Could not analyse this photo" body={draft.error} action={<Button label="Retry" kind="secondary" onPress={() => retryDraft(draft.id)} style={{ minHeight: 44 }} />} />
      ) : null}
      {chat && draft.status !== 'ready' ? <Button label="Analyse in your chat app" onPress={() => router.replace({ pathname: '/ask/[id]', params: { id: draft.id } })} /> : null}
      {waiting && !chat ? <Banner tone="info" title="Your photo is safe" body="It stays saved until you log or discard it. You can leave this screen; it will appear on Today when ready." /> : null}
      {result?.notFood ? <Banner title="That doesn’t look like food" body="Add items by hand, or discard the photo." /> : null}

      {!waiting ? (
        <>
          <Card style={{ gap: 6 }}>
            {result && !result.notFood ? (
              <T w="bold" size={12} color={C.muted}>
                {(cuisineName(result.cuisine) === 'Other' ? 'MEAL' : cuisineName(result.cuisine).toUpperCase()) + ' · ' + slot.toUpperCase()}
              </T>
            ) : null}
            <TextInput value={title} onChangeText={setTitle} placeholder="Meal name" placeholderTextColor={C.faint} style={[s.input, { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18, borderWidth: 0, paddingHorizontal: 0, minHeight: 36 }]} accessibilityLabel="Meal name" />
            {result?.titleLocal ? (
              <T size={14} color={C.muted}>
                {result.titleLocal}
              </T>
            ) : null}
          </Card>

          <ItemEditor items={items} onChange={setItems} addTarget="work" />
          <TotalsCard items={items} />

          {hasHidden ? (
            <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
              Cooking oil and other hidden extras aren’t visible in photos, so they’re added from the typical recipe. Adjust or remove them if your dish was different.
            </T>
          ) : null}
          {result?.notes ? (
            <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
              {result.notes}
            </T>
          ) : null}

          <SlotPicker value={slot} onChange={setSlot} />
          <Button label={`Log meal · ${kcal.toLocaleString('en-US')} kcal`} onPress={log} disabled={!items.length} />
        </>
      ) : null}
      <Button label="Discard photo" kind="ghost" onPress={discard} />
    </Screen>
  );
}
