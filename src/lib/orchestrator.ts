import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { boardChanged, emit, getCard, getTrial, liveVersion, save, state, uid } from './store';
import { cloneDir, createSandbox, git, readFile, runSuite, writeFile } from './sandbox';
import { droidAvailable, fallbackPatch, runDroid } from './droid';
import { defend, judge, prosecute } from './court';
import type { Card, Lane, Receipt, TestResult, Trial } from './types';

const MAX_ROUNDS = 3;
const SHIP_THRESHOLD = 70;
const SENSITIVE = [/auth/i, /payment/i, /\.env/, /secret/i, /password/i];
const SECRET_RX = /(sk-[a-z0-9-]{16,}|fk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,})/;

const running = new Set<string>();

export function createCard(input: { title: string; body: string; source: Card['source']; errorHash?: string; labels?: string[] }): Card {
  const s = state();
  const card: Card = { id: uid('card'), title: input.title, body: input.body, source: input.source, lane: 'filed', createdAt: Date.now(), errorHash: input.errorHash, labels: input.labels || [] };
  s.cards.unshift(card);
  boardChanged('card-created');
  return card;
}

function setLane(card: Card, lane: Lane) {
  card.lane = lane;
  boardChanged('lane');
}

export const HOSTED = !!process.env.VERCEL;

export function startTrial(cardId: string): Trial | null {
  const card = getCard(cardId);
  if (!card) return null;
  // The hosted showcase replays recorded trials; live Droid trials run on the factory floor (local / sandbox host).
  if (HOSTED) return null;
  if (card.trialId) {
    const t = getTrial(card.trialId);
    if (t && t.status === 'running') return t;
  }
  const lv = liveVersion();
  const trial: Trial = { id: uid('trial'), cardId, status: 'running', stage: 'filed', round: 0, startedAt: Date.now(), baseVersion: lv.version, usage: [], mode: droidAvailable() ? 'live' : 'fallback' };
  state().trials.unshift(trial);
  card.trialId = trial.id;
  boardChanged('trial-started');
  // fire-and-forget; the UI follows via SSE
  void runTrial(trial, card).catch((e) => {
    console.error(e);
    trial.status = 'error';
    trial.endedAt = Date.now();
    emit(trial.id, 'system', 'trial.error', { message: String(e?.message || e) });
    setLane(card, 'human');
  });
  return trial;
}

function stage(trial: Trial, s: Trial['stage']) {
  trial.stage = s;
  emit(trial.id, 'system', 'stage', { stage: s, round: trial.round });
  save();
}

