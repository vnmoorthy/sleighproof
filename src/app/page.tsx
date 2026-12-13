'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import Nav from '@/components/Nav';
import { ago, post, useBoard } from '@/components/hooks';
import type { Card, Lane } from '@/lib/types';

const LANES: { id: Lane; title: string; emoji: string; tint: string }[] = [
  { id: 'filed', title: 'Filed', emoji: '📬', tint: 'text-frost' },
  { id: 'droid', title: 'Droid at work', emoji: '🤖', tint: 'text-frost' },
  { id: 'trial', title: 'On Trial', emoji: '⚖️', tint: 'text-gold' },
  { id: 'naughty', title: 'Naughty', emoji: '🧨', tint: 'text-naughty' },
  { id: 'nice', title: 'Nice', emoji: '🎁', tint: 'text-nice' },
  { id: 'shipped', title: 'Shipped', emoji: '🛷', tint: 'text-nice' },
  { id: 'human', title: 'Needs a human', emoji: '🧝', tint: 'text-gold' },
];

const STAGE_LABEL: Record<string, string> = { filed: 'Filed', droid: 'Droid patching', prosecute: 'Prosecution', validate: 'Validating tests', sandbox: 'Sandbox runs', defend: 'Defense', judge: 'Judge ruling', verdict: 'Verdict', ship: 'Shipping', done: 'Done' };

