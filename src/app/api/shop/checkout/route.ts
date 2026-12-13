import { runCheckout } from '@/lib/shop';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const { items = [], codes = [] } = await req.json();
  const r = await runCheckout(items, codes);
  return Response.json(r, { status: r.ok ? 200 : 500 });
}
