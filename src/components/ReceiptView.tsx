'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Link from 'next/link';
import type { Receipt } from '@/lib/types';
import { post } from './hooks';

export default function ReceiptView({ receipt: r }: { receipt: Receipt }) {
  const [qr, setQr] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { QRCode.toDataURL(`${location.origin}/shop`, { margin: 0, width: 160 }).then(setQr); }, []);
  const row = (k: string, v: React.ReactNode) => (<div className="flex justify-between gap-4"><span className="text-black/55">{k}</span><span className="text-right">{v}</span></div>);
  return (
    <div className="receipt w-[360px] px-6 pb-10 pt-6 text-[12px] leading-relaxed shadow-2xl">
      <div className="text-center">
        <div className="text-2xl">🎁</div>
        <div className="text-[15px] font-bold tracking-widest">GIFT RECEIPT</div>
        <div className="text-black/55">NAUGHTY OR SHIP · NORTH POLE</div>
        <div className="my-2 border-t border-dashed border-black/30" />
      </div>
      {row('Receipt', r.id)}
      {row('Ticket', <span className="line-clamp-2 max-w-[190px]">{r.cardTitle}</span>)}
      {row('Shipped', new Date(r.shippedAt).toLocaleString())}
      {row('Live version', `v${r.version}`)}
      {row('Verdict', <b>{r.verdict} · {r.niceScore}/100</b>)}
      {row('Rounds on trial', r.rounds)}
      {row('Tests', `${r.testsPassed}/${r.testsTotal} green ×3`)}
      {row('Blast radius', `${r.filesChanged.length} file · ${r.linesChanged} lines`)}
      {row('Time to ship', `${Math.round(r.durationMs / 1000)}s`)}
      <div className="my-2 border-t border-dashed border-black/30" />
      {r.usage.map((u, i) => row(u.role, <span>{u.model.replace('claude-', '')} · {(u.input + u.output).toLocaleString()} tok{u.credits ? ` · ${u.credits.toLocaleString()} cr` : ''}</span>)).map((x, i) => <div key={i}>{x}</div>)}
      <div className="my-2 border-t border-dashed border-black/30" />
      {row('TOTAL COURT COSTS', <b>${r.totalUsd.toFixed(4)}</b>)}
      <div className="my-2 border-t border-dashed border-black/30" />
      <div className="break-all text-[10px] text-black/60">DIFF SHA-256 {r.diffHash}</div>
      <div className="break-all text-[10px] text-black/60">TEST DIGEST {r.testDigest} · SANDBOXES {r.sandboxes.length}</div>
      <div className="mt-3 flex items-center gap-3">
        {qr && <img src={qr} alt="QR" className="h-24 w-24" />}
        <div className="text-[11px] text-black/60">Scan to open the live Toy Shop running this fix.</div>
      </div>
      <div className="mt-4 flex gap-2 font-sans">
        <button onClick={async () => { await post('/api/rollback', { version: r.version - 1 }); setMsg(`Returned → live is v${r.version - 1}`); }} className="flex-1 rounded-lg border border-black/20 py-1.5 text-[12px] hover:bg-black/5">↩ Return gift</button>
        <button onClick={async () => { await post('/api/rollback', { version: r.version }); setMsg(`Re-gifted → live is v${r.version}`); }} className="flex-1 rounded-lg bg-black py-1.5 text-[12px] text-white">🎁 Re-gift</button>
      </div>
      {msg && <p className="mt-2 text-center text-[11px] text-black/60">{msg}</p>}
      <p className="mt-3 text-center text-[10px] text-black/40"><Link href={`/receipt/${r.id}`}>permalink · /receipt/{r.id}</Link></p>
    </div>
  );
}
