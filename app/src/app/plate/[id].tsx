import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { Banner, Button, Card, Chips, Header, s, Screen, Stepper, T } from '@/components/ui';
import type { Plate } from '@/domain/types';
import { askClaude } from '@/services/ai';
import { deletePhoto, keepPhoto, photoBase64 } from '@/services/photos';
import { newId, useStore } from '@/store';
import { C } from '@/theme';

export default function PlateEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = useStore((st) => st.plates.find((p) => p.id === id));
  const count = useStore((st) => st.plates.length);
  const [p, setP] = useState<Plate>(existing ?? { id: newId('p'), name: '', shape: 'flat', diameterCm: 24, isDefault: count === 0 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warn' | 'danger'; text: string } | null>(null);
  const isNew = !existing;

  async function measure() {
    setMsg(null);
    let res: ImagePicker.ImagePickerResult;
    if (Platform.OS === 'web') {
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setMsg({ tone: 'warn', text: 'Camera access is off. Type the size in cm instead.' });
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    }
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    let uri: string | undefined;
    try {
      uri = await keepPhoto(res.assets[0].uri);
      const out = await askClaude({ task: 'plate', imageBase64: await photoBase64(uri) });
      if (out.task !== 'plate') throw new Error('Unexpected answer');
      const r = out.data;
      const diameter = Math.round(Math.min(45, Math.max(8, r.diameterCm)));
      setP((cur) => ({ ...cur, shape: r.shape, diameterCm: diameter, depthCm: r.shape === 'bowl' ? Math.max(2, Math.round(r.depthCm)) : undefined }));
      setMsg(r.cardFound ? { tone: 'info', text: `Measured with the card: about ${diameter} cm across. Adjust if it looks off.` } : { tone: 'warn', text: `No card found, so this is a guess (${diameter} cm). Check with a ruler or retake with a card.` });
    } catch (e) {
      setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Could not measure the plate.' });
    } finally {
      deletePhoto(uri);
      setBusy(false);
    }
  }

  function save() {
    const st = useStore.getState();
    st.savePlate({ ...p, name: p.name.trim() || (p.shape === 'bowl' ? 'Bowl' : 'Plate') });
    router.back();
  }

  function remove() {
    useStore.getState().deletePlate(p.id);
    router.back();
  }

  return (
    <Screen bottom={8}>
      <Header title={isNew ? 'New plate' : 'Edit plate'} />
      <Card style={{ gap: 12 }}>
        <T w="heavy" size={16}>
          Measure with a card
        </T>
        <T size={14} color={C.muted} style={{ lineHeight: 20 }}>
          Put the empty plate on a table with a bank-style card beside it, then take one photo from straight above. The photo is deleted after measuring.
        </T>
        <Button label={busy ? 'Measuring…' : 'Take the photo'} icon="card" onPress={measure} loading={busy} kind="secondary" />
      </Card>
      {msg ? <Banner tone={msg.tone} title={msg.text} /> : null}

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <T style={s.label}>Name</T>
          <TextInput value={p.name} onChangeText={(name) => setP({ ...p, name })} placeholder="e.g. Street-food plate" placeholderTextColor={C.faint} style={s.input} accessibilityLabel="Plate name" />
        </View>
        <Chips
          value={p.shape}
          onChange={(shape) => setP({ ...p, shape, depthCm: shape === 'bowl' ? (p.depthCm ?? 6) : undefined })}
          options={[
            { value: 'flat', label: 'Flat plate' },
            { value: 'bowl', label: 'Bowl' },
          ]}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T w="bold" size={15}>
            Across (rim to rim)
          </T>
          <Stepper value={`${p.diameterCm} cm`} label="Diameter" width={64} onDec={() => setP({ ...p, diameterCm: Math.max(8, p.diameterCm - 1) })} onInc={() => setP({ ...p, diameterCm: Math.min(45, p.diameterCm + 1) })} />
        </View>
        {p.shape === 'bowl' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T w="bold" size={15}>
              Depth
            </T>
            <Stepper value={`${p.depthCm ?? 6} cm`} label="Depth" width={64} onDec={() => setP({ ...p, depthCm: Math.max(2, (p.depthCm ?? 6) - 1) })} onInc={() => setP({ ...p, depthCm: Math.min(20, (p.depthCm ?? 6) + 1) })} />
          </View>
        ) : null}
        <Chips
          value={p.isDefault ? 'yes' : 'no'}
          onChange={(v) => setP({ ...p, isDefault: v === 'yes' })}
          options={[
            { value: 'yes', label: 'Default plate' },
            { value: 'no', label: 'Not default' },
          ]}
        />
      </Card>

      <Button label="Save plate" onPress={save} />
      {!isNew ? <Button label="Delete plate" kind="danger" onPress={remove} /> : null}
    </Screen>
  );
}
