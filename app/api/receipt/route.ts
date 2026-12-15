import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new NextResponse('Forbidden', { status: 403 });
  const id = new URL(req.url).searchParams.get('id') || '';
  const { data } = await admin().from('expenses').select('receipt_image,created_by').eq('id', id).maybeSingle();
  if (!data?.receipt_image) return new NextResponse('Not found', { status: 404 });
  if (s.profile.role !== 'owner' && data.created_by !== s.user.id) return new NextResponse('Forbidden', { status: 403 });
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(data.receipt_image);
  if (!m) return new NextResponse('Bad image', { status: 500 });
  return new NextResponse(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=3600' } });
}
