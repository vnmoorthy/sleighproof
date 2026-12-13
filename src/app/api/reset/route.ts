import { resetState } from '@/lib/store';
export const runtime = 'nodejs';
export async function POST() {
  resetState();
  return Response.json({ ok: true });
}
