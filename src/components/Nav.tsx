'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Light { id: string; label: string; status: 'live' | 'fallback' | 'off' | 'replay'; detail: string }

export default function Nav() {
  const p = usePathname();
  const [lights, setLights] = useState<Light[]>([]);
  const [hosted, setHosted] = useState(false);
  useEffect(() => { fetch('/api/health').then((r) => r.json()).then((d) => { setLights(d.lights); setHosted(!!d.hosted); }).catch(() => {}); }, []);
  const tab = (href: string, label: string) => (
    <Link href={href} className={`rounded-full px-3 py-1.5 text-sm transition ${p === href || (href !== '/' && p.startsWith(href)) ? 'bg-white/10 text-white' : 'text-frost/70 hover:text-white'}`}>{label}</Link>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-night/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center gap-6 px-6 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold to-naughty text-lg shadow-lg">⚖️</span>
          <span className="leading-tight">
            <span className="font-display block text-lg font-bold">Naughty <span className="text-gold">or</span> Ship</span>
            <span className="block text-[10px] uppercase tracking-[0.2em] text-frost/50">the courtroom for autonomous code</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1">{tab('/', 'Board')}{tab('/shop', 'Toy Shop')}{tab('/ledger', 'Ledger')}</nav>
        <div className="ml-auto flex items-center gap-3">
          {lights.map((l) => (
            <span key={l.id} title={l.detail} className="flex items-center gap-1.5 text-[11px] text-frost/70">
              <span className={`h-2 w-2 rounded-full ${l.status === 'live' ? 'bg-nice shadow-[0_0_8px_#2ee59d]' : l.status === 'fallback' ? 'bg-gold shadow-[0_0_8px_#f5c451]' : l.status === 'replay' ? 'bg-frost shadow-[0_0_8px_#a9c7ff]' : 'bg-naughty'}`} />
              {l.label}
            </span>
          ))}
        </div>
      </div>
      {hosted && (
        <div className="border-t border-gold/20 bg-gold/10 px-6 py-1.5 text-center text-[12px] text-gold">
          Hosted showcase: replays real recorded trials (open any trial → ⏪ Replay). Live Factory Droid trials run on the factory floor — clone the repo and <code>npm run dev</code>.
        </div>
      )}
    </header>
  );
}
