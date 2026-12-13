import { startTrial } from '@/lib/orchestrator';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const { cardId } = await req.json();
  const t = startTrial(cardId);
  if (!t) return Response.json({ error: 'card not found' }, { status: 404 });
  return Response.json({ trialId: t.id });
}