export default function BoardPage() {
  const { snap, lastEvent } = useBoard();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(`${location.origin}/shop`, { margin: 1, width: 220, color: { dark: '#060a18', light: '#ffffff' } }).then(setQr); }, []);

  const trialsById = useMemo(() => Object.fromEntries((snap?.trials || []).map((t) => [t.id, t])), [snap]);
  const stats = useMemo(() => {
    const r = snap?.receipts || [];
    const naughtyRounds = (snap?.trials || []).reduce((a, t) => a + (t.naughty || 0), 0);
    return { shipped: r.length, caught: naughtyRounds, cost: r.reduce((a, x) => a + x.totalUsd, 0), human: (snap?.cards || []).filter((c) => c.source !== 'human').length };
  }, [snap]);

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
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-6">
        <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="glass relative overflow-hidden rounded-3xl p-7">
            <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-gold/10 blur-3xl" />
            <p className="text-xs uppercase tracking-[0.25em] text-gold/80">North Pole Board · Sleigh the backlog</p>
            <h1 className="font-display mt-2 text-4xl font-bold leading-tight md:text-5xl">No patch ships until it <span className="bg-gradient-to-r from-gold to-naughty bg-clip-text text-transparent">survives the trial.</span></h1>
            <p className="mt-3 max-w-2xl text-frost/70">Production files the ticket. A <b className="text-white">Factory Droid</b> writes the fix. A <b className="text-white">Prosecutor</b> writes tests to break it, a <b className="text-white">Defender</b> objects, a <b className="text-white">Judge</b> rules — and a deterministic gate decides. Only <span className="text-nice">Nice</span> patches ship, each with a signed gift receipt.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                ['Patches shipped', stats.shipped],
                ['Naughty rounds caught', stats.caught],
                ['Tickets filed by prod', stats.human],
                ['Total trial cost', `$${stats.cost.toFixed(2)}`],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-2xl border border-white/5 bg-white/[0.03] p-3">
                  <div className="text-2xl font-semibold tabular-nums">{v}</div>
                  <div className="text-[11px] uppercase tracking-wider text-frost/50">{k}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="glass flex flex-col items-center rounded-3xl p-5 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-frost/60">Live Toy Shop</p>
            <p className="mt-1 text-sm">Serving <b className="text-gold">v{snap?.live.version ?? 1}</b></p>
            <p className="line-clamp-1 text-[11px] text-frost/50">{snap?.live.note}</p>
            {qr && <img src={qr} alt="QR to toy shop" className="mt-3 h-36 w-36 rounded-xl" />}
            <Link href="/shop" target="_blank" className="mt-3 rounded-full bg-gold px-4 py-1.5 text-sm font-semibold text-night hover:brightness-110">Open shop ↗</Link>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-frost/70">
              <input type="checkbox" className="accent-[#2ee59d]" checked={!!snap?.autopilot} onChange={(e) => post('/api/autopilot', { on: e.target.checked })} />
              Autopilot: prod errors auto-start trials
            </label>
          </div>
        </section>

        <AnimatePresence>
          {lastEvent && (
            <motion.div key={`${lastEvent.trialId}-${lastEvent.seq}`} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-4 flex items-center gap-2 text-xs text-frost/70">
              <span className="pulse-dot h-2 w-2 rounded-full bg-gold" />
              <span className="font-mono">{lastEvent.actor}</span>
              <span className="text-frost/40">›</span>
              <span>{lastEvent.type}</span>
              <Link href={`/trial/${lastEvent.trialId}`} className="ml-1 text-gold hover:underline">watch trial →</Link>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="belt mb-4 h-1.5 rounded-full" />

        <section className="grid grid-cols-1 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {LANES.map((lane) => {
            const cards = (snap?.cards || []).filter((c) => c.lane === lane.id);
            return (
              <div key={lane.id} className="glass flex min-h-[380px] flex-col rounded-2xl p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className={`text-sm font-semibold ${lane.tint}`}>{lane.emoji} {lane.title}</span>
                  <span className="rounded-full bg-white/5 px-2 text-xs text-frost/60">{cards.length}</span>
                </div>
                <div className="flex flex-col gap-2">
                  <AnimatePresence>
                    {cards.map((c) => <CardView key={c.id} card={c} trial={c.trialId ? trialsById[c.trialId] : undefined} />)}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </section>

        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
          <form onSubmit={file} className="glass rounded-3xl p-5">
            <p className="mb-3 text-sm font-semibold">📝 File a backlog ticket by hand</p>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Stacked promo codes can make the total negative" className="mb-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-gold/50" />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Details, repro steps…" rows={2} className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-gold/50" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={busy} className="rounded-full bg-gold px-4 py-1.5 text-sm font-semibold text-night disabled:opacity-50">{busy ? 'Filing…' : 'File & start trial'}</button>
              {['Duplicate promo codes apply twice', 'Unknown promo code crashes checkout'].map((s) => (
                <button type="button" key={s} onClick={() => setTitle(s)} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-frost/70 hover:border-gold/40">{s}</button>
              ))}
            </div>
          </form>
          <div className="glass rounded-3xl p-5">
            <p className="mb-3 text-sm font-semibold">🧾 Latest gift receipts</p>
            {(snap?.receipts || []).slice(0, 4).map((r) => (
              <Link key={r.id} href={`/receipt/${r.id}`} className="mb-2 flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-sm hover:border-nice/40">
                <span className="truncate">v{r.version} · {r.cardTitle}</span>
                <span className="ml-3 shrink-0 font-mono text-xs text-nice">NICE {r.niceScore} · {r.rounds}R · ${r.totalUsd.toFixed(3)}</span>
              </Link>
            ))}
            {!snap?.receipts.length && <p className="text-sm text-frost/50">No shipments yet. Break the Toy Shop to file the first ticket →</p>}
            <div className="mt-3 flex gap-2">
              <button onClick={() => post('/api/rollback', {})} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-frost/70 hover:border-naughty/50">↩ Return gift (rollback live)</button>
              <button onClick={() => { if (confirm('Reset the whole North Pole? (demo reset)')) post('/api/reset'); }} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-frost/40 hover:text-frost">Reset demo</button>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function CardView({ card, trial }: { card: Card; trial?: { id: string; stage: string; round: number; niceScore?: number; status: string } }) {
  const color = card.lane === 'naughty' ? 'glow-red' : card.lane === 'shipped' || card.lane === 'nice' ? 'glow-green' : card.lane === 'trial' ? 'glow-gold' : '';
  const inner = (
    <motion.div layout layoutId={card.id} initial={{ opacity: 0, scale: 0.9, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      className={`rounded-xl border border-white/10 bg-panel/80 p-3 text-left ${color}`}>
      <div className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
        <span className={`rounded px-1.5 py-0.5 ${card.source === 'elf' ? 'bg-naughty/20 text-naughty' : 'bg-frost/10 text-frost/70'}`}>{card.source === 'elf' ? '🧝 elf · prod' : '✍️ human'}</span>
        <span className="text-frost/40">{ago(card.createdAt)}</span>
      </div>
      <p className="line-clamp-3 text-[13px] leading-snug">{card.title}</p>
      {trial && (
        <div className="mt-2 flex items-center justify-between text-[11px] text-frost/60">
          <span className="flex items-center gap-1">{trial.status === 'running' && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold" />}{STAGE_LABEL[trial.stage] || trial.stage}</span>
          <span>R{trial.round}{trial.niceScore != null ? ` · ${trial.niceScore}` : ''}</span>
        </div>
      )}
    </motion.div>
  );
  return trial ? <Link href={`/trial/${trial.id}`}>{inner}</Link> : inner;
}
