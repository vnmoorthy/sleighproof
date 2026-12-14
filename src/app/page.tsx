'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, animate } from 'motion/react';
import QRCode from 'qrcode';
import Nav from '@/components/Nav';
import Reactor from '@/components/Reactor';
import { ago, post, useBoard } from '@/components/hooks';
import type { Card, Lane, TrialEvent } from '@/lib/types';

const LANES: { id: Lane; title: string; code: string; tint: string; bar: string }[] = [
  { id: 'filed', title: 'Filed', code: 'L-01', tint: 'text-frost', bar: 'bg-frost/50' },
  { id: 'droid', title: 'Droid at work', code: 'L-02', tint: 'text-cyan', bar: 'bg-cyan' },
  { id: 'trial', title: 'On trial', code: 'L-03', tint: 'text-amber', bar: 'bg-amber' },
  { id: 'naughty', title: 'Naughty', code: 'L-04', tint: 'text-naughty', bar: 'bg-naughty' },
  { id: 'nice', title: 'Nice', code: 'L-05', tint: 'text-nice', bar: 'bg-nice' },
  { id: 'shipped', title: 'Shipped', code: 'L-06', tint: 'text-nice', bar: 'bg-nice' },
  { id: 'human', title: 'Needs a human', code: 'L-07', tint: 'text-magenta', bar: 'bg-magenta' },
];

const STAGE_LABEL: Record<string, string> = { filed: 'Filed', droid: 'Droid patching', prosecute: 'Prosecution', validate: 'Validating evidence', sandbox: 'Sandbox ×3', defend: 'Defense', judge: 'Judge ruling', verdict: 'Verdict', ship: 'Shipping', done: 'Done' };

function Count({ value, prefix = '', decimals = 0 }: { value: number; prefix?: string; decimals?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => { const c = animate(0, value, { duration: 1.2, ease: 'easeOut', onUpdate: setV }); return () => c.stop(); }, [value]);
  return <>{prefix}{v.toFixed(decimals)}</>;
}

function describe(ev: TrialEvent) {
  const d = ev.data as Record<string, unknown>;
  switch (ev.type) {
    case 'droid.tool': return `${d.tool} ${String(d.summary || '').slice(0, 80)}`;
    case 'droid.say': return String(d.text || '').slice(0, 90);
    case 'prosecutor.case': return 'Prosecution files adversarial tests';
    case 'gate.validate': return d.valid ? 'Evidence admitted: tests fail on original code' : 'Evidence weak';
    case 'verdict': return `VERDICT ${d.verdict} · score ${d.score}`;
    case 'ship.done': return `Shipped v${d.version} with gift receipt`;
    case 'stage': return `Stage → ${STAGE_LABEL[String(d.stage)] || d.stage}`;
    default: return ev.type;
  }
}

