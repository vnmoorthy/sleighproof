import 'server-only';
import { spawn, execFileSync } from 'node:child_process';
import { emit } from './store';
import { claude, extractJson } from './llm';
import type { Usage } from './types';

let cached: { ok: boolean; at: number } | null = null;
export function droidAvailable(): boolean {
  if (cached && Date.now() - cached.at < 60_000) return cached.ok;
  let ok = false;
  try {
    execFileSync('droid', ['--version'], { stdio: 'pipe', timeout: 5000 });
    ok = !!process.env.FACTORY_API_KEY;
  } catch {
    ok = false;
  }
  cached = { ok, at: Date.now() };
  return ok;
}

function summarizeTool(name: string, params: unknown): string {
  try {
    const p = params as Record<string, unknown>;
    if (typeof p?.script === 'string') {
      const s = p.script as string;
      const calls = [...s.matchAll(/tools\.(\w+)\(\{\s*(?:file_path|path|command|pattern)\s*:\s*['"`]([^'"`]+)/g)].map((m) => `${m[1]}(${m[2].split('/').slice(-2).join('/')})`);
      if (calls.length) return calls.slice(0, 4).join(' · ');
      return s.replace(/\s+/g, ' ').slice(0, 140);
    }
    const fp = (p?.file_path || p?.path || p?.command || p?.pattern) as string | undefined;
    if (fp) return `${name}(${String(fp).split('/').slice(-2).join('/')})`;
    return JSON.stringify(p).slice(0, 140);
  } catch {
    return name;
  }
}

/** Run a real Factory Droid headless (droid exec, stream-json) inside the sandbox dir. */
export function runDroid(trialId: string, dir: string, prompt: string, round: number): Promise<{ ok: boolean; text: string; usage?: Usage; ms: number }> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    emit(trialId, 'droid', 'droid.start', { round, cmd: `droid exec --auto medium -o stream-json --cwd ${dir.split('/').slice(-1)[0]}`, prompt });
    const child = spawn('droid', ['exec', '--auto', 'medium', '-o', 'stream-json', '--cwd', dir, prompt], {
      cwd: dir,
      env: { ...process.env, FACTORY_DROID_AUTO_UPDATE_ENABLED: '0' },
    });
    let buf = '';
    let finalText = '';
    let usage: Usage | undefined;
    let model = 'droid';
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          const e = JSON.parse(line);
          if (e.type === 'system') {
            model = e.model || model;
            emit(trialId, 'droid', 'droid.init', { model, session: e.session_id, tools: (e.tools || []).length });
          } else if (e.type === 'tool_call') {
            emit(trialId, 'droid', 'droid.tool', { tool: e.toolName, summary: summarizeTool(e.toolName, e.parameters) });
          } else if (e.type === 'tool_result') {
            const v = typeof e.value === 'string' ? e.value : JSON.stringify(e.value);
            emit(trialId, 'droid', 'droid.result', { error: !!e.isError, preview: (v || '').slice(0, 220) });
          } else if (e.type === 'message' && e.role === 'assistant') {
            emit(trialId, 'droid', 'droid.say', { text: e.text });
          } else if (e.type === 'completion') {
            finalText = e.finalText || '';
            const u = e.usage || {};
            usage = { role: `Droid r${round}`, model, input: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), output: u.output_tokens || 0, usd: 0, credits: u.factory_credits };
            // rough $ estimate for display (Factory credits are the real meter)
            usage.usd = +(((u.input_tokens || 0) * 5 + (u.cache_creation_input_tokens || 0) * 6.25 + (u.cache_read_input_tokens || 0) * 0.5 + (u.output_tokens || 0) * 25) / 1e6).toFixed(4);
          }
        } catch {
          /* non-JSON line */
        }
      }
    });
    let err = '';
    child.stderr.on('data', (d) => (err += d.toString()));
    const timer = setTimeout(() => child.kill('SIGKILL'), 240_000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const ms = Date.now() - t0;
      const ok = code === 0;
      emit(trialId, 'droid', 'droid.done', { ok, ms, text: finalText, usage, error: ok ? undefined : err.slice(-400) });
      resolve({ ok, text: finalText, usage, ms });
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ ok: false, text: String(e), ms: Date.now() - t0 });
    });
  });
}

/** Fallback patcher when the Droid CLI / key is unavailable: Claude rewrites cart.mjs. Clearly labelled in the UI. */
export async function fallbackPatch(trialId: string, code: string, prompt: string, round: number): Promise<{ code: string; usage: Usage; ms: number }> {
  const t0 = Date.now();
  emit(trialId, 'droid', 'droid.start', { round, cmd: 'fallback patcher (Claude) — Factory Droid unavailable', prompt, fallback: true });
  const r = await claude({
    role: `Patcher r${round}`,
    model: 'claude-sonnet-5-5',
    system: 'You are a senior engineer. Return ONLY JSON: {"code": "<full new contents of cart.mjs>", "summary": "<one sentence>"}',
    prompt: `${prompt}\n\nCurrent cart.mjs:\n\`\`\`js\n${code}\n\`\`\``,
    maxTokens: 4000,
  });
  const j = extractJson<{ code: string; summary: string }>(r.text);
  emit(trialId, 'droid', 'droid.say', { text: j?.summary || 'Patched cart.mjs' });
  emit(trialId, 'droid', 'droid.done', { ok: !!j?.code, ms: Date.now() - t0, usage: r.usage });
  return { code: j?.code || code, usage: r.usage, ms: Date.now() - t0 };
}
