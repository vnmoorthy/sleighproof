import { boardChanged, state } from '@/lib/store';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const { on } = await req.json();
  state().autopilot = !!on;
  boardChanged('autopilot');
  return Response.json({ autopilot: state().autopilot });
}
