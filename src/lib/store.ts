import 'server-only';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Card, LiveVersion, Receipt, Trial, TrialEvent } from './types';

const IS_VERCEL = !!process.env.VERCEL;
export const DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), 'nos-data') : path.join(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const SEED_FILE = path.join(process.cwd(), 'data', 'seed.json');
export const TOYSHOP_DIR = path.join(process.cwd(), 'toyshop');

interface State {
  cards: Card[];
  trials: Trial[];
  events: Record<string, TrialEvent[]>;
  receipts: Receipt[];
  live: LiveVersion[];
  liveIndex: number; // index into live[] currently serving
  autopilot: boolean;
}

interface G {
  __nos?: { state: State; bus: EventEmitter; saveTimer?: NodeJS.Timeout };
}
const g = globalThis as unknown as G;

function freshState(): State {
  const code = fs.readFileSync(path.join(TOYSHOP_DIR, 'cart.mjs'), 'utf8');
  return {
    cards: [],
    trials: [],
    events: {},
    receipts: [],
    live: [{ version: 1, code, shippedAt: Date.now(), note: 'Initial release (contains the bug)' }],
    liveIndex: 0,
    autopilot: true,
  };
}

function load(): State {
  for (const f of [STATE_FILE, SEED_FILE]) {
    try {
      if (fs.existsSync(f)) {
        const s = JSON.parse(fs.readFileSync(f, 'utf8')) as State;
        if (s && Array.isArray(s.cards)) return s;
      }
    } catch {
      /* ignore corrupt */
    }
  }
  return freshState();
}

function root() {
  if (!g.__nos) {
    const bus = new EventEmitter();
    bus.setMaxListeners(500);
    g.__nos = { state: load(), bus };
  }
  return g.__nos;
}

export function state(): State {
  return root().state;
}
export function bus(): EventEmitter {
  return root().bus;
}

export function save() {
  const r = root();
  if (r.saveTimer) clearTimeout(r.saveTimer);
  r.saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STATE_FILE, JSON.stringify(r.state));
    } catch (e) {
      console.error('save failed', e);
    }
  }, 150);
}

export function resetState() {
  root().state = freshState();
  save();
  bus().emit('board', { type: 'reset' });
}

export function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export function emit(trialId: string, actor: TrialEvent['actor'], type: string, data: Record<string, unknown> = {}) {
  const s = state();
  const list = (s.events[trialId] ||= []);
  const ev: TrialEvent = { seq: list.length, ts: Date.now(), trialId, type, actor, data };
  list.push(ev);
  save();
  bus().emit(`trial:${trialId}`, ev);
  bus().emit('board', { type: 'trial-event', trialId, ev });
  return ev;
}

export function boardChanged(reason: string) {
  save();
  bus().emit('board', { type: 'changed', reason });
}

export function liveVersion(): LiveVersion {
  const s = state();
  return s.live[s.liveIndex];
}

export function getTrial(id: string) {
  return state().trials.find((t) => t.id === id);
}
export function getCard(id: string) {
  return state().cards.find((c) => c.id === id);
}

export function snapshot() {
  const s = state();
  const lv = liveVersion();
  return {
    cards: s.cards,
    trials: s.trials.map(({ patchedCode: _p, diff: _d, ...t }) => t),
    receipts: s.receipts,
    live: { version: lv.version, note: lv.note, shippedAt: lv.shippedAt, trialId: lv.trialId },
    versions: s.live.map((v) => ({ version: v.version, note: v.note, shippedAt: v.shippedAt, trialId: v.trialId })),
    autopilot: s.autopilot,
  };
}
