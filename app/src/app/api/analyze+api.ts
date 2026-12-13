/**
 * Server route for public releases: the Claude key stays on the server
 * (EAS Hosting env var ANTHROPIC_API_KEY), and the app sends photos here.
 * Optional FOODLENS_APP_TOKEN: when set, requests must send it as "x-foodlens-token".
 */
import Anthropic from '@anthropic-ai/sdk';

import { runAi, toAiError, type AiRequest } from '../../services/ai-core';

const MAX_BASE64 = 6_000_000; // ~4.5 MB image

export async function POST(request: Request): Promise<Response> {
  const token = process.env.FOODLENS_APP_TOKEN;
  if (token && request.headers.get('x-foodlens-token') !== token) {
    return Response.json({ error: 'Not allowed', retryable: false }, { status: 401 });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'Server has no Claude API key configured', retryable: false }, { status: 500 });
  }
  let body: AiRequest;
  try {
    body = (await request.json()) as AiRequest;
  } catch {
    return Response.json({ error: 'Bad JSON', retryable: false }, { status: 400 });
  }
  if (!['meal', 'label', 'plate'].includes(body?.task) || typeof body.imageBase64 !== 'string' || body.imageBase64.length > MAX_BASE64) {
    return Response.json({ error: 'Bad request', retryable: false }, { status: 400 });
  }
  try {
    const res = await runAi(new Anthropic(), { task: body.task, imageBase64: body.imageBase64, hint: body.hint?.slice(0, 500) });
    return Response.json(res);
  } catch (e) {
    const err = toAiError(e);
    return Response.json({ error: err.message, retryable: err.retryable }, { status: err.kind === 'auth' ? 401 : err.retryable ? 503 : 400 });
  }
}
