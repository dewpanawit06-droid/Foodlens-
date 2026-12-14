import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Banner, Button, Card, Divider, Header, Screen, T } from '@/components/ui';
import { itemsMacros } from '@/domain/nutrition';
import { mapMealAnalysis } from '@/services/ai-map';
import type { MealAnalysis } from '@/services/ai-schema';
import { buildChatPrompt, CHAT_APP_NAME, ChatAnswerError, parseChatAnswer, type ChatApp } from '@/services/chat-mode';
import { applyMealAnalysis, plateHint } from '@/services/processor';
import { useStore } from '@/store';
import { C, F } from '@/theme';

function StepMark({ n, done }: { n: number; done: boolean }) {
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: done ? C.accent : '#94A3B8', alignItems: 'center', justifyContent: 'center' }}>
      <T w="heavy" size={13} color={C.white}>
        {done ? '✓' : n}
      </T>
    </View>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.accentSoftLine, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <T w="heavy" size={13} color={C.accent}>
        {label}
      </T>
    </Pressable>
  );
}

export default function AskInChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useStore((s) => s.drafts.find((d) => d.id === id));
  const app = useStore((s) => s.settings.chatApp ?? 'claude');
  const setSettings = useStore((s) => s.setSettings);
  const [sent, setSent] = useState(false);
  const [answer, setAnswer] = useState('');
  const [parsed, setParsed] = useState<MealAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = CHAT_APP_NAME[app];
  // The instructions we put on the clipboard: never mistake them for the answer.
  const prompt = useRef('');
  const done = useRef(false);

  // Coming back from the chat app with the answer copied: read it without a Paste tap
  // (Android; iOS would ask permission every time, so it keeps the Paste button).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active' || done.current) return;
      void Clipboard.getStringAsync().then((text) => {
        if (!text.trim() || text === prompt.current) return;
        const a = tryParse(text);
        if (a) {
          setAnswer(text);
          setParsed(a);
          setError(null);
          if (a.isFood) finish(a);
        }
      });
    });
    return () => sub.remove();
    // finish/tryParse only read the store and router; one listener for the screen's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!draft) {
    return (
      <Screen>
        <Header title="Analyse in your chat app" />
        <Banner title="This photo was already logged or discarded." />
        <Button label="Back to today" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  function tryParse(text: string): MealAnalysis | null {
    try {
      return parseChatAnswer(text);
    } catch {
      return null;
    }
  }

  /** One tap: instructions go on the clipboard, the photo goes to the share sheet. */
  async function send() {
    if (!draft) return;
    setError(null);
    prompt.current = buildChatPrompt(plateHint(draft));
    await Clipboard.setStringAsync(prompt.current);
    await share();
  }

  async function share() {
    if (!draft) return;
    if (Platform.OS === 'web') {
      // Phone browsers can open the system share sheet with the photo; desktops download it.
      try {
        const blob = await (await fetch(draft.photoUri)).blob();
        const file = new File([blob], 'meal.jpg', { type: blob.type || 'image/jpeg' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] });
          setSent(true);
          return;
        }
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
      }
      const a = document.createElement('a');
      a.href = draft.photoUri;
      a.download = 'meal.jpg';
      a.click();
      setSent(true);
      return;
    }
    if (!(await Sharing.isAvailableAsync())) return setError('Sharing isn’t available on this device. Attach the photo from your gallery instead.');
    await Sharing.shareAsync(draft.photoUri, { mimeType: 'image/jpeg', dialogTitle: `Send to ${name}`, UTI: 'public.jpeg' });
    setSent(true);
  }

  function read(text: string) {
    setAnswer(text);
    setError(null);
    setParsed(null);
    if (!text.trim()) return;
    try {
      setParsed(parseChatAnswer(text));
    } catch (e) {
      setError(e instanceof ChatAnswerError ? e.message : 'Could not read that answer.');
    }
  }

  async function paste() {
    read(await Clipboard.getStringAsync());
  }

  function finish(a: MealAnalysis) {
    if (!draft || done.current) return;
    done.current = true;
    const buffet = draft.mode === 'buffet';
    applyMealAnalysis(draft.id, a);
    if (buffet) router.dismissTo('/buffet');
    else router.replace({ pathname: '/review/[id]', params: { id: draft.id } });
  }

  function review() {
    if (parsed) finish(parsed);
  }

  const preview = parsed ? mapMealAnalysis(parsed, () => 'x') : null;
  const kcal = preview ? Math.round(itemsMacros(preview.items).kcal) : 0;

  return (
    <Screen bottom={8}>
      <Header title="Analyse in your chat app" subtitle={`Free with your ${name} plan`} />

      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10 }}>
        <Image source={{ uri: draft.photoUri }} style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: C.line }} contentFit="cover" accessibilityLabel="Your meal photo" />
        <View style={{ flex: 1, gap: 6 }}>
          <T w="bold" size={13} color={C.muted}>
            Which app do you use?
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup">
            {(['claude', 'gemini'] as ChatApp[]).map((a) => {
              const on = a === app;
              return (
                <Pressable key={a} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setSettings({ chatApp: a })} style={{ flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accent : C.white, alignItems: 'center', justifyContent: 'center' }}>
                  <T w="bold" size={13} color={on ? C.white : C.ink}>
                    {CHAT_APP_NAME[a]}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <StepMark n={1} done={sent} />
          <View style={{ flex: 1 }}>
            <T w="heavy" size={15}>
              Send the photo to {name}
            </T>
            <T size={12} color={C.muted}>
              {`Instructions are copied too. In ${name}: paste, then send`}
            </T>
          </View>
          <SmallButton label={sent ? 'Again' : 'Send'} onPress={() => void send()} />
        </View>
        <Divider />
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <StepMark n={2} done={!!parsed} />
          <View style={{ flex: 1, gap: 8 }}>
            <T w="heavy" size={15}>
              Copy the answer, come back
            </T>
            {Platform.OS === 'android' ? (
              <T size={12} color={C.muted}>
                Food Lens picks it up by itself
              </T>
            ) : null}
            <TextInput
              value={answer}
              onChangeText={read}
              multiline
              placeholder={`The answer from ${name} appears here.`}
              placeholderTextColor={C.faint}
              accessibilityLabel={`Answer from ${name}`}
              style={{ height: 84, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: '#F8FAF9', padding: 10, fontSize: 11, lineHeight: 15, color: C.muted, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), textAlignVertical: 'top' }}
            />
            <Button label="Paste answer" kind="secondary" onPress={() => void paste()} style={{ minHeight: 44 }} />
          </View>
        </View>
      </Card>

      {error ? <Banner tone="danger" title={error} /> : null}
      {preview ? (
        <View accessibilityRole="summary" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.accentSoft, borderWidth: 1, borderColor: C.accentSoftLine, borderRadius: 16, padding: 12, paddingHorizontal: 14 }}>
          <Icon name="check" size={20} color={C.accent} />
          <T w="bold" size={14} color={C.accentDark} style={{ flex: 1 }}>
            {preview.notFood ? 'That doesn’t look like food' : `${preview.title} · ${preview.items.length} item${preview.items.length === 1 ? '' : 's'} · ${kcal.toLocaleString('en-US')} kcal`}
          </T>
        </View>
      ) : null}

      <Button label={draft.mode === 'buffet' ? 'Add this round' : 'Review meal'} onPress={review} disabled={!parsed} />
      <T size={12} color={C.muted} style={{ textAlign: 'center', lineHeight: 17, fontFamily: F.regular }}>
        No API key needed. Want it automatic? Add a key in Settings any time.
      </T>
    </Screen>
  );
}
