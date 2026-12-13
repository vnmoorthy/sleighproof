'use client';
import { use } from 'react';
import Nav from '@/components/Nav';
import ReceiptView from '@/components/ReceiptView';
import { useBoard } from '@/components/hooks';
export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { snap } = useBoard();
  const r = snap?.receipts.find((x) => x.id === id);
  return (<><Nav /><main className="grid flex-1 place-items-center p-8">{r ? <ReceiptView receipt={r} /> : <p className="text-frost/60">{snap ? 'Receipt not found.' : 'Loading…'}</p>}</main></>);
}
