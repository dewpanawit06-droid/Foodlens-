import type { Draft } from '../domain/types';

/** Retry schedule after a failed analysis: 1 min → 5 min → 30 min → 2 h (then every 2 h). */
export const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000];

export function nextAttemptAt(attempts: number, now: number): string {
  const ms = BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)] ?? BACKOFF_MS[0];
  return new Date(now + ms).toISOString();
}

/** Drafts that should be (re)sent now. Failed-for-good drafts (non-retryable) are left for the user. */
export function dueDrafts(drafts: Draft[], now: number): Draft[] {
  return drafts.filter((d) => {
    if (d.status === 'queued') return !d.nextAttemptAt || Date.parse(d.nextAttemptAt) <= now;
    return false;
  });
}

/** After a failure: retryable → back in the queue with backoff; otherwise failed (kept for the user). */
export function afterFailure(d: Draft, error: string, retryable: boolean, now: number): Draft {
  const attempts = d.attempts + 1;
  if (!retryable) return { ...d, attempts, status: 'failed', error, nextAttemptAt: undefined };
  return { ...d, attempts, status: 'queued', error, nextAttemptAt: nextAttemptAt(attempts, now) };
}

/** On app start, anything stuck mid-analysis (app was killed) goes back in the queue. */
export function recoverStuck(drafts: Draft[]): Draft[] {
  return drafts.map((d) => (d.status === 'analyzing' ? { ...d, status: 'queued', nextAttemptAt: undefined } : d));
}
