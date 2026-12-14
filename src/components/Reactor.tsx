'use client';
import { useEffect, useState } from 'react';

/** The Court Core: a holographic reactor. Uses the Blender render (/core.png) when present, with CSS orbit rings layered on top. */
export default function Reactor({ size = 300, state = 'idle' }: { size?: number; state?: 'idle' | 'busy' | 'nice' | 'naughty' }) {
  const [img, setImg] = useState(false);
  useEffect(() => { const i = new Image(); i.onload = () => setImg(true); i.src = '/core.png'; }, []);
  const col = state === 'nice' ? '#39ff9c' : state === 'naughty' ? '#ff3366' : '#3df5ff';
  return (
    <div className="relative float" style={{ width: size, height: size }}>
      <div className="absolute inset-[18%] rounded-full blur-3xl" style={{ background: col, opacity: 0.18 }} />
      {img && <img src="/core.png" alt="" className="absolute inset-0 h-full w-full object-contain" style={{ filter: `drop-shadow(0 0 30px ${col}66)` }} />}
      {!img && (
        <div className="absolute inset-[28%] rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #ffffff, ${col} 30%, rgba(0,0,0,0.2) 70%)`, boxShadow: `0 0 60px ${col}, inset 0 0 30px rgba(255,255,255,.4)` }} />
      )}
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full spin-slow" style={{ animationDuration: state === 'busy' ? '6s' : '24s' }}>
        <circle cx="100" cy="100" r="92" fill="none" stroke={col} strokeOpacity=".5" strokeWidth=".6" strokeDasharray="2 6" />
        <circle cx="100" cy="100" r="84" fill="none" stroke={col} strokeOpacity=".8" strokeWidth="1" strokeDasharray="60 200" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full spin-rev" style={{ animationDuration: state === 'busy' ? '4s' : '16s' }}>
        <ellipse cx="100" cy="100" rx="96" ry="34" fill="none" stroke="#ff2bd6" strokeOpacity=".55" strokeWidth=".8" transform="rotate(-18 100 100)" />
        <circle cx="196" cy="100" r="2.4" fill="#ff2bd6" transform="rotate(-18 100 100)" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full spin-slow" style={{ animationDuration: '38s' }}>
        <ellipse cx="100" cy="100" rx="98" ry="22" fill="none" stroke="#ffb547" strokeOpacity=".45" strokeWidth=".7" transform="rotate(24 100 100)" />
      </svg>
      {['N', 'E', 'S', 'W'].map((d, i) => (
        <span key={d} className="absolute font-mono text-[9px] text-cyan/50" style={{ left: `${50 + 52 * Math.sin((i * Math.PI) / 2)}%`, top: `${50 - 52 * Math.cos((i * Math.PI) / 2)}%`, transform: 'translate(-50%,-50%)' }}>{['000', '090', '180', '270'][i]}</span>
      ))}
    </div>
  );
}
