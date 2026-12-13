'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Nav from './Nav';
import ReceiptView from './ReceiptView';
import { post, useTrialEvents } from './hooks';
import type { Receipt, TestResult, TrialEvent } from '@/lib/types';

const STATIONS = [
  { id: 'filed', label: 'Filed', icon: '📬' },
  { id: 'droid', label: 'Droid', icon: '🤖' },
  { id: 'prosecute', label: 'Prosecute', icon: '🗡️' },
  { id: 'validate', label: 'Validate', icon: '🔬' },
  { id: 'sandbox', label: 'Sandbox ×3', icon: '📦' },
  { id: 'defend', label: 'Defend', icon: '🛡️' },
  { id: 'judge', label: 'Judge', icon: '👨‍⚖️' },
  { id: 'verdict', label: 'Verdict', icon: '⚖️' },
  { id: 'ship', label: 'Ship', icon: '🛷' },
];

function last<T = Record<string, unknown>>(evs: TrialEvent[], type: string, round?: number): (T & { _ev: TrialEvent }) | null {
  for (let i = evs.length - 1; i >= 0; i--) if (evs[i].type === type && (round == null || (evs[i].data.round ?? round) === round)) return { ...(evs[i].data as T), _ev: evs[i] };
  return null;
}

function Typewriter({ text, speed = 12 }: { text: string; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); const t = setInterval(() => setN((x) => { if (x >= text.length) { clearInterval(t); return x; } return x + 2; }), speed); return () => clearInterval(t); }, [text, speed]);
  return <span className={n < text.length ? 'caret' : ''}>{text.slice(0, n)}</span>;
}

