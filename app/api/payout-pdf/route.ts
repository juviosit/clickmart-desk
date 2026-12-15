import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { buildPayoutPdf } from '@/lib/pdf';

export async function GET(req: Request) {
  const s = await getSession();
  if (!s || s.profile.role !== 'owner') return new NextResponse('Forbidden', { status: 403 });
  const id = new URL(req.url).searchParams.get('id') || '';
  const { data } = await admin().from('payouts').select('*').eq('id', id).maybeSingle();
  if (!data) return new NextResponse('Not found', { status: 404 });
  const bytes = await buildPayoutPdf(data.snapshot);
  return new NextResponse(Buffer.from(bytes), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="payout-${data.period_from}-to-${data.period_to}.pdf"` },
  });
}
