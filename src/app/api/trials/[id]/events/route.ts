import { bus, getTrial, state } from '@/lib/store';
import type { TrialEvent } from '@/lib/types';
export const runtime = 'nodejs';
// SSE: full event log, then live tail. ?replay=1 re-streams a past trial with its original timing (gaps capped).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const replay = new URL(req.url).searchParams.get('replay') === '1';
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (d: unknown) => { try { ctrl.enqueue(enc.encode(`data: ${JSON.stringify(d)}\n\n`)); } catch {} };
      const trial = getTrial(id);
      if (!trial) { send({ type: 'missing' }); ctrl.close(); return; }
      const past: TrialEvent[] = state().events[id] || [];
      if (replay) {
        send({ type: 'replay.start' });
        for (let i = 0; i < past.length; i++) {
          if (req.signal.aborted) return;
          const gap = i ? Math.min(2200, Math.max(60, past[i].ts - past[i - 1].ts)) : 0;
          await new Promise((r) => setTimeout(r, gap));
          send({ type: 'event', ev: past[i] });
        }
        send({ type: 'replay.end' });
        ctrl.close();
        return;
      }
      for (const ev of past) send({ type: 'event', ev });
      const on = (ev: TrialEvent) => send({ type: 'event', ev });
      bus().on(`trial:${id}`, on);
      const ka = setInterval(() => send({ type: 'ping' }), 15000);
      cleanup = () => { bus().off(`trial:${id}`, on); clearInterval(ka); };
      req.signal.addEventListener('abort', cleanup);
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' } });
}
