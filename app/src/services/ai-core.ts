/**
 * Claude calls shared by the app (direct mode) and the server route (proxy mode).
 * No React Native imports here, so it runs in both places.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

import {
  LabelSchema,
  MealAnalysisSchema,
  MODEL,
  PlateSchema,
  PRICE,
  SYSTEM_LABEL,
  SYSTEM_MEAL,
  SYSTEM_PLATE,
  type LabelReading,
  type MealAnalysis,
  type PlateReading,
} from './ai-schema';

export type AiTask = 'meal' | 'label' | 'plate';

export interface AiRequest {
  task: AiTask;
  /** Base64 JPEG without the data: prefix. */
  imageBase64: string;
  /** Extra context, e.g. plate size, time of day, user note. */
  hint?: string;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

export type AiResponse =
  | { task: 'meal'; data: MealAnalysis; usage: AiUsage }
  | { task: 'label'; data: LabelReading; usage: AiUsage }
  | { task: 'plate'; data: PlateReading; usage: AiUsage };

export class AiError extends Error {
  constructor(
    message: string,
    /** Retrying later may help (network, rate limit, overload). */
    readonly retryable: boolean,
    readonly kind: 'auth' | 'network' | 'rate' | 'refused' | 'invalid' | 'server' | 'config',
  ) {
    super(message);
  }
}

const TASKS = {
  meal: { schema: MealAnalysisSchema, system: SYSTEM_MEAL, ask: 'Analyse this meal photo.' },
  label: { schema: LabelSchema, system: SYSTEM_LABEL, ask: 'Read this package.' },
  plate: { schema: PlateSchema, system: SYSTEM_PLATE, ask: 'Measure this plate.' },
} as const;

export function usageCost(inputTokens: number, outputTokens: number): number {
  return (inputTokens * PRICE.input + outputTokens * PRICE.output) / 1_000_000;
}

export async function runAi(client: Anthropic, req: AiRequest): Promise<AiResponse> {
  const t = TASKS[req.task];
  if (!t) throw new AiError('Unknown task', false, 'invalid');
  if (!req.imageBase64 || req.imageBase64.length < 100) throw new AiError('Photo is empty', false, 'invalid');

  try {
    const msg = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'medium',
        format: betaZodOutputFormat(t.schema as z.ZodType),
      },
      // The system prompt is stable, so it caches across photos.
      system: [{ type: 'text', text: t.system, cache_control: { type: 'ephemeral' } }],
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: req.imageBase64 } },
            { type: 'text', text: req.hint ? `${t.ask}\n\nContext: ${req.hint}` : t.ask },
          ],
        },
      ],
    });

    if (msg.stop_reason === 'refusal') throw new AiError('Claude could not analyse this photo.', false, 'refused');
    if (msg.stop_reason === 'max_tokens') throw new AiError('The answer was cut off. Try again.', true, 'server');
    const data = msg.parsed_output;
    if (!data) throw new AiError('Could not read the analysis. Try again.', true, 'invalid');

    const u = msg.usage;
    const inputTokens = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) * 0.1;
    const usage: AiUsage = { inputTokens: Math.round(inputTokens), outputTokens: u.output_tokens ?? 0, usd: usageCost(inputTokens, u.output_tokens ?? 0) };
    return { task: req.task, data, usage } as AiResponse;
  } catch (e) {
    throw toAiError(e);
  }
}

export function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    return new AiError('Your Claude API key was rejected. Check it in Settings.', false, 'auth');
  if (e instanceof Anthropic.RateLimitError) return new AiError('Claude is busy right now. Will retry.', true, 'rate');
  if (e instanceof Anthropic.BadRequestError) return new AiError(`Request rejected: ${e.message}`, false, 'invalid');
  if (e instanceof Anthropic.InternalServerError) return new AiError('Claude had a server problem. Will retry.', true, 'server');
  if (e instanceof Anthropic.APIConnectionError) return new AiError('No connection. The photo is saved and will be analysed later.', true, 'network');
  if (e instanceof Anthropic.APIError) return new AiError(`Claude error ${e.status ?? ''}`.trim(), (e.status ?? 500) >= 500, 'server');
  return new AiError(e instanceof Error ? e.message : 'Unknown error', true, 'network');
}
