'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const TOYS = [
  { id: 'sleigh', name: 'Mini Sleigh', price: 24.99, emoji: '🛷' },
  { id: 'reindeer', name: 'Plush Reindeer', price: 18.5, emoji: '🦌' },
  { id: 'snowglobe', name: 'Snow Globe', price: 12.75, emoji: '🔮' },
  { id: 'cocoa', name: 'Cocoa Kit', price: 9.99, emoji: '☕' },
];

type Result = { ok: boolean; result?: { subtotal: number; total: number; charged: string }; error?: string; stack?: string; version: number };

export default function Shop() {
  const [qty, setQty] = useState<Record<string, number>>({ sleigh: 1, cocoa: 1 });
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [res, setRes] = useState<Result | null>(null);
  const [filed, setFiled] = useState<{ trialId?: string; deduped?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState<number | null>(null);

  useEffect(() => {
    const load = () => fetch('/api/board').then((r) => r.json()).then((d) => setVersion(d.live.version)).catch(() => {});
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const items = Object.entries(qty).filter(([, q]) => q > 0).map(([id, q]) => ({ id, qty: q }));
  const sub = items.reduce((a, it) => a + (TOYS.find((t) => t.id === it.id)!.price * it.qty), 0);

  const addCode = () => { const c = code; if (!c.trim()) return; setCodes((p) => [...p, c]); setCode(''); };

  const checkout = async () => {
    setBusy(true); setRes(null); setFiled(null);
    const all = code.trim() ? [...codes, code] : codes;
    const r: Result = await fetch('/api/shop/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items, codes: all }) }).then((r) => r.json());
    setRes(r);
    setBusy(false);
    if (!r.ok) {
      // 🧝 Elf on the Shelf — client error reporter
      const f = await fetch('/api/elf/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: r.error, stack: r.stack, context: { items, codes: all, version: r.version, page: '/shop' } }) }).then((x) => x.json());
      setFiled({ trialId: f.trialId || f.card?.trialId, deduped: f.deduped });
    } else if (r.result && r.result.total < 0) {
      const f = await fetch('/api/elf/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: `Invariant violated: negative total ${r.result.charged}`, stack: 'checkout() returned total < 0', context: { items, codes: all, version: r.version } }) }).then((x) => x.json());
      setFiled({ trialId: f.trialId || f.card?.trialId, deduped: f.deduped });
    }
  };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">🎄 North Pole Toy Shop</h1>
          <p className="text-xs text-frost/60">Production · serving <span className="font-mono text-gold">v{version ?? '…'}</span></p>
        </div>
        <Link href="/" className="text-xs text-frost/50 hover:text-white">Board →</Link>
      </div>
      <div className="flex flex-col gap-2">
        {TOYS.map((t) => (
          <div key={t.id} className="glass flex items-center gap-3 rounded-2xl p-3">
            <span className="text-3xl">{t.emoji}</span>
            <div className="flex-1">
              <p className="font-medium">{t.name}</p>
              <p className="text-sm text-frost/60">${t.price.toFixed(2)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setQty((q) => ({ ...q, [t.id]: Math.max(0, (q[t.id] || 0) - 1) }))} className="h-8 w-8 rounded-full bg-white/5">−</button>
              <span className="w-5 text-center tabular-nums">{qty[t.id] || 0}</span>
              <button onClick={() => setQty((q) => ({ ...q, [t.id]: (q[t.id] || 0) + 1 }))} className="h-8 w-8 rounded-full bg-white/5">+</button>
            </div>
          </div>
        ))}
      </div>
      <div className="glass mt-4 rounded-2xl p-4">
        <p className="mb-2 text-sm text-frost/70">Promo codes <span className="text-frost/40">(try SANTA50, ELF20, COCOA10)</span></p>
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCode()} placeholder="santa50" className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-gold/50" />
          <button onClick={addCode} className="rounded-xl bg-white/10 px-3 text-sm">Add</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {codes.map((c, i) => (
            <button key={i} onClick={() => setCodes((p) => p.filter((_, j) => j !== i))} className="rounded-full bg-gold/15 px-2.5 py-0.5 font-mono text-xs text-gold">{c} ✕</button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-sm"><span className="text-frost/60">Subtotal</span><span className="tabular-nums">${sub.toFixed(2)}</span></div>
        <button onClick={checkout} disabled={busy || !items.length} className="mt-3 w-full rounded-xl bg-gradient-to-r from-naughty to-gold py-3 font-semibold text-night disabled:opacity-50">{busy ? 'Checking out…' : 'Checkout 🎁'}</button>
      </div>
      <AnimatePresence>
        {res && (
          <motion.div initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className={`mt-4 rounded-2xl p-4 ${res.ok && res.result!.total >= 0 ? 'glow-green bg-nice/10' : 'glow-red shake bg-naughty/10'}`}>
            {res.ok && res.result!.total >= 0 ? (
              <>
                <p className="font-semibold text-nice">✅ Order placed!</p>
                <p className="mt-1 text-sm">Charged <b className="font-mono">{res.result!.charged}</b> (subtotal ${res.result!.subtotal.toFixed(2)})</p>
              </>
            ) : (
              <>
                <p className="font-semibold text-naughty">💥 Something broke at the North Pole</p>
                <p className="mt-1 break-words font-mono text-xs text-frost/80">{res.ok ? `Charged ${res.result!.charged} — a negative total!` : res.error}</p>
                {filed && (
                  <p className="mt-3 text-sm">🧝 An elf saw that. {filed.deduped ? 'Ticket already on the board.' : 'Ticket filed automatically.'}{' '}
                    {filed.trialId && <Link href={`/trial/${filed.trialId}`} className="text-gold underline">Watch the trial →</Link>}
                  </p>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
