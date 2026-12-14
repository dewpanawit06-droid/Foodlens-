import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Switch, TextInput, View } from 'react-native';

import { Banner, Button, Card, Chips, Divider, Header, s, Screen, SectionTitle, Stepper, T } from '@/components/ui';
import { mealsToCsv } from '@/domain/csv';
import { dayKey } from '@/domain/dates';
import { setReminders } from '@/services/notifications';
import { deleteAllPhotos } from '@/services/photos';
import { getApiKey, looksLikeKey, setApiKey } from '@/services/secrets';
import { monthUsage, useStore } from '@/store';
import { C } from '@/theme';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 36, alignItems: 'center' }}>
      <T size={15}>{label}</T>
      <T w="bold" size={15}>
        {value}
      </T>
    </View>
  );
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <T w="semibold" size={15}>
          {label}
        </T>
        {hint ? (
          <T size={12} color={C.muted}>
            {hint}
          </T>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent, false: C.line }} thumbColor={C.white} accessibilityLabel={label} />
    </View>
  );
}

export default function Settings() {
  const targets = useStore((st) => st.targets);
  const settings = useStore((st) => st.settings);
  const setSettings = useStore((st) => st.setSettings);
  const usage = monthUsage(useStore((st) => st.usage));
  const meals = useStore((st) => st.meals);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [editingKey, setEditingKey] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    getApiKey().then((k) => setHasKey(!!k));
  }, []);

  async function saveKey() {
    if (!looksLikeKey(keyInput)) return setNote('That doesn’t look like a Claude API key. It starts with “sk-ant-”.');
    await setApiKey(keyInput);
    setKeyInput('');
    setEditingKey(false);
    setHasKey(true);
    setNote('Key saved on this device.');
  }

  async function removeKey() {
    await setApiKey('');
    setHasKey(false);
    setNote('Key removed.');
  }

  async function toggleReminders(on: boolean) {
    const ok = await setReminders(on);
    setSettings({ reminders: ok ? on : false });
    if (!ok) setNote('Notifications are off for Food Lens. Turn them on in your phone’s Settings.');
  }

  async function exportCsv() {
    const csv = mealsToCsv([...meals].sort((a, b) => a.at.localeCompare(b.at)));
    const name = `food-lens-${dayKey()}.csv`;
    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      return;
    }
    const f = new File(Paths.cache, name);
    if (f.exists) f.delete();
    f.create();
    f.write(csv);
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: 'Export my data' });
  }

  function wipe() {
    const go = async () => {
      deleteAllPhotos();
      await setApiKey('');
      await setReminders(false);
      useStore.getState().wipe();
      router.replace('/onboarding');
    };
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('Delete all meals, photos, plates, dishes and your API key from this device?')) void go();
      return;
    }
    Alert.alert('Delete my data?', 'All meals, photos, plates, dishes and your API key are removed from this phone. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: () => void go() },
    ]);
  }

  const capPct = Math.min(100, (usage.usd / Math.max(0.01, settings.monthlyCapUsd)) * 100);

  return (
    <Screen bottom={8}>
      <Header title="Profile & settings" />

      <SectionTitle
        title="Daily targets"
        right={
          <Pressable accessibilityRole="button" onPress={() => router.push('/targets')} hitSlop={8} style={{ minHeight: 32, justifyContent: 'center' }}>
            <T w="bold" size={14} color={C.accent}>
              Edit
            </T>
          </Pressable>
        }
      />
      <Card style={{ paddingVertical: 8 }}>
        <Row label="Calories" value={`${targets.kcal.toLocaleString('en-US')} kcal`} />
        <Row label="Protein" value={`${targets.protein} g`} />
        <Row label="Carbs" value={`${targets.carbs} g`} />
        <Row label="Fat" value={`${targets.fat} g`} />
      </Card>

      <SectionTitle title="Photo analysis" />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T w="semibold" size={15}>
            This month
          </T>
          <T w="heavy" size={15}>
            {usage.calls} photo{usage.calls === 1 ? '' : 's'} · ${usage.usd.toFixed(2)}
          </T>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.ring, overflow: 'hidden' }}>
          <View style={{ width: `${capPct}%`, height: 8, backgroundColor: capPct >= 90 ? C.over : C.accent }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={13} color={C.muted} style={{ flex: 1 }}>
            Monthly cap ${settings.monthlyCapUsd.toFixed(2)}. Past it, photos wait in the queue.
          </T>
          <Stepper value={`$${settings.monthlyCapUsd}`} label="Monthly cap" width={50} onDec={() => setSettings({ monthlyCapUsd: Math.max(1, settings.monthlyCapUsd - 1) })} onInc={() => setSettings({ monthlyCapUsd: Math.min(100, settings.monthlyCapUsd + 1) })} />
        </View>
        <Divider />
        <Chips
          value={settings.aiMode}
          onChange={(aiMode) => setSettings({ aiMode })}
          options={[
            { value: 'chat', label: 'Chat app (free)' },
            { value: 'direct', label: 'My API key' },
            { value: 'proxy', label: 'My server' },
          ]}
        />
        {settings.aiMode === 'chat' ? (
          <View style={{ gap: 10 }}>
            <T size={13} color={C.muted} style={{ lineHeight: 19 }}>
              After each photo, Food Lens copies instructions for you. Send the photo to your chat app, then paste its answer back. It uses the plan you already pay for, so there’s no extra cost. Label reading and plate measuring need an API key; use Barcode or type the size instead.
            </T>
            <Chips
              value={settings.chatApp ?? 'claude'}
              onChange={(chatApp) => setSettings({ chatApp })}
              options={[
                { value: 'claude', label: 'Claude' },
                { value: 'gemini', label: 'Gemini' },
              ]}
            />
          </View>
        ) : settings.aiMode === 'direct' ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <T w="semibold" size={15}>
                  Claude API key
                </T>
                <T size={12} color={hasKey ? C.accent : C.muted}>
                  {hasKey === null ? 'Checking…' : hasKey ? 'Saved on this device' : 'Not set — photos wait in the queue'}
                </T>
              </View>
              {!editingKey ? (
                <Pressable accessibilityRole="button" onPress={() => setEditingKey(true)} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
                  <T w="bold" size={14} color={C.accent}>
                    {hasKey ? 'Replace' : 'Add'}
                  </T>
                </Pressable>
              ) : null}
            </View>
            {editingKey ? (
              <>
                <TextInput value={keyInput} onChangeText={setKeyInput} placeholder="sk-ant-…" placeholderTextColor={C.faint} style={s.input} secureTextEntry autoCapitalize="none" autoCorrect={false} accessibilityLabel="Claude API key" />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="Save key" onPress={saveKey} style={{ flex: 1 }} disabled={!keyInput.trim()} />
                  <Button label="Cancel" kind="ghost" onPress={() => setEditingKey(false)} />
                </View>
                <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
                  Create a key at console.anthropic.com → API keys. It’s kept in the {Platform.OS === 'web' ? 'browser’s storage' : 'phone’s secure keychain'} and only sent to Anthropic.
                </T>
              </>
            ) : hasKey ? (
              <Button label="Remove key" kind="ghost" onPress={removeKey} />
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <T style={s.label}>Server address</T>
            <TextInput value={settings.proxyUrl} onChangeText={(proxyUrl) => setSettings({ proxyUrl: proxyUrl.trim() })} placeholder="https://food-lens.expo.app" placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel="Server address" />
            <T style={s.label}>App token (optional)</T>
            <TextInput value={settings.proxyToken} onChangeText={(proxyToken) => setSettings({ proxyToken: proxyToken.trim() })} placeholder="Matches FOODLENS_APP_TOKEN on the server" placeholderTextColor={C.faint} style={s.input} autoCapitalize="none" autoCorrect={false} secureTextEntry accessibilityLabel="App token" />
            <T size={12} color={C.muted} style={{ lineHeight: 17 }}>
              Your deployed Food Lens server (EAS Hosting) holds the key, so the app never stores it. See the README.
            </T>
          </View>
        )}
      </Card>
      {note ? <Banner tone="info" title={note} /> : null}

      <SectionTitle title="Preferences" />
      <Card style={{ paddingVertical: 4 }}>
        <Toggle label="Meal reminders" hint="8:30, 12:45 and 19:30" value={settings.reminders} onChange={toggleReminders} />
        <Divider />
        <Toggle label="Show local dish names" hint="e.g. ผัดกะเพรา under Pad kra pao" value={settings.showLocalNames} onChange={(v) => setSettings({ showLocalNames: v })} />
        <Divider />
        <Toggle label="Add hidden oil & sugar" hint="From the typical recipe, since photos can’t show them" value={settings.addHiddenExtras} onChange={(v) => setSettings({ addHiddenExtras: v })} />
        <Divider />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <T w="semibold" size={15}>
            Currency
          </T>
          <Chips value={settings.currency} onChange={(currency) => setSettings({ currency })} options={['฿', '$', '¥', '€'].map((c) => ({ value: c, label: c }))} />
        </View>
      </Card>

      <SectionTitle title="My things" />
      <Card style={{ paddingVertical: 4 }}>
        {(
          [
            ['My menu', '/my-menu'],
            ['My plates', '/plates'],
            ['Streak & passport', '/passport'],
          ] as const
        ).map(([label, href], i) => (
          <View key={href}>
            {i ? <Divider /> : null}
            <Pressable accessibilityRole="button" onPress={() => router.push(href)} style={{ minHeight: 48, justifyContent: 'center' }}>
              <T w="semibold" size={15}>
                {label} <T color={C.faint}>›</T>
              </T>
            </Pressable>
          </View>
        ))}
      </Card>

      <Button label="Export my data (CSV)" kind="secondary" onPress={exportCsv} disabled={!meals.length} />
      <Button label="Delete my data" kind="danger" onPress={wipe} />
      <T size={12} color={C.faint} style={{ textAlign: 'center' }}>
        Food Lens keeps everything on this device. Photos are sent to Anthropic only for analysis.
      </T>
    </Screen>
  );
}
