'use client';
import { useEffect, useRef } from 'react';
export default function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    let w = (c.width = innerWidth), h = (c.height = innerHeight);
    const flakes = Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.5 + 0.2, d: Math.random() * 6 }));
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(220,232,255,0.55)';
      for (const f of flakes) {
        f.y += f.s; f.x += Math.sin((f.y + f.d * 50) / 60) * 0.3;
        if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    const onR = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
    addEventListener('resize', onR);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onR); };
  }, []);
  return <canvas ref={ref} className="snow" />;
}
