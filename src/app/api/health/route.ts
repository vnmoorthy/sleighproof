import { connection } from 'next/server';
import { droidAvailable } from '@/lib/droid';
import { llmAvailable } from '@/lib/llm';
export const runtime = 'nodejs';
export async function GET() {
  await connection();
  if (process.env.VERCEL) {
    return Response.json({ hosted: true, lights: [
      { id: 'droid', label: 'Factory Droid', status: 'replay', detail: 'recorded real droid exec runs' },
      { id: 'claude', label: 'Claude court', status: 'replay', detail: 'recorded Prosecutor / Defender / Judge' },
      { id: 'sandbox', label: 'Sandbox', status: 'replay', detail: 'recorded sandbox runs' },
      { id: 'board', label: 'North Pole Board', status: 'live', detail: 'live SSE board' },
      { id: 'ship', label: 'Toy Shop', status: 'live', detail: 'live checkout (break it!)' },
      { id: 'vercel', label: 'Vercel', status: 'live', detail: 'deployed on Vercel' },
    ] });
  }
  const droid = droidAvailable();
  return Response.json({
    hosted: !!process.env.VERCEL,
    lights: [
      { id: 'droid', label: 'Factory Droid', status: droid ? 'live' : 'fallback', detail: droid ? 'droid exec · stream-json' : 'CLI/key missing → Claude fallback patcher' },
      { id: 'claude', label: 'Claude court', status: llmAvailable() ? 'live' : 'off', detail: 'Prosecutor · Defender · Judge' },
      { id: 'sandbox', label: 'Sandbox', status: 'live', detail: 'isolated git workspace per trial (Vercel Sandbox adapter-ready)' },
      { id: 'board', label: 'North Pole Board', status: 'live', detail: 'Board adapter · SSE' },
      { id: 'ship', label: 'Ship + Receipt', status: 'live', detail: 'versioned live swap · rollback' },
      { id: 'vercel', label: 'Vercel', status: process.env.VERCEL ? 'live' : 'fallback', detail: process.env.VERCEL ? 'running on Vercel' : 'local factory floor' },
    ],
  });
}
