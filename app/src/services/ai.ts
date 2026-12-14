import Anthropic from '@anthropic-ai/sdk';

import { monthUsage, useStore } from '../store';
import { AiError, runAi, type AiRequest, type AiResponse } from './ai-core';
import { getApiKey } from './secrets';

/**
 * Send a photo task to Claude.
 * - direct: the app calls the Claude API with the key saved on this phone (personal use).
 * - proxy:  the app calls your own server route (/api/analyze), which holds the key (for a public release).
 */
export async function askClaude(req: AiRequest): Promise<AiResponse> {
  const { settings, usage, addUsage } = useStore.getState();
  if (monthUsage(usage).usd >= settings.monthlyCapUsd) {
    throw new AiError(`This month's photo budget ($${settings.monthlyCapUsd.toFixed(2)}) is used up. Raise it in Settings.`, false, 'config');
  }

  if (settings.aiMode === 'chat') {
    throw new AiError(
      req.task === 'meal'
        ? 'Open the photo and use “Analyse in your chat app”.'
        : 'Reading labels and measuring plates need an API key (Settings). Use Barcode, or type the plate size instead.',
      false,
      'config',
    );
  }

  let res: AiResponse;
  if (settings.aiMode === 'proxy') {
    if (!settings.proxyUrl) throw new AiError('Add your server address in Settings.', false, 'config');
    res = await viaProxy(settings.proxyUrl, settings.proxyToken, req);
  } else {
    const apiKey = await getApiKey();
    if (!apiKey) throw new AiError('Add your Claude API key in Settings to analyse photos.', false, 'config');
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 });
    res = await runAi(client, req);
  }
  addUsage(res.usage.inputTokens, res.usage.outputTokens, res.usage.usd);
  return res;
}

async function viaProxy(url: string, token: string, req: AiRequest): Promise<AiResponse> {
  let r: Response;
  try {
    r = await fetch(url.replace(/\/$/, '') + '/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'x-foodlens-token': token } : {}) },
      body: JSON.stringify(req),
    });
  } catch {
    throw new AiError('No connection. The photo is saved and will be analysed later.', true, 'network');
  }
  const body = (await r.json().catch(() => null)) as (AiResponse & { error?: string; retryable?: boolean }) | null;
  if (!r.ok || !body || body.error) {
    throw new AiError(body?.error ?? `Server error ${r.status}`, body?.retryable ?? r.status >= 500, r.status === 401 ? 'auth' : 'server');
  }
  return body;
}
