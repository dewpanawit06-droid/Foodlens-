import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button, T } from '@/components/ui';
import { dayKey } from '@/domain/dates';
import type { Draft } from '@/domain/types';
import { AiError } from '@/services/ai-core';
import { mapLabel } from '@/services/ai-map';
import { askClaude } from '@/services/ai';
import { lookupBarcode } from '@/services/openfoodfacts';
import { keepPhoto, photoBase64 } from '@/services/photos';
import { processQueue } from '@/services/processor';
import { newId, useStore } from '@/store';
import { useWork } from '@/store/work';
import { C } from '@/theme';

type Mode = 'meal' | 'buffet' | 'pack' | 'code';

const MODES: { id: Mode; label: string; title: string }[] = [
  { id: 'meal', label: 'Meal', title: 'Snap your meal' },
  { id: 'buffet', label: 'Buffet', title: 'Buffet round' },
  { id: 'pack', label: 'Snack', title: 'Snap the pack' },
  { id: 'code', label: 'Barcode', title: 'Scan a barcode' },
];

const MINT = '#6EE7B7';

export default function Snap() {
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [mode, setMode] = useState<Mode>(params.mode && MODES.some((m) => m.id === params.mode) ? params.mode : 'meal');
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scanning = useRef(false);

  const plates = useStore((s) => s.plates);
  const buffet = useStore((s) => s.buffet);
  const [plateId, setPlateId] = useState<string | undefined>(plates.find((p) => p.isDefault)?.id);
  const plate = plates.find((p) => p.id === plateId);
  const cur = MODES.find((m) => m.id === mode)!;
  const isPlate = mode === 'meal' || mode === 'buffet';
  const buffetRound = (buffet && !buffet.finishedAt ? buffet.rounds.length : 0) + 1;

  async function handlePhoto(uri: string) {
    setError(null);
    if (mode === 'pack') return readPack(uri);
    setBusy('Saving photo…');
    try {
      const photoUri = await keepPhoto(uri);
      const st = useStore.getState();
      let buffetId: string | undefined;
      if (mode === 'buffet') {
        if (!st.buffet || st.buffet.finishedAt) {
          const b = { id: newId('b'), name: 'Buffet', startedAt: new Date().toISOString(), rounds: [], counters: [{ id: 'sushi', name: 'Sushi', kcalEach: 55, proteinEach: 2.5, carbsEach: 8, fatEach: 1, count: 0 }], pot: { items: [], shareWith: 1, extrasKcal: 0 } };
          st.setBuffet(b);
          buffetId = b.id;
        } else buffetId = st.buffet.id;
      }
      const d: Draft = { id: newId('d'), createdAt: new Date().toISOString(), day: dayKey(), photoUri, plateId, mode: mode === 'buffet' ? 'buffet' : 'meal', status: 'queued', attempts: 0, buffetId };
      st.addDraft(d);
      void processQueue();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (st.settings.aiMode === 'chat') router.replace({ pathname: '/ask/[id]', params: { id: d.id } });
      else if (mode === 'buffet') router.dismissTo('/buffet');
      else router.replace({ pathname: '/review/[id]', params: { id: d.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the photo');
    } finally {
      setBusy(null);
    }
  }

  async function readPack(uri: string) {
    setBusy('Reading the label…');
    try {
      const photoUri = await keepPhoto(uri);
      const res = await askClaude({ task: 'label', imageBase64: await photoBase64(photoUri) });
      const info = res.task === 'label' ? mapLabel(res.data) : null;
      if (!info) throw new AiError('No label found. Try a closer photo of the nutrition panel.', false, 'invalid');
      useWork.getState().setPack({ ...info, photoUri });
      router.replace('/snack');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the label');
    } finally {
      setBusy(null);
    }
  }

  async function onBarcode(r: BarcodeScanningResult) {
    if (scanning.current || busy) return;
    scanning.current = true;
    setBusy('Looking up product…');
    setError(null);
    try {
      void Haptics.selectionAsync().catch(() => {});
      const info = await lookupBarcode(r.data);
      if (!info) {
        setError('Not in Open Food Facts yet. Switch to Snack and snap the label instead.');
        setTimeout(() => (scanning.current = false), 2500);
        return;
      }
      useWork.getState().setPack(info);
      router.replace('/snack');
    } catch {
      setError('Could not reach Open Food Facts. Check your connection.');
      setTimeout(() => (scanning.current = false), 2500);
    } finally {
      setBusy(null);
    }
  }

  async function shoot() {
    if (!cam.current || busy) return;
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.8 });
      if (pic?.uri) await handlePhoto(pic.uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Camera error');
    }
  }

  async function pickFromGallery() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!r.canceled && r.assets[0]?.uri) await handlePhoto(r.assets[0].uri);
  }

  const shutterColor = mode === 'buffet' ? C.flame : mode === 'meal' ? C.white : MINT;
  const note =
    mode === 'buffet'
      ? 'Snap each plate before you eat. Leftovers? Set how much was left after.'
      : mode === 'pack'
        ? 'Snap the nutrition label or the front of the pack. We read the label and work out what you ate.'
        : mode === 'code'
          ? 'Point at the barcode. Nutrition comes from Open Food Facts, a free worldwide product database.'
          : plate
            ? `Using ${plate.name} (${plate.diameterCm} cm) as the ruler. Shoot from above at a slight angle.`
            : 'Shoot from above at a slight angle so every item is visible.';

  return (
    <View style={{ flex: 1, backgroundColor: C.camBg, paddingTop: insets.top + 8, paddingBottom: insets.bottom }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close camera" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={roundBtn}>
          <Icon name="close" size={22} color={C.white} />
        </Pressable>
        <T w="bold" size={17} color={C.white} accessibilityRole="header">
          {mode === 'buffet' ? `Buffet · round ${buffetRound}` : cur.title}
        </T>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: torch }} accessibilityLabel="Flash" onPress={() => setTorch((t) => !t)} style={[roundBtn, torch && { backgroundColor: MINT }]}>
          <T w="heavy" size={16} color={torch ? '#052E22' : C.white}>
            ϟ
          </T>
        </Pressable>
      </View>

      <View style={{ flex: 1, marginHorizontal: 12, marginVertical: 8, borderRadius: 24, overflow: 'hidden', backgroundColor: '#2A2620' }}>
        {perm?.granted ? (
          <CameraView
            ref={cam}
            style={{ flex: 1 }}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={mode === 'code' ? { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] } : undefined}
            onBarcodeScanned={mode === 'code' ? onBarcode : undefined}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, paddingBottom: 96, gap: 12 }}>
            <Icon name="camera" size={36} color={MINT} />
            <T w="bold" size={16} color={C.white} style={{ textAlign: 'center' }}>
              Food Lens needs the camera to see your food
            </T>
            <T size={13} color="#CBD5E1" style={{ textAlign: 'center' }}>
              Photos stay on your phone and are only sent to Claude for analysis.
            </T>
            {perm && !perm.canAskAgain && Platform.OS !== 'web' ? (
              <T size={13} color="#CBD5E1" style={{ textAlign: 'center' }}>
                Turn on camera access for Food Lens in your phone settings, or pick a photo from your gallery.
              </T>
            ) : (
              <Button label="Allow camera" onPress={() => void requestPerm()} style={{ alignSelf: 'stretch' }} />
            )}
          </View>
        )}

        {mode === 'pack' && perm?.granted ? <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', top: '12%', width: 250, height: 300, borderWidth: 3, borderColor: MINT, borderRadius: 18, opacity: 0.9 }} /> : null}
        {mode === 'code' && perm?.granted ? <View pointerEvents="none" style={{ position: 'absolute', left: 60, right: 60, top: '45%', height: 3, borderRadius: 2, backgroundColor: '#F87171' }} /> : null}

        <View style={{ position: 'absolute', bottom: 14, left: 14, right: 14, backgroundColor: 'rgba(11,18,16,0.82)', padding: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {isPlate && plate ? (
            <View style={{ backgroundColor: MINT, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <T w="heavy" size={11} color="#052E22">
                {plate.diameterCm} CM
              </T>
            </View>
          ) : null}
          <T size={12} color="#E2E8F0" style={{ flex: 1, lineHeight: 17 }}>
            {error ?? note}
          </T>
        </View>

        {busy ? (
          <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(11,18,16,0.6)', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <ActivityIndicator color={MINT} size="large" />
            <T w="bold" size={15} color={C.white}>
              {busy}
            </T>
          </View>
        ) : null}
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="What are you snapping?" style={{ marginHorizontal: 16, padding: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)', flexDirection: 'row', gap: 4 }}>
        {MODES.map((m) => {
          const on = m.id === mode;
          return (
            <Pressable
              key={m.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                setMode(m.id);
                setError(null);
                scanning.current = false;
              }}
              style={{ flex: 1, minHeight: 44, borderRadius: 999, backgroundColor: on ? MINT : 'transparent', alignItems: 'center', justifyContent: 'center' }}
            >
              <T w={on ? 'heavy' : 'bold'} size={13} color={on ? '#052E22' : '#E2E8F0'}>
                {m.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      {isPlate && plates.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 10 }}>
          {plates.map((p) => {
            const on = p.id === plateId;
            return (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPlateId(p.id)} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? MINT : 'rgba(255,255,255,0.25)', justifyContent: 'center' }}>
                <T w="bold" size={12} color={on ? MINT : '#E2E8F0'}>
                  {p.name} · {p.diameterCm} cm
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ height: 120, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 24 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Pick from gallery" onPress={() => void pickFromGallery()} style={sideBtn} disabled={mode === 'code'}>
          <Icon name="image" size={24} color={mode === 'code' ? '#475569' : '#E2E8F0'} />
          <T w="semibold" size={11} color={mode === 'code' ? '#475569' : '#E2E8F0'}>
            Gallery
          </T>
        </Pressable>
        {mode === 'code' ? (
          <View style={{ width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="barcode" size={40} color="#F87171" />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mode === 'buffet' ? 'Take photo of this round' : 'Take photo'}
            onPress={() => void shoot()}
            disabled={!perm?.granted || !!busy}
            style={({ pressed }) => ({ width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: shutterColor, alignItems: 'center', justifyContent: 'center', opacity: perm?.granted ? 1 : 0.4, transform: [{ scale: pressed ? 0.94 : 1 }] })}
          >
            <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: shutterColor }} />
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="My plates" onPress={() => router.push('/plates')} style={sideBtn}>
          <Icon name="plate" size={24} color="#E2E8F0" />
          <T w="semibold" size={11} color="#E2E8F0">
            Plates
          </T>
        </Pressable>
      </View>
    </View>
  );
}

const roundBtn = { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' } as const;
const sideBtn = { width: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 } as const;
