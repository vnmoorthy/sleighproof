import { approveHuman } from '@/lib/orchestrator';
export const runtime = 'nodejs';
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await approveHuman(id);
  if (!r) return Response.json({ error: 'not approvable' }, { status: 400 });
  return Response.json({ receipt: r });
}