export default function BoardPage() {
  const { snap, lastEvent } = useBoard();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState('');
  const [log, setLog] = useState<TrialEvent[]>([]);
  useEffect(() => { QRCode.toDataURL(`${location.origin}/shop`, { margin: 1, width: 240, color: { dark: '#02040a', light: '#e9fdff' } }).then(setQr); }, []);
  useEffect(() => { if (lastEvent) setLog((l) => [lastEvent, ...l].slice(0, 6)); }, [lastEvent]);

  const trialsById = useMemo(() => Object.fromEntries((snap?.trials || []).map((t) => [t.id, t])), [snap]);
  const stats = useMemo(() => {
    const r = snap?.receipts || [];
    return {
      shipped: r.length,
      caught: (snap?.trials || []).reduce((a, t) => a + (t.naughty || 0), 0),
      prod: (snap?.cards || []).filter((c) => c.source !== 'human').length,
      cost: r.reduce((a, x) => a + x.totalUsd, 0),
    };
  }, [snap]);
  const running = (snap?.trials || []).find((t) => t.status === 'running');
  const reactorState = running ? 'busy' : snap?.trials[0]?.status === 'shipped' ? 'nice' : 'idle';

  const file = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    await post('/api/cards', { title, body });
    setTitle(''); setBody(''); setBusy(false);
  };

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1680px] flex-1 px-6 py-6">
        {/* HERO */}
        <section className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_0.9fr_0.55fr]">
          <div className="glass relative overflow-hidden rounded-sm p-8">
            <p className="hud-label">◉ NPOC // command deck · sleigh the backlog</p>
            <h1 className="font-display mt-4 text-[44px] font-black leading-[1.02] md:text-[58px]">
              <span className="glitch text-white" data-text="NO PATCH SHIPS">NO PATCH SHIPS</span><br />
              <span className="holo-text">UNTIL IT SURVIVES</span><br />
              <span className="holo-text">THE TRIAL.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-frost/80">
              Production files the ticket. A <b className="text-white">Factory Droid</b> writes the fix. A <b className="text-naughty">Prosecutor</b> writes tests to break it, a <b className="text-cyan">Defender</b> objects, a <b className="text-amber">Judge</b> rules — and a deterministic gate has the final word. Only <b className="text-nice">Nice</b> patches ship.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-cyan/15 bg-cyan/10 md:grid-cols-4">
              {[
                ['Patches shipped', <Count key="a" value={stats.shipped} />, 'text-nice'],
                ['Naughty rounds caught', <Count key="b" value={stats.caught} />, 'text-naughty'],
                ['Tickets filed by prod', <Count key="c" value={stats.prod} />, 'text-cyan'],
                ['Total court costs', <Count key="d" value={stats.cost} prefix="$" decimals={2} />, 'text-amber'],
              ].map(([k, v, c]) => (
                <div key={k as string} className="bg-night/80 p-4">
                  <div className={`font-display text-3xl font-bold tabular-nums ${c} text-glow`}>{v}</div>
                  <div className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.18em] text-frost/50">{k}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass relative flex flex-col items-center justify-center overflow-hidden rounded-sm p-4">
            <p className="hud-label absolute left-4 top-4">court core</p>
            <p className={`absolute right-4 top-4 font-mono text-[10px] uppercase tracking-widest ${running ? 'text-amber' : 'text-nice'}`}>
              <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${running ? 'bg-amber pulse-dot' : 'bg-nice'}`} />{running ? 'trial in session' : 'standing by'}
            </p>
            <Reactor size={290} state={reactorState} />
            <div className="mt-1 w-full">
              {running ? (
                <Link href={`/trial/${running.id}`} className="block text-center font-mono text-[11px] uppercase tracking-widest text-amber hover:text-white">▶ {STAGE_LABEL[running.stage]} · round {running.round} — enter courtroom</Link>
              ) : (
                <p className="text-center font-mono text-[11px] uppercase tracking-widest text-frost/50">break the toy shop to summon a trial</p>
              )}
            </div>
          </div>

          <div className="glass flex flex-col items-center rounded-sm p-5 text-center">
            <p className="hud-label">live target</p>
            <p className="mt-2 font-display text-sm font-bold tracking-widest">TOY SHOP <span className="text-cyan text-glow">v{snap?.live.version ?? 1}</span></p>
            <p className="line-clamp-2 min-h-[28px] text-[10.5px] text-frost/50">{snap?.live.note}</p>
            {qr && (
              <div className="relative mt-3 p-2">
                <span className="absolute inset-0 border border-cyan/40" />
                <img src={qr} alt="QR to toy shop" className="relative h-32 w-32" />
                <span className="scanbeam" />
              </div>
            )}
            <Link href="/shop" target="_blank" className="btn-holo mt-4">Open shop ↗</Link>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-left font-mono text-[10px] uppercase tracking-wider text-frost/70">
              <input type="checkbox" className="accent-[#39ff9c]" checked={!!snap?.autopilot} onChange={(e) => post('/api/autopilot', { on: e.target.checked })} />
              Autopilot · prod errors auto-start trials
            </label>
          </div>
        </section>

        {/* TELEMETRY */}
        <div className="glass mb-4 flex items-center gap-3 overflow-hidden rounded-sm px-4 py-2 font-mono text-[11px]">
          <span className="shrink-0 text-cyan">TELEMETRY ▸</span>
          <div className="flex min-w-0 flex-1 gap-6 overflow-hidden whitespace-nowrap">
            <AnimatePresence initial={false}>
              {log.length === 0 && <span className="text-frost/40">awaiting signal…</span>}
              {log.map((e) => (
                <motion.span key={`${e.trialId}-${e.seq}`} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="shrink-0 text-frost/70">
                  <span className="text-magenta">{e.actor}</span> {describe(e)}
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
          {lastEvent && <Link href={`/trial/${lastEvent.trialId}`} className="shrink-0 text-amber hover:text-white">watch ▸</Link>}
        </div>

        <div className="belt mb-4 h-[3px]" />

        {/* LANES */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {LANES.map((lane) => {
            const cards = (snap?.cards || []).filter((c) => c.lane === lane.id);
            return (
              <div key={lane.id} className="glass flex min-h-[340px] flex-col rounded-sm p-3">
                <div className={`mb-3 h-[2px] w-10 ${lane.bar} shadow-[0_0_10px_currentColor]`} />
                <div className="mb-3 flex items-center justify-between">
                  <span className={`font-display text-[12px] font-bold uppercase tracking-[0.16em] ${lane.tint}`}>{lane.title}</span>
                  <span className="font-mono text-[10px] text-frost/40">{lane.code} · {String(cards.length).padStart(2, '0')}</span>
                </div>
                <div className="flex flex-col gap-2">
                  <AnimatePresence>
                    {cards.map((c) => <CardView key={c.id} card={c} trial={c.trialId ? trialsById[c.trialId] : undefined} />)}
                  </AnimatePresence>
                  {cards.length === 0 && <div className="grid h-20 place-items-center border border-dashed border-cyan/10 font-mono text-[10px] uppercase tracking-widest text-frost/25">empty</div>}
                </div>
              </div>
            );
          })}
        </section>

        {/* CONSOLE */}
        <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form onSubmit={file} className="glass rounded-sm p-5">
            <p className="hud-label mb-3">manual intake · file a backlog ticket</p>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Duplicate promo codes apply twice" className="mb-2 w-full border border-cyan/20 bg-black/40 px-3 py-2.5 font-mono text-sm outline-none placeholder:text-frost/30 focus:border-cyan/60 focus:shadow-[0_0_20px_-6px_#3df5ff]" />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Details, repro steps…" rows={2} className="w-full border border-cyan/20 bg-black/40 px-3 py-2.5 font-mono text-sm outline-none placeholder:text-frost/30 focus:border-cyan/60" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button disabled={busy} className="btn-holo disabled:opacity-50">{busy ? 'Filing…' : 'File & convene court'}</button>
              {['Duplicate promo codes apply twice', 'Unknown promo code crashes checkout'].map((s) => (
                <button type="button" key={s} onClick={() => setTitle(s)} className="btn-ghost">{s}</button>
              ))}
            </div>
          </form>
          <div className="glass rounded-sm p-5">
            <p className="hud-label mb-3">gift receipts · signed shipments</p>
            {(snap?.receipts || []).slice(0, 4).map((r) => (
              <Link key={r.id} href={`/receipt/${r.id}`} className="mb-2 flex items-center justify-between border border-cyan/10 bg-white/[0.02] px-3 py-2.5 text-sm transition hover:border-nice/50 hover:bg-nice/5">
                <span className="truncate"><span className="font-mono text-cyan">v{r.version}</span> · {r.cardTitle}</span>
                <span className="ml-3 shrink-0 font-mono text-[11px] text-nice">NICE {r.niceScore} · {r.rounds}R · ${r.totalUsd.toFixed(3)}</span>
              </Link>
            ))}
            {!snap?.receipts.length && <p className="font-mono text-xs text-frost/40">No shipments yet. Break the Toy Shop to file the first ticket →</p>}
            <div className="mt-3 flex gap-2">
              <button onClick={() => post('/api/rollback', {})} className="btn-ghost">↩ Return gift · rollback</button>
              <button onClick={() => { if (confirm('Reset the whole North Pole? (demo reset)')) post('/api/reset'); }} className="btn-ghost opacity-50">Reset demo</button>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function CardView({ card, trial }: { card: Card; trial?: { id: string; stage: string; round: number; niceScore?: number; status: string } }) {
  const color = card.lane === 'naughty' ? 'glow-red' : card.lane === 'shipped' || card.lane === 'nice' ? 'glow-green' : card.lane === 'trial' || card.lane === 'droid' ? 'glow-gold' : '';
  const inner = (
    <motion.div layout layoutId={card.id} initial={{ opacity: 0, scale: 0.9, y: -10, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      className={`relative overflow-hidden border border-cyan/15 bg-panel/90 p-3 text-left ${color}`}>
      {trial?.status === 'running' && <span className="scanbeam" />}
      <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider">
        <span className={`px-1.5 py-0.5 ${card.source === 'elf' ? 'bg-naughty/15 text-naughty' : card.source === 'sweep' ? 'bg-amber/15 text-amber' : 'bg-cyan/10 text-cyan'}`}>{card.source === 'elf' ? '◉ prod · elf' : card.source === 'sweep' ? '⚖ court follow-up' : '✎ human'}</span>
        <span className="text-frost/40">{ago(card.createdAt)}</span>
      </div>
      <p className="line-clamp-3 text-[12.5px] leading-snug text-white/90">{card.title}</p>
      {trial && (
        <div className="mt-2 flex items-center justify-between border-t border-cyan/10 pt-2 font-mono text-[10px] text-frost/60">
          <span className="flex items-center gap-1">{trial.status === 'running' && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-amber" />}{STAGE_LABEL[trial.stage] || trial.stage}</span>
          <span>R{trial.round}{trial.niceScore != null ? ` · ${trial.niceScore}` : ''}</span>
        </div>
      )}
    </motion.div>
  );
  return trial ? <Link href={`/trial/${trial.id}`}>{inner}</Link> : inner;
}