export default function Court({ id, startReplay }: { id: string; startReplay: boolean }) {
  const [replayKey, setReplayKey] = useState(startReplay ? 1 : 0);
  const { events, replaying } = useTrialEvents(id, replayKey);
  const [stamp, setStamp] = useState<{ verdict: string; seq: number } | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const mounted = useRef(Date.now());
  const termRef = useRef<HTMLDivElement>(null);

  const start = last<{ title: string; body: string; source: string; baseVersion: number; mode: string }>(events, 'trial.start');
  const stageEv = last<{ stage: string; round: number }>(events, 'stage');
  const round = stageEv?.round || 1;
  const stageId = stageEv?.stage || 'filed';
  const stageIdx = STATIONS.findIndex((s) => s.id === (stageId === 'done' ? 'ship' : stageId));
  const droidInit = last<{ model: string }>(events, 'droid.init');
  const diff = last<{ diff: string }>(events, 'droid.diff');
  const roundStart = last(events, 'droid.start')?._ev.seq ?? -1;
  const cur = <T,>(x: (T & { _ev: TrialEvent }) | null) => (x && x._ev.seq > roundStart ? x : null);
  const pros = cur(last<{ argument: string; testFile: string; edgeCases: string[]; file: string }>(events, 'prosecutor.case'));
  const valid = cur(last<{ valid: boolean; failOnOriginal: string[]; total: number }>(events, 'gate.validate'));
  const defense = cur(last<{ statement: string; objections: { test: string; reason: string }[] }>(events, 'defender.statement'));
  const ruling = cur(last<{ summary: string; rulings: { test: string; sustained: boolean; reason: string }[]; struck: string[] }>(events, 'judge.ruling'));
  const verdicts = events.filter((e) => e.type === 'verdict');
  const verdict = verdicts.length ? (verdicts[verdicts.length - 1].data as { verdict: string; score: number; round: number; breakdown: { label: string; delta: number; ok: boolean }[]; failing: string[] }) : null;
  const shipped = last<{ receipt: Receipt; version: number }>(events, 'ship.done');
  const escalated = last<{ reason: string }>(events, 'trial.escalated');
  const tamper = last<{ files: string[] }>(events, 'gate.tamper');
  const errored = last<{ message: string }>(events, 'trial.error');
  const thinking = (who: string) => {
    const t = last(events, `${who}.thinking`);
    const done = last(events, who === 'prosecutor' ? 'prosecutor.case' : who === 'defender' ? 'defender.statement' : 'judge.ruling');
    return !!t && (!done || done._ev.seq < t._ev.seq);
  };

  // latest sandbox round runs
  const runStart = last<{ runs: string[] }>(events, 'sandbox.run.start');
  const runs = runStart ? events.filter((e) => e.type === 'sandbox.run.done' && e.seq > runStart._ev.seq).map((e) => e.data as { run: string; ms: number; results: TestResult[] }) : [];
  const testNames = [...new Set(runs.flatMap((r) => r.results.map((x) => x.name)))];

  const droidLines = events.filter((e) => e.actor === 'droid' && ['droid.start', 'droid.init', 'droid.tool', 'droid.result', 'droid.say', 'droid.done'].includes(e.type));

  useEffect(() => { termRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' }); }, [droidLines.length]);
  useEffect(() => {
    const v = verdicts[verdicts.length - 1];
    if (!v) return;
    if (replaying || v.ts > mounted.current - 1500) {
      setStamp({ verdict: v.data.verdict as string, seq: v.seq });
      const t = setTimeout(() => setStamp(null), 2600);
      return () => clearTimeout(t);
    }
  }, [verdicts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shipped && (replaying || shipped._ev.ts > mounted.current - 1500)) { const t = setTimeout(() => setShowReceipt(true), 2400); return () => clearTimeout(t); } }, [!!shipped]); // eslint-disable-line react-hooks/exhaustive-deps

  const elapsed = events.length ? Math.round((events[events.length - 1].ts - events[0].ts) / 1000) : 0;
  const totalCost = useMemo(() => events.reduce((a, e) => a + (Number((e.data.usage as { usd?: number } | undefined)?.usd) || 0), 0), [events]);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-5">
        {/* header */}
        <div className="mb-4 flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-[0.25em] text-gold/80">The People of the North Pole v. Droid Patch · {id}</p>
            <h1 className="font-display mt-1 line-clamp-2 text-2xl font-bold md:text-3xl">{start?.title || 'Loading trial…'}</h1>
            <p className="mt-1 text-xs text-frost/60">
              {start?.source === 'elf' ? '🧝 Filed by Elf on the Shelf from production' : '✍️ Filed by a human'} · base v{start?.baseVersion} · Round {round} · {elapsed}s · ${totalCost.toFixed(3)} court costs
              {start?.mode === 'fallback' && <span className="ml-2 rounded bg-gold/20 px-1.5 text-gold">fallback patcher</span>}
            </p>
          </div>
          <div className="flex gap-2">
            {replaying && <span className="rounded-full bg-gold/20 px-3 py-1.5 text-xs text-gold">⏪ Replaying recorded run</span>}
            <button onClick={() => { mounted.current = Date.now() + 1e9; setShowReceipt(false); setReplayKey((k) => k + 1); }} className="rounded-full border border-white/10 px-3 py-1.5 text-xs hover:border-gold/50">⏪ Replay trial</button>
            {shipped && <button onClick={() => setShowReceipt(true)} className="rounded-full bg-nice px-3 py-1.5 text-xs font-semibold text-night">🧾 Gift receipt</button>}
            <Link href="/" className="rounded-full border border-white/10 px-3 py-1.5 text-xs hover:border-white/30">← Board</Link>
          </div>
        </div>

        {/* conveyor */}
        <div className="glass relative mb-4 overflow-hidden rounded-2xl px-4 py-3">
          <div className="belt absolute inset-x-0 bottom-0 h-1" />
          <div className="flex items-center justify-between gap-1">
            {STATIONS.map((s, i) => {
              const done = i < stageIdx || stageId === 'done';
              const active = i === stageIdx && stageId !== 'done' && !escalated;
              return (
                <div key={s.id} className="flex flex-1 items-center gap-1">
                  <div className={`flex flex-col items-center gap-1 ${active ? 'scale-110' : ''} transition`}>
                    <span className={`grid h-10 w-10 place-items-center rounded-xl text-lg ${done ? 'bg-nice/20' : active ? 'glow-gold bg-gold/20' : 'bg-white/5 opacity-50'}`}>{s.icon}</span>
                    <span className={`text-[10px] uppercase tracking-wider ${active ? 'text-gold' : done ? 'text-nice' : 'text-frost/40'}`}>{s.label}</span>
                  </div>
                  {i < STATIONS.length - 1 && <div className={`mx-1 h-0.5 flex-1 rounded ${done ? 'bg-nice/50' : 'bg-white/10'}`} />}
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            {verdicts.map((v, i) => (
              <span key={i} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${v.data.verdict === 'NICE' ? 'bg-nice/20 text-nice' : 'bg-naughty/20 text-naughty'}`}>R{String(v.data.round)} {String(v.data.verdict)}</span>
            ))}
          </div>
        </div>

        {(escalated || errored || tamper) && (
          <div className="glass mb-4 flex items-center gap-3 rounded-2xl border-gold/40 p-3 text-sm">
            {tamper && <span className="text-naughty">🚨 Tamper detected: the patcher modified tests ({tamper.files.join(', ')}). Tests restored.</span>}
            {escalated && <span className="text-gold">🧝 {escalated.reason}</span>}
            {errored && <span className="text-naughty">Error: {errored.message}</span>}
            {escalated && !shipped && <button onClick={() => post(`/api/trials/${id}/approve`)} className="ml-auto rounded-full bg-gold px-3 py-1 text-xs font-semibold text-night">Approve as Head Elf & ship</button>}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_1.25fr_1fr]">
          {/* DROID */}
          <section className="glass flex min-h-[520px] min-w-0 flex-col rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
              <span className="text-sm font-semibold">🤖 Factory Droid <span className="font-normal text-frost/50">· {droidInit?.model || 'droid exec'}</span></span>
              <span className="font-mono text-[10px] text-frost/40">headless · stream-json</span>
            </div>
            <div ref={termRef} className="scroll-thin flex-1 space-y-1 overflow-auto p-3 font-mono text-[11.5px] leading-relaxed" style={{ maxHeight: 330 }}>
              {droidLines.map((e) => {
                const d = e.data as Record<string, string & { ok?: boolean }>;
                if (e.type === 'droid.start') return <div key={e.seq} className="mt-2 text-gold">$ {d.cmd} <span className="text-frost/40">(round {String(e.data.round)})</span></div>;
                if (e.type === 'droid.init') return <div key={e.seq} className="text-frost/50">● session {String(d.session).slice(0, 8)} · {d.model} · {String(e.data.tools)} tools</div>;
                if (e.type === 'droid.tool') return <div key={e.seq} className="text-frost"><span className="text-nice">⏺ {d.tool}</span> <span className="text-frost/60">{d.summary}</span></div>;
                if (e.type === 'droid.result') return <div key={e.seq} className={`truncate pl-4 ${e.data.error ? 'text-naughty' : 'text-frost/40'}`}>⎿ {d.preview}</div>;
                if (e.type === 'droid.say') return <div key={e.seq} className="whitespace-pre-wrap rounded-lg bg-white/5 p-2 text-[11px] text-white/90">{String(d.text).slice(0, 600)}</div>;
                if (e.type === 'droid.done') return <div key={e.seq} className={e.data.ok ? 'text-nice' : 'text-naughty'}>✔ droid finished in {Math.round(Number(e.data.ms) / 1000)}s{(e.data.usage as { credits?: number })?.credits ? ` · ${(e.data.usage as { credits: number }).credits.toLocaleString()} Factory credits` : ''}</div>;
                return null;
              })}
              {stageId === 'droid' && <div className="caret text-frost/50">working</div>}
            </div>
            <div className="border-t border-white/5 p-3">
              <p className="mb-1.5 text-[11px] uppercase tracking-wider text-frost/50">The patch · cart.mjs</p>
              <pre className="scroll-thin max-h-48 overflow-auto rounded-lg bg-black/40 p-2 font-mono text-[11px] leading-snug">
                {(diff?.diff || 'waiting for the droid…').split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l)).map((l, i) => (
                  <div key={i} className={l.startsWith('+') ? 'bg-nice/10 text-nice' : l.startsWith('-') ? 'bg-naughty/10 text-naughty' : l.startsWith('@@') ? 'text-frost/40' : 'text-frost/70'}>{l || ' '}</div>
                ))}
              </pre>
            </div>
          </section>

          {/* COURTROOM */}
          <section className="flex min-w-0 flex-col gap-4">
            <Bench who="Prosecutor" icon="🗡️" model="claude-haiku-5.5" tone="naughty" thinking={thinking('prosecutor')}>
              {pros && (
                <>
                  <p className="text-[13.5px] leading-relaxed"><Typewriter text={pros.argument} /></p>
                  <div className="mt-2 flex flex-wrap gap-1">{pros.edgeCases.map((c) => <span key={c} className="rounded-full bg-naughty/15 px-2 py-0.5 text-[10.5px] text-naughty">{c}</span>)}</div>
                  <details className="mt-2"><summary className="cursor-pointer text-[11px] text-frost/50">View {pros.file}</summary><pre className="scroll-thin mt-1 max-h-48 overflow-auto rounded-lg bg-black/40 p-2 font-mono text-[10.5px]">{pros.testFile}</pre></details>
                  {valid && (
                    <p className={`mt-2 text-[11.5px] ${valid.valid ? 'text-nice' : 'text-gold'}`}>
                      {valid.valid ? `🔬 Evidence admitted: ${valid.failOnOriginal.length}/${valid.total} prosecution tests fail on the ORIGINAL code — they target the real bug.` : `🔬 None of the ${valid.total} tests fail on the original code — weak evidence (−10).`}
                    </p>
                  )}
                </>
              )}
            </Bench>
            <Bench who="Defender" icon="🛡️" model="claude-haiku-5.5" tone="frost" thinking={thinking('defender')}>
              {defense && (
                <>
                  <p className="text-[13.5px] leading-relaxed"><Typewriter text={defense.statement} /></p>
                  {defense.objections.map((o) => <p key={o.test} className="mt-1.5 text-[11.5px] text-frost/70">✋ <b>Objection</b> to “{o.test}”: {o.reason}</p>)}
                </>
              )}
            </Bench>
            <Bench who="Judge Kringle" icon="👨‍⚖️" model="claude-sonnet-5.5" tone="gold" thinking={thinking('judge')}>
              {ruling && (
                <>
                  <p className="text-[13.5px] leading-relaxed"><Typewriter text={ruling.summary} /></p>
                  {ruling.rulings.map((r) => <p key={r.test} className={`mt-1.5 text-[11.5px] ${r.sustained ? 'text-gold' : 'text-frost/70'}`}>{r.sustained ? '✅ Sustained — struck' : '❌ Overruled'}: “{r.test}” — {r.reason}</p>)}
                </>
              )}
            </Bench>
          </section>

          {/* SANDBOX + VERDICT */}
          <section className="flex min-w-0 flex-col gap-4">
            <div className="glass rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">📦 Sandbox runs</span>
                <span className="font-mono text-[10px] text-frost/40">{runStart ? `${runs.length}/3 complete` : 'idle'}</span>
              </div>
              {testNames.length === 0 && <p className="text-xs text-frost/50">{stageId === 'sandbox' ? 'Booting 3 isolated runs…' : 'Waiting for evidence…'}</p>}
              <div className="space-y-1">
                {testNames.map((n) => (
                  <div key={n} className="flex items-center gap-2">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => {
                        const r = runs[i]?.results.find((x) => x.name === n);
                        return <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.08 }} className={`h-3.5 w-3.5 rounded ${!r ? 'bg-white/10' : r.ok ? 'bg-nice shadow-[0_0_6px_#2ee59d]' : 'bg-naughty shadow-[0_0_6px_#ff3b5c]'}`} />;
                      })}
                    </div>
                    <span className={`truncate text-[11px] ${ruling?.struck?.includes(n) ? 'text-frost/30 line-through' : 'text-frost/80'}`} title={runs[0]?.results.find((x) => x.name === n)?.error}>{n}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className={`glass rounded-2xl p-4 ${verdict ? (verdict.verdict === 'NICE' ? 'glow-green' : 'glow-red') : ''}`}>
              <p className="mb-2 text-sm font-semibold">⚖️ Deterministic gate</p>
              {!verdict && <p className="text-xs text-frost/50">The LLMs argue. The tests decide. Any red test the Judge didn’t strike = NAUGHTY.</p>}
              {verdict && (
                <>
                  <div className="flex items-end justify-between">
                    <span className={`font-display text-3xl font-black ${verdict.verdict === 'NICE' ? 'text-nice' : 'text-naughty'}`}>{verdict.verdict}</span>
                    <span className="text-right"><span className="block font-mono text-3xl font-bold tabular-nums">{verdict.score}</span><span className="text-[10px] uppercase tracking-wider text-frost/50">Nice score</span></span>
                  </div>
                  <ul className="mt-3 space-y-1">
                    {verdict.breakdown.map((b) => (
                      <li key={b.label} className="flex justify-between text-[11.5px]"><span className={b.ok ? 'text-frost/80' : 'text-naughty'}>{b.ok ? '✓' : '✗'} {b.label}</span><span className="font-mono text-frost/50">{b.delta ? b.delta : ''}</span></li>
                    ))}
                  </ul>
                  {verdict.verdict === 'NAUGHTY' && !verdict.failing.length ? null : verdict.verdict === 'NAUGHTY' && <p className="mt-2 text-[11.5px] text-naughty">Sent back to the Droid with {verdict.failing.length} failing test(s).</p>}
                </>
              )}
            </div>
            {shipped && (
              <div className="glass glow-green rounded-2xl p-4 text-sm">
                🛷 Shipped as <b className="text-nice">v{shipped.version}</b> to the live Toy Shop. <Link href="/shop" target="_blank" className="text-gold underline">Try checkout again ↗</Link>
              </div>
            )}
          </section>
        </div>
      </main>

      <AnimatePresence>
        {stamp && (
          <motion.div key={stamp.seq} className="pointer-events-none fixed inset-0 z-50 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className={`absolute inset-0 ${stamp.verdict === 'NICE' ? 'bg-nice/10' : 'bg-naughty/15'}`} />
            <motion.div initial={{ scale: 3.2, rotate: -24, opacity: 0 }} animate={{ scale: 1, rotate: -12, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className={`font-display rounded-3xl border-[10px] px-14 py-6 text-8xl font-black tracking-tight md:text-9xl ${stamp.verdict === 'NICE' ? 'border-nice text-nice' : 'shake border-naughty text-naughty'}`} style={{ textShadow: '0 0 40px currentColor' }}>
              {stamp.verdict}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showReceipt && shipped && (
          <motion.div className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowReceipt(false)}>
            <motion.div initial={{ y: -500, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.6, ease: [0.2, 0.9, 0.3, 1] }} onClick={(e) => e.stopPropagation()}>
              <ReceiptView receipt={shipped.receipt} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Bench({ who, icon, model, tone, thinking, children }: { who: string; icon: string; model: string; tone: 'naughty' | 'frost' | 'gold'; thinking: boolean; children: React.ReactNode }) {
  const ring = tone === 'naughty' ? 'border-l-naughty' : tone === 'gold' ? 'border-l-gold' : 'border-l-frost';
  return (
    <div className={`glass rounded-2xl border-l-4 ${ring} p-4`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">{icon} {who}</span>
        <span className="font-mono text-[10px] text-frost/40">{model}</span>
      </div>
      {thinking ? <p className="flex items-center gap-2 text-xs text-frost/60"><span className="pulse-dot h-2 w-2 rounded-full bg-gold" /> deliberating…</p> : children || <p className="text-xs text-frost/40">Awaiting the case.</p>}
    </div>
  );
}
