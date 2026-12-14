'use client';
import { useEffect, useRef } from 'react';

/** Deep-space starfield with parallax drift, slow "data snow" and occasional shooting streaks. */
export default function HoloBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0;
    const resize = () => { w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const stars = Array.from({ length: 220 }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random() * 0.9 + 0.1, t: Math.random() * 6.28 }));
    const flakes = Array.from({ length: 46 }, () => ({ x: Math.random() * w, y: Math.random() * h, s: Math.random() * 0.4 + 0.15, l: Math.random() * 14 + 6, hue: Math.random() < 0.15 ? 'm' : 'c' }));
    let streak: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let raf = 0, t = 0;
    const tick = () => {
      t += 1;
      ctx.clearRect(0, 0, w, h);
      // nebula wash
      const g = ctx.createRadialGradient(w * 0.78, h * 0.08, 0, w * 0.78, h * 0.08, w * 0.6);
      g.addColorStop(0, 'rgba(61,245,255,0.10)'); g.addColorStop(0.5, 'rgba(255,43,214,0.035)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const g2 = ctx.createRadialGradient(w * 0.05, h * 0.95, 0, w * 0.05, h * 0.95, w * 0.5);
      g2.addColorStop(0, 'rgba(255,43,214,0.07)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        s.x -= s.z * 0.06; if (s.x < 0) s.x = w;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(s.t + t * 0.01 * s.z));
        ctx.fillStyle = `rgba(210,235,255,${a * s.z})`;
        ctx.fillRect(s.x, s.y, s.z * 1.6, s.z * 1.6);
      }
      for (const f of flakes) {
        f.y += f.s; if (f.y > h + 20) { f.y = -20; f.x = Math.random() * w; }
        const grd = ctx.createLinearGradient(f.x, f.y - f.l, f.x, f.y);
        const col = f.hue === 'm' ? '255,43,214' : '61,245,255';
        grd.addColorStop(0, `rgba(${col},0)`); grd.addColorStop(1, `rgba(${col},0.55)`);
        ctx.strokeStyle = grd; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x, f.y - f.l); ctx.lineTo(f.x, f.y); ctx.stroke();
      }
      if (!streak && Math.random() < 0.004) streak = { x: Math.random() * w, y: Math.random() * h * 0.4, vx: -9 - Math.random() * 6, vy: 3 + Math.random() * 2, life: 60 };
      if (streak) {
        ctx.strokeStyle = `rgba(191,249,255,${streak.life / 60})`; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(streak.x, streak.y); ctx.lineTo(streak.x - streak.vx * 8, streak.y - streak.vy * 8); ctx.stroke();
        streak.x += streak.vx; streak.y += streak.vy; if (--streak.life <= 0) streak = null;
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className="fx-bg" />;
}
