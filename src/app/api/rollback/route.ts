import { rollback } from '@/lib/orchestrator';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const { version } = await req.json().catch(() => ({}));
  const v = rollback(version);
  if (!v) return Response.json({ error: 'no such version' }, { status: 404 });
  return Response.json({ live: { version: v.version, note: v.note } });
}
