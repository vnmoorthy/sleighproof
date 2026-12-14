'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const LINES = [
  'NPOC // NORTH POLE ORBITAL COURT',
  'linking factory droid uplink ........ OK',
  'arming prosecutor / defender / judge  OK',
  'sandbox lattice x3 ................... OK',
  'deterministic gate ................... ARMED',
  'COURT IS IN SESSION',
];

export default function BootSequence() {
  const [show, setShow] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (sessionStorage.getItem('npoc-booted') || new URLSearchParams(location.search).has('noboot')) return;
    sessionStorage.setItem('npoc-booted', '1');
    setShow(true);
    const iv = setInterval(() => setN((x) => x + 1), 210);
    const to = setTimeout(() => { clearInterval(iv); setShow(false); }, 2100);
    return () => { clearInterval(iv); clearTimeout(to); };
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-night" exit={{ opacity: 0, scale: 1.04, filter: 'blur(8px)' }} transition={{ duration: 0.5 }}>
          <div className="w-[min(560px,90vw)] font-mono text-[13px]">
            <div className="mb-6 flex items-center gap-3">
              <span className="relative grid h-10 w-10 place-items-center">
                <span className="absolute inset-0 rounded-full border border-cyan/60 spin-slow" style={{ borderTopColor: 'transparent' }} />
                <span className="absolute inset-1.5 rounded-full border border-magenta/60 spin-rev" style={{ borderBottomColor: 'transparent' }} />
                <span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_12px_#3df5ff]" />
              </span>
              <span className="font-display text-2xl font-black tracking-[0.3em] holo-text">SLEIGHPROOF</span>
            </div>
            {LINES.slice(0, n).map((l, i) => (
              <motion.div key={l} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className={i === LINES.length - 1 ? 'mt-3 text-nice text-glow' : 'text-cyan/80'}>
                <span className="text-frost/40">[{String(i).padStart(2, '0')}]</span> {l}
              </motion.div>
            ))}
            <div className="mt-5 h-[2px] w-full overflow-hidden bg-cyan/10"><motion.div className="h-full bg-cyan shadow-[0_0_10px_#3df5ff]" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.9, ease: 'easeInOut' }} /></div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
