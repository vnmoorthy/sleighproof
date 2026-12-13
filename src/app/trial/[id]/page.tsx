import Court from '@/components/Court';
export default async function TrialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ replay?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  return <Court id={id} startReplay={sp.replay === '1'} />;
}