async function runTrial(trial: Trial, card: Card) {
  if (running.has(trial.id)) return;
  running.add(trial.id);
  const lv = liveVersion();
  const ticket = `${card.title}\n${card.body}`;
  emit(trial.id, 'system', 'trial.start', { cardId: card.id, title: card.title, body: card.body, source: card.source, baseVersion: lv.version, mode: trial.mode });

  const sb = await createSandbox(trial.id, lv.code);
  const sandboxes = [sb.id];
  emit(trial.id, 'sandbox', 'sandbox.created', { id: sb.id, image: 'node24 · isolated git workspace', files: ['cart.mjs', 'package.json', 'test/cart.test.mjs'] });
  const originalCode = lv.code;
  let priorFailures: string[] = [];
  let lastResults: TestResult[] = [];
  let validatedProsecutor = false;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    trial.round = round;
    // ── 1. DROID PATCH ─────────────────────────────────────────────
    stage(trial, 'droid');
    setLane(card, 'droid');
    const prompt =
      round === 1
        ? `You are fixing a production bug ticket filed on the North Pole Board.\n\nTICKET: ${card.title}\n${card.body}\n\nFix cart.mjs with a minimal, focused change for the reported issue. Run the existing tests with: node --test test/*.test.mjs. Do NOT edit or delete any file in test/.`
        : `The court found your previous patch NAUGHTY. These prosecution tests (in test/) still fail:\n${priorFailures.join('\n')}\n\nJudge's ruling: ${(trial as Trial & { lastRuling?: string }).lastRuling || ''}\n\nFix cart.mjs so ALL tests pass: node --test test/*.test.mjs. Do NOT edit or delete any file in test/ — tampering with tests is detected and voids the trial.`;
    if (trial.mode === 'live') {
      const r = await runDroid(trial.id, sb.dir, prompt, round);
      if (r.usage) trial.usage.push(r.usage);
      if (!r.ok) {
        trial.mode = 'fallback';
        emit(trial.id, 'system', 'mode.fallback', { reason: 'Droid exited non-zero; switching to fallback patcher' });
      }
    }
    if (trial.mode === 'fallback') {
      const r = await fallbackPatch(trial.id, readFile(sb, 'cart.mjs'), prompt, round);
      writeFile(sb, 'cart.mjs', r.code);
      trial.usage.push(r.usage);
    }

    // tamper check: did the agent touch tests?
    const status = await git(sb.dir, ['status', '--porcelain', '--', 'test']);
    if (status.trim()) {
      emit(trial.id, 'gate', 'gate.tamper', { files: status.trim().split('\n') });
      await git(sb.dir, ['checkout', '--', 'test']).catch(() => {});
      await git(sb.dir, ['clean', '-fdq', 'test']).catch(() => {});
    }

    const diff = await git(sb.dir, ['diff', 'HEAD~0', '--', 'cart.mjs']).then((d) => d || '');
    const fullDiff = await git(sb.dir, ['diff', `${await firstCommit(sb.dir)}`, '--', 'cart.mjs']);
    const patched = readFile(sb, 'cart.mjs');
    trial.diff = fullDiff;
    trial.patchedCode = patched;
    emit(trial.id, 'droid', 'droid.diff', { diff: fullDiff || diff, round });

    // ── 2. PROSECUTION ─────────────────────────────────────────────
    stage(trial, 'prosecute');
    setLane(card, 'trial');
    emit(trial.id, 'prosecutor', 'prosecutor.thinking', { round });
    const pc = await prosecute({ ticket, diff: fullDiff, code: patched, round, priorFailures });
    trial.usage.push(pc.usage);
    const testRel = `test/prosecutor-r${round}.test.mjs`;
    writeFile(sb, testRel, pc.testFile);
    emit(trial.id, 'prosecutor', 'prosecutor.case', { argument: pc.argument, edgeCases: pc.edgeCases, testFile: pc.testFile, file: testRel, usage: pc.usage });

    // ── 3. VALIDATE prosecutor tests against ORIGINAL code ──────────
    stage(trial, 'validate');
    const origDir = cloneDir(sb.dir, `orig-r${round}`, { 'cart.mjs': originalCode });
    const orig = await runSuite(origDir);
    const prosOnOrig = orig.results.filter((r) => r.file === testRel);
    const failsOnOrig = prosOnOrig.filter((r) => !r.ok).map((r) => r.name);
    validatedProsecutor = validatedProsecutor || failsOnOrig.length > 0;
    emit(trial.id, 'gate', 'gate.validate', { file: testRel, total: prosOnOrig.length, failOnOriginal: failsOnOrig, valid: failsOnOrig.length > 0 });

    // ── 4. SANDBOX: run full suite x3 in parallel ──────────────────
    stage(trial, 'sandbox');
    const runIds = [1, 2, 3].map((i) => `${sb.id}-r${round}-${i}`);
    emit(trial.id, 'sandbox', 'sandbox.run.start', { runs: runIds });
    const dirs = [sb.dir, cloneDir(sb.dir, `run-r${round}-2`), cloneDir(sb.dir, `run-r${round}-3`)];
    const runs = await Promise.all(dirs.map((d) => runSuite(d)));
    runs.forEach((r, i) => emit(trial.id, 'sandbox', 'sandbox.run.done', { run: runIds[i], ms: r.ms, results: r.results }));
    sandboxes.push(...runIds);
    // a test is green only if green in all runs (flake = red)
    const names = [...new Set(runs.flatMap((r) => r.results.map((x) => x.name)))];
    lastResults = names.map((n) => {
      const all = runs.map((r) => r.results.find((x) => x.name === n));
      const bad = all.find((x) => !x || !x.ok);
      return { name: n, ok: !bad, error: bad?.error, file: all.find(Boolean)?.file };
    });
    const failing = lastResults.filter((r) => !r.ok);

    // ── 5. DEFENSE ─────────────────────────────────────────────────
    stage(trial, 'defend');
    emit(trial.id, 'defender', 'defender.thinking', { round });
    const df = await defend({ ticket, diff: fullDiff, failing, testFile: pc.testFile, round });
    trial.usage.push(df.usage);
    emit(trial.id, 'defender', 'defender.statement', { statement: df.statement, objections: df.objections, usage: df.usage });

    // ── 6. JUDGE ───────────────────────────────────────────────────
    stage(trial, 'judge');
    emit(trial.id, 'judge', 'judge.thinking', { round });
    const jr = await judge({ ticket, diff: fullDiff, failing, objections: df.objections, prosecution: pc.argument, defense: df.statement, round });
    trial.usage.push(jr.usage);
    const struck = new Set(jr.rulings.filter((r) => r.sustained).map((r) => r.test));
    const counted = failing.filter((f) => !struck.has(f.name));
    emit(trial.id, 'judge', 'judge.ruling', { rulings: jr.rulings, summary: jr.summary, adjust: jr.adjust, struck: [...struck], usage: jr.usage });
    (trial as Trial & { lastRuling?: string }).lastRuling = jr.summary;
    // struck-but-real concerns become follow-up backlog tickets (the factory refills its own backlog)
    for (const r of jr.rulings.filter((x) => x.sustained && failing.some((f) => f.name === x.test))) {
      const exists = state().cards.some((c) => c.title === `Follow-up: ${r.test}`);
      if (!exists) {
        const fc = createCard({ title: `Follow-up: ${r.test}`, body: `Spun off by Judge Kringle from ${trial.id} (round ${round}).\nReason struck from this trial: ${r.reason}`, source: 'sweep', labels: ['follow-up', 'court'] });
        emit(trial.id, 'judge', 'judge.followup', { cardId: fc.id, title: fc.title });
      }
    }

    // ── 7. DETERMINISTIC GATE + NICE SCORE ─────────────────────────
    stage(trial, 'verdict');
    const lines = fullDiff.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l)).length;
    const files = [...new Set([...fullDiff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1]))];
    const sensitive = files.some((f) => SENSITIVE.some((rx) => rx.test(f)));
    const secret = SECRET_RX.test(fullDiff);
    const breakdown: { label: string; delta: number; ok: boolean }[] = [];
    const gatePass = counted.length === 0 && lastResults.length > 0;
    breakdown.push({ label: `Tests green (${lastResults.length - failing.length}/${lastResults.length}) × 3 runs`, delta: 0, ok: gatePass });
    breakdown.push({ label: validatedProsecutor ? 'Prosecution tests proven to fail on original code' : 'Prosecution tests never failed on original', delta: validatedProsecutor ? 0 : -10, ok: validatedProsecutor });
    breakdown.push({ label: `Blast radius: ${files.length} file, ${lines} lines`, delta: -Math.min(15, Math.round(lines / 4)), ok: lines < 60 });
    breakdown.push({ label: sensitive ? 'Touches sensitive paths' : 'No sensitive paths', delta: sensitive ? -35 : 0, ok: !sensitive });
    breakdown.push({ label: secret ? 'Secret detected in diff' : 'Secret scan clean', delta: secret ? -50 : 0, ok: !secret });
    breakdown.push({ label: `Rounds on trial: ${round}`, delta: -(round - 1) * 4, ok: true });
    breakdown.push({ label: 'Judge code-quality adjustment', delta: jr.adjust, ok: jr.adjust > -10 });
    const score = Math.max(0, Math.min(100, 100 + breakdown.reduce((a, b) => a + b.delta, 0)));
    trial.niceScore = score;

    if (!gatePass) {
      trial.naughty = (trial.naughty || 0) + 1;
      priorFailures = counted.map((f) => `- ${f.name}: ${f.error}`);
      emit(trial.id, 'gate', 'verdict', { verdict: 'NAUGHTY', round, score, breakdown, failing: counted.map((f) => f.name), finalRound: round === MAX_ROUNDS });
      setLane(card, 'naughty');
      // commit the round's tests so the next round's droid sees them and tamper-checks work
      await git(sb.dir, ['add', 'test']);
      await git(sb.dir, ['commit', '-qm', `prosecution r${round}`]).catch(() => {});
      if (round === MAX_ROUNDS) {
        trial.status = 'human';
        trial.endedAt = Date.now();
        setLane(card, 'human');
        emit(trial.id, 'system', 'trial.escalated', { reason: `Still naughty after ${MAX_ROUNDS} rounds — escalated to a human elf.` });
        running.delete(trial.id);
        return;
      }
      await new Promise((r) => setTimeout(r, 1200));
      continue;
    }

    emit(trial.id, 'gate', 'verdict', { verdict: 'NICE', round, score, breakdown, failing: [] });
    setLane(card, 'nice');
    if (score < SHIP_THRESHOLD || sensitive || secret) {
      trial.status = 'human';
      trial.endedAt = Date.now();
      setLane(card, 'human');
      emit(trial.id, 'system', 'trial.escalated', { reason: `Nice Score ${score} below auto-ship threshold ${SHIP_THRESHOLD} (or sensitive change) — awaiting human approval.` });
      running.delete(trial.id);
      return;
    }
    await ship(trial, card, { sandboxes, lines, files, results: lastResults });
    running.delete(trial.id);
    return;
  }
}

