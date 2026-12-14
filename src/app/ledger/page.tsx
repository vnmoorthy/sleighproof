'use client';
import Link from 'next/link';
import Nav from '@/components/Nav';
import { ago, post, useBoard } from '@/components/hooks';
export default function Ledger() {
  const { snap } = useBoard();
  const cards = Object.fromEntries((snap?.cards || []).map((c) => [c.id, c]));
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-6">
        <p className="hud-label">◉ immutable record · append-only event log</p>
        <h1 className="font-display mt-2 text-3xl font-black tracking-[0.1em] text-white">THE NAUGHTY <span className="text-naughty text-glow">/</span> NICE <span className="holo-text">LEDGER</span></h1>
        <p className="mt-1 text-sm text-frost/60">Every trial is an append-only event log. Replay any of them, event by event.</p>
        <div className="glass mt-5 overflow-hidden rounded-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-cyan/15 bg-cyan/[0.04] text-left font-mono text-[10px] uppercase tracking-[0.18em] text-cyan/70">
              <tr><th className="p-3">Trial</th><th>Ticket</th><th>Status</th><th>Rounds</th><th>Nice</th><th>Cost</th><th>When</th><th></th></tr>
            </thead>
            <tbody>
              {(snap?.trials || []).map((t) => {
                const r = snap!.receipts.find((x) => x.trialId === t.id);
                return (
                  <tr key={t.id} className="border-t border-white/5">
                    <td className="p-3 font-mono text-xs text-frost/60">{t.id}</td>
                    <td className="max-w-[380px] truncate pr-4">{cards[t.cardId]?.title}</td>
                    <td><span className={`rounded-full px-2 py-0.5 text-xs ${t.status === 'shipped' ? 'bg-nice/20 text-nice' : t.status === 'running' ? 'bg-gold/20 text-gold' : 'bg-naughty/20 text-naughty'}`}>{t.status}</span></td>
                    <td className="tabular-nums">{t.round}</td>
                    <td className="tabular-nums">{t.niceScore ?? '—'}</td>
                    <td className="tabular-nums">${t.usage.reduce((a, u) => a + u.usd, 0).toFixed(3)}</td>
                    <td className="text-xs text-frost/60">{ago(t.startedAt)}</td>
                    <td className="space-x-2 pr-3 text-right text-xs">
                      <Link href={`/trial/${t.id}`} className="text-frost/80 hover:text-white">Open</Link>
                      <Link href={`/trial/${t.id}?replay=1`} className="text-gold hover:underline">⏪ Replay</Link>
                      {r && <Link href={`/receipt/${r.id}`} className="text-nice hover:underline">Receipt</Link>}
                    </td>
                  </tr>
                );
              })}
              {!snap?.trials.length && <tr><td colSpan={8} className="p-6 text-center text-frost/50">No trials yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <h2 className="hud-label mt-8 text-[11px]">release history · click to swap the live build</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(snap?.versions || []).map((v) => (
            <button key={v.version} onClick={() => post('/api/rollback', { version: v.version })} className={`glass rounded-sm px-3 py-2 text-left text-xs ${snap?.live.version === v.version ? 'border-nice/60 bg-nice/10' : 'border-white/10 hover:border-white/30'}`}>
              <b>v{v.version}</b> {snap?.live.version === v.version && <span className="text-nice">● live</span>}<br /><span className="text-frost/60">{v.note}</span>
            </button>
          ))}
        </div>
      </main>
    </>
  );
}
