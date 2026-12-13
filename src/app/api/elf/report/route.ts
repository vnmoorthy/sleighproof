import crypto from 'node:crypto';
import { state } from '@/lib/store';
import { createCard, startTrial } from '@/lib/orchestrator';
export const runtime = 'nodejs';
// Elf on the Shelf: production error intake -> auto-filed Board card -> (autopilot) trial
export async function POST(req: Request) {
  const { error = 'Unknown error', stack = '', context = {} } = await req.json();
  const hash = crypto.createHash('sha1').update(String(error).replace(/\d+/g, '#')).digest('hex').slice(0, 10);
  const s = state();
  const open = s.cards.find((c) => c.errorHash === hash && !['shipped'].includes(c.lane));
  if (open) return Response.json({ deduped: true, card: open });
  const card = createCard({
    title: `Checkout crash: ${String(error).slice(0, 90)}`,
    body: `Filed automatically by Elf on the Shelf from production.\n\nError: ${error}\nStack:\n${stack}\n\nRepro context: ${JSON.stringify(context)}`,
    source: 'elf',
    errorHash: hash,
    labels: ['bug', 'production', 'checkout'],
  });
  const trial = s.autopilot ? startTrial(card.id) : null;
  return Response.json({ card, trialId: trial?.id });
}
