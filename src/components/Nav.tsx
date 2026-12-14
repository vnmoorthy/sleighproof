'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Light { id: string; label: string; status: 'live' | 'fallback' | 'off' | 'replay'; detail: string }

export default function Nav() {
  const p = usePathname();
  const [lights, setLights] = useState<Light[]>([]);
  const [hosted, setHosted] = useState(false);
  const [clock, setClock] = useState('');
  useEffect(() => { fetch('/api/health').then((r) => r.json()).then((d) => { setLights(d.lights); setHosted(!!d.hosted); }).catch(() => {}); }, []);
  useEffect(() => { const f = () => setClock(new Date().toISOString().slice(11, 19)); f(); const t = setInterval(f, 1000); return () => clearInterval(t); }, []);
  const tab = (href: string, label: string, code: string) => {
    const active = p === href || (href !== '/' && p.startsWith(href));
    return (
      <Link href={href} className={`group relative px-3 py-2 font-mono text-[11px] uppercase tracking-[0.18em] transition ${active ? 'text-white' : 'text-frost/60 hover:text-white'}`}>
        <span className="mr-1.5 text-cyan/50">{code}</span>{label}
        <span className={`absolute inset-x-2 -bottom-[13px] h-[2px] bg-cyan shadow-[0_0_10px_#3df5ff] transition ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'}`} />
      </Link>
    );
  };
  const dot = (s: Light['status']) => s === 'live' ? 'bg-nice shadow-[0_0_8px_#39ff9c]' : s === 'fallback' ? 'bg-amber shadow-[0_0_8px_#ffb547]' : s === 'replay' ? 'bg-cyan shadow-[0_0_8px_#3df5ff]' : 'bg-naughty shadow-[0_0_8px_#ff3366]';
  return (
    <header className="sticky top-0 z-40 border-b border-cyan/15 bg-night/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1680px] items-center gap-6 px-6 py-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative grid h-9 w-9 place-items-center">
            <span className="absolute inset-0 rounded-full border border-cyan/70 spin-slow" style={{ borderTopColor: 'transparent' }} />
            <span className="absolute inset-[5px] rounded-full border border-magenta/70 spin-rev" style={{ borderBottomColor: 'transparent' }} />
            <span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_12px_#3df5ff]" />
          </span>
          <span className="leading-tight">
            <span className="font-display block text-[17px] font-black tracking-[0.22em] text-white">SLEIGH<span className="text-cyan text-glow">PROOF</span></span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.3em] text-frost/50">orbital court for autonomous code</span>
          </span>
        </Link>
        <nav className="flex items-center">{tab('/', 'Command', '01')}{tab('/shop', 'Toy Shop', '02')}{tab('/ledger', 'Ledger', '03')}</nav>
        <div className="ml-auto hidden items-center gap-4 lg:flex">
          {lights.map((l) => (
            <span key={l.id} title={l.detail} className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-frost/70">
              <span className={`h-1.5 w-1.5 rounded-full ${dot(l.status)}`} />{l.label}
            </span>
          ))}
          <span className="border-l border-cyan/20 pl-4 font-mono text-[11px] tabular-nums text-cyan text-glow">UTC {clock}</span>
        </div>
      </div>
      {hosted && (
        <div className="border-t border-cyan/15 bg-cyan/[0.06] px-6 py-1.5 text-center font-mono text-[11px] tracking-wide text-cyan">
          ◉ HOSTED SHOWCASE — replays real recorded trials (open a trial → ⏪ Replay). Live Factory Droid trials run on the factory floor: clone the repo → <code>npm run dev</code>.
        </div>
      )}
    </header>
  );
}