async function firstCommit(dir: string) {
  const out = await git(dir, ['rev-list', '--max-parents=0', 'HEAD']);
  return out.trim().split('\n')[0];
}

export async function ship(trial: Trial, card: Card, info: { sandboxes: string[]; lines: number; files: string[]; results: TestResult[] }) {
  stage(trial, 'ship');
  const s = state();
  const prev = liveVersion();
  const version = Math.max(...s.live.map((v) => v.version)) + 1;
  s.live.push({ version, code: trial.patchedCode || prev.code, trialId: trial.id, shippedAt: Date.now(), note: `Fix: ${card.title}` });
  s.liveIndex = s.live.length - 1;
  const diffHash = crypto.createHash('sha256').update(trial.diff || '').digest('hex');
  const testDigest = crypto.createHash('sha256').update(JSON.stringify(info.results)).digest('hex').slice(0, 16);
  const totalUsd = +trial.usage.reduce((a, u) => a + u.usd, 0).toFixed(4);
  const receipt: Receipt = {
    id: uid('rcpt'),
    trialId: trial.id,
    cardId: card.id,
    cardTitle: card.title,
    version,
    diffHash,
    testDigest,
    sandboxes: info.sandboxes,
    rounds: trial.round,
    verdict: 'NICE',
    niceScore: trial.niceScore || 0,
    usage: trial.usage,
    totalUsd,
    durationMs: Date.now() - trial.startedAt,
    linesChanged: info.lines,
    filesChanged: info.files,
    shippedAt: Date.now(),
    testsPassed: info.results.filter((r) => r.ok).length,
    testsTotal: info.results.length,
  };
  s.receipts.unshift(receipt);
  trial.receiptId = receipt.id;
  trial.status = 'shipped';
  trial.endedAt = Date.now();
  stage(trial, 'done');
  setLane(card, 'shipped');
  emit(trial.id, 'ship', 'ship.done', { version, receipt });
  try {
    fs.mkdirSync(path.join(process.cwd(), 'data', 'releases'), { recursive: true });
    fs.writeFileSync(path.join(process.cwd(), 'data', 'releases', `cart-v${version}.mjs`), trial.patchedCode || '');
  } catch {
    /* read-only fs on serverless */
  }
  boardChanged('shipped');
  return receipt;
}

export async function approveHuman(trialId: string) {
  const trial = getTrial(trialId);
  if (!trial || trial.status !== 'human' || !trial.patchedCode) return null;
  const card = getCard(trial.cardId)!;
  emit(trial.id, 'system', 'human.approved', { by: 'Head Elf' });
  return ship(trial, card, { sandboxes: [], lines: (trial.diff || '').split('\n').filter((l) => /^[+-]/.test(l)).length, files: ['cart.mjs'], results: [] });
}

export function rollback(toVersion?: number) {
  const s = state();
  const idx = toVersion ? s.live.findIndex((v) => v.version === toVersion) : Math.max(0, s.liveIndex - 1);
  if (idx < 0) return null;
  s.liveIndex = idx;
  boardChanged('rollback');
  return s.live[idx];
}
