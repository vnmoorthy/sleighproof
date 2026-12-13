import { connection } from 'next/server';
import { snapshot } from '@/lib/store';
export const runtime = 'nodejs';
export async function GET() {
  await connection();
  return Response.json(snapshot());
}
