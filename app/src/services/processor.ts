import { slotForTime } from '../domain/dates';
import type { Draft } from '../domain/types';
import { useStore } from '../store';
import { newId } from '../utils/id';
import { AiError } from './ai-core';
import { mapMealAnalysis } from './ai-map';
import { askClaude } from './ai';
import { photoBase64 } from './photos';
import { afterFailure, dueDrafts, recoverStuck } from './queue';

let running = false;

function plateHint(d: Draft): string {
  const { plates } = useStore.getState();
  const plate = plates.find((p) => p.id === d.plateId) ?? plates.find((p) => p.isDefault);
  const when = new Date(d.createdAt);
  const parts = [`Photo taken at ${when.getHours()}:${String(when.getMinutes()).padStart(2, '0')} local time (likely ${slotForTime(when)}).`];
  if (plate) parts.push(`Plate/bowl: ${plate.name}, ${plate.shape}, ${plate.diameterCm} cm across${plate.depthCm ? `, ${plate.depthCm} cm deep` : ''}.`);
  if (d.mode === 'buffet') parts.push('This is one plate at an all-you-can-eat buffet.');
  if (!useStore.getState().settings.addHiddenExtras) parts.push('Do not add hidden components.');
  return parts.join(' ');
}

/** Analyse one draft now. Never deletes the photo. */
export async function analyzeDraft(id: string): Promise<void> {
  const st = useStore.getState();
  const d = st.drafts.find((x) => x.id === id);
  if (!d) return;
  st.updateDraft(id, { status: 'analyzing', error: undefined });
  try {
    const imageBase64 = await photoBase64(d.photoUri);
    const res = await askClaude({ task: 'meal', imageBase64, hint: plateHint(d) });
    if (res.task !== 'meal') throw new AiError('Unexpected answer', true, 'invalid');
    const result = mapMealAnalysis(res.data, () => newId('i'));
    const now = useStore.getState();
    if (d.mode === 'buffet' && now.buffet && now.buffet.id === d.buffetId && !now.buffet.finishedAt && !result.notFood) {
      // A buffet plate becomes the next round of the live session.
      now.updateBuffet((b) => ({ ...b, rounds: [...b.rounds, { id: newId('r'), label: result.title, at: d.createdAt, items: result.items, leftover: 0, photoUri: d.photoUri }] }));
      now.removeDraft(id);
      return;
    }
    now.updateDraft(id, { status: 'ready', result, error: undefined, nextAttemptAt: undefined });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError(String(e), true, 'network');
    const cur = useStore.getState().drafts.find((x) => x.id === id);
    if (cur) useStore.getState().updateDraft(id, afterFailure(cur, err.message, err.retryable, Date.now()));
  }
}

/** Work through the queue: every due draft, one at a time. Safe to call often. */
export async function processQueue(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const next = dueDrafts(useStore.getState().drafts, Date.now())[0];
      if (!next) break;
      await analyzeDraft(next.id);
    }
  } finally {
    running = false;
  }
}

export function recoverQueue(): void {
  const st = useStore.getState();
  const fixed = recoverStuck(st.drafts);
  for (const d of fixed) if (d.status !== st.drafts.find((x) => x.id === d.id)?.status) st.updateDraft(d.id, d);
}

/** Put a failed draft back in the queue right away (user tapped Retry). */
export function retryDraft(id: string): void {
  useStore.getState().updateDraft(id, { status: 'queued', nextAttemptAt: undefined, error: undefined });
  void processQueue();
}
