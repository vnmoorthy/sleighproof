import { bus, snapshot } from '@/lib/store';
export const runtime = 'nodejs';
export async function GET(req: Request) {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(ctrl) {
      const send = (d: unknown) => { try { ctrl.enqueue(enc.encode(`data: ${JSON.stringify(d)}\n\n`)); } catch {} };
      send({ type: 'snapshot', snapshot: snapshot() });
      let pending: NodeJS.Timeout | null = null;
      const on = (m: { type: string; trialId?: string; ev?: unknown }) => {
        if (m.type === 'trial-event') { send({ type: 'event', trialId: m.trialId, ev: m.ev }); }
        if (pending) return;
        pending = setTimeout(() => { pending = null; send({ type: 'snapshot', snapshot: snapshot() }); }, 120);
      };
      bus().on('board', on);
      const ka = setInterval(() => send({ type: 'ping' }), 15000);
      cleanup = () => { bus().off('board', on); clearInterval(ka); };
      req.signal.addEventListener('abort', cleanup);
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' } });
}
