import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { Usage } from './types';

let client: Anthropic | null = null;
function c() {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: 'https://api.anthropic.com' });
  return client;
}

// $/1M tokens (input, output) — display estimates
const PRICE: Record<string, [number, number]> = {
  'claude-haiku-5-5': [1, 5],
  'claude-sonnet-5-5': [3, 15],
  'claude-opus-5-5': [5, 25],
};

export function llmAvailable() {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function claude(opts: { role: string; model: string; system: string; prompt: string; maxTokens?: number }): Promise<{ text: string; usage: Usage }> {
  const res = await c().messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 2000,
    system: opts.system,
    messages: [{ role: 'user', content: opts.prompt }],
  });
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  const [pi, po] = PRICE[opts.model] || [3, 15];
  const input = res.usage.input_tokens;
  const output = res.usage.output_tokens;
  return { text, usage: { role: opts.role, model: opts.model, input, output, usd: +((input * pi + output * po) / 1e6).toFixed(4) } };
}

export function extractJson<T>(text: string): T | null {
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const cand = fence ? fence[1] : text;
  const start = cand.indexOf('{');
  const end = cand.lastIndexOf('}');
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(cand.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
