import { createCard, startTrial } from '@/lib/orchestrator';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const { title, body = '', start = true } = await req.json();
  if (!title) return Response.json({ error: 'title required' }, { status: 400 });
  const card = createCard({ title, body, source: 'human', labels: ['backlog'] });
  const trial = start ? startTrial(card.id) : null;
  return Response.json({ card, trialId: trial?.id });
}
