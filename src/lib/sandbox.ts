import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { TOYSHOP_DIR } from './store';
import type { TestResult } from './types';

const pexec = promisify(execFile);
const GIT_ENV = { GIT_AUTHOR_NAME: 'North Pole Elf', GIT_AUTHOR_EMAIL: 'elf@northpole.dev', GIT_COMMITTER_NAME: 'North Pole Elf', GIT_COMMITTER_EMAIL: 'elf@northpole.dev' };

export interface Sandbox {
  id: string;
  dir: string;
}

/**
 * Isolated per-trial workspace. Interface mirrors @vercel/sandbox (create / writeFiles / runCommand)
 * so it can be swapped for a Vercel Sandbox microVM; locally it is a throwaway git repo in $TMPDIR.
 */
export async function createSandbox(trialId: string, liveCode: string): Promise<Sandbox> {
  const id = `sbx_${trialId.split('_')[1]}`;
  const dir = path.join(os.tmpdir(), 'naughty-or-ship', trialId);
  fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'cart.mjs'), liveCode);
  fs.copyFileSync(path.join(TOYSHOP_DIR, 'package.json'), path.join(dir, 'package.json'));
  for (const f of fs.readdirSync(path.join(TOYSHOP_DIR, 'test'))) {
    fs.copyFileSync(path.join(TOYSHOP_DIR, 'test', f), path.join(dir, 'test', f));
  }
  await git(dir, ['init', '-q']);
  await git(dir, ['add', '-A']);
  await git(dir, ['commit', '-qm', 'live version']);
  return { id, dir };
}

export async function git(dir: string, args: string[]) {
  const { stdout } = await pexec('git', args, { cwd: dir, env: { ...process.env, ...GIT_ENV }, maxBuffer: 10 * 1024 * 1024 });
  return stdout;
}

export function writeFile(sb: Sandbox, rel: string, content: string) {
  const p = path.join(sb.dir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}
export function readFile(sb: Sandbox, rel: string) {
  return fs.readFileSync(path.join(sb.dir, rel), 'utf8');
}

/** Parse node:test TAP output into per-test results. */
export function parseTap(out: string, file?: string): TestResult[] {
  const res: TestResult[] = [];
  const lines = out.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^(not ok|ok) \d+ - (.+?)(\s+#.*)?$/.exec(lines[i]);
    if (!m) continue;
    const ok = m[1] === 'ok';
    let error: string | undefined;
    if (!ok) {
      const block: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 40); j++) {
        if (/^(not ok|ok) \d+/.test(lines[j])) break;
        block.push(lines[j]);
      }
      const b = block.join('\n');
      const em = /error: \|?-?\s*\n?\s*['"]?(.+?)['"]?\n/.exec(b) || /error: '(.+)'/.exec(b);
      const exp = /expected: (.+)/.exec(b);
      const act = /actual: (.+)/.exec(b);
      error = (em?.[1] || 'failed').trim();
      if (exp && act) error = `${error} (expected ${exp[1].trim()}, got ${act[1].trim()})`;
    }
    res.push({ name: m[2].trim(), ok, error, file });
  }
  return res;
}

/** Run one test file in a sandbox dir with a hard timeout. */
export function runTestFile(dir: string, rel: string, timeoutMs = 20000): Promise<{ results: TestResult[]; raw: string; ms: number }> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=5000', rel], { cwd: dir, env: { PATH: process.env.PATH, NODE_ENV: 'test' } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('close', () => {
      clearTimeout(timer);
      let results = parseTap(out, rel);
      if (results.length === 0) results = [{ name: `${path.basename(rel)} (load)`, ok: false, error: (out.match(/(\w*Error[^\n]*)/)?.[1] || 'test file failed to load').slice(0, 200), file: rel }];
      resolve({ results, raw: out, ms: Date.now() - t0 });
    });
  });
}

/** Run every test file in a dir (separately so one broken file can't hide others). */
export async function runSuite(dir: string): Promise<{ results: TestResult[]; ms: number }> {
  const files = fs.readdirSync(path.join(dir, 'test')).filter((f) => f.endsWith('.test.mjs'));
  const t0 = Date.now();
  const all = await Promise.all(files.map((f) => runTestFile(dir, `test/${f}`)));
  return { results: all.flatMap((a) => a.results), ms: Date.now() - t0 };
}

/** Clone a sandbox dir to a sibling (used for parallel reruns + running tests against original code). */
export function cloneDir(src: string, suffix: string, overrides: Record<string, string> = {}) {
  const dst = `${src}-${suffix}`;
  fs.mkdirSync(path.join(dst, 'test'), { recursive: true });
  for (const f of ['cart.mjs', 'package.json']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  for (const f of fs.readdirSync(path.join(src, 'test'))) fs.copyFileSync(path.join(src, 'test', f), path.join(dst, 'test', f));
  for (const [rel, content] of Object.entries(overrides)) fs.writeFileSync(path.join(dst, rel), content);
  return dst;
}
