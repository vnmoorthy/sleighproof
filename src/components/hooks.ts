'use client';
import { useEffect, useState } from 'react';
import type { Card, Receipt, Trial, TrialEvent } from '@/lib/types';

export interface Snapshot {
  cards: Card[];
  trials: Omit<Trial, 'patchedCode' | 'diff'>[];
  receipts: Receipt[];
  live: { version: number; note: string; shippedAt: number; trialId?: string };
  versions: { version: number; note: string; shippedAt: number; trialId?: string }[];
  autopilot: boolean;
}

export function useBoard() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [lastEvent, setLastEvent] = useState<TrialEvent | null>(null);
  useEffect(() => {
    let es: EventSource | null = null;
    let stop = false;
    const connect = () => {
      es = new EventSource('/api/board/stream');
      es.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.type === 'snapshot') setSnap(d.snapshot);
        if (d.type === 'event') setLastEvent(d.ev);
      };
      es.onerror = () => { es?.close(); if (!stop) setTimeout(connect, 1500); };
    };
    connect();
    return () => { stop = true; es?.close(); };
  }, []);
  return { snap, lastEvent };
}

export function useTrialEvents(id: string, replayKey: number) {
  const [events, setEvents] = useState<TrialEvent[]>([]);
  const [replaying, setReplaying] = useState(false);
  useEffect(() => {
    setEvents([]);
    const replay = replayKey > 0;
    setReplaying(replay);
    const es = new EventSource(`/api/trials/${id}/events${replay ? '?replay=1' : ''}`);
    es.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.type === 'event') setEvents((prev) => (prev.some((e) => e.seq === d.ev.seq) ? prev : [...prev, d.ev]));
      if (d.type === 'replay.end') { setReplaying(false); es.close(); }
    };
    return () => es.close();
  }, [id, replayKey]);
  return { events, replaying };
}

export async function post(url: string, body?: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json();
}

export function ago(ts: number) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}
