import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';

// Serves one reference photo: `?img=<photo id>` (current) or `?id=<expense id>` (older single photo).
export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new NextResponse('Forbidden', { status: 403 });
  const sp = new URL(req.url).searchParams;
  const db = admin();
  let image: string | null = null, owner: string | null = null;
  const img = sp.get('img');
  if (img) {
    const { data: im } = await db.from('expense_images').select('image,expense_id').eq('id', img).maybeSingle();
    if (im) {
      image = im.image;
      const { data: ex } = await db.from('expenses').select('created_by').eq('id', im.expense_id).maybeSingle();
      owner = ex?.created_by ?? null;
    }
  } else {
    const { data } = await db.from('expenses').select('receipt_image,created_by').eq('id', sp.get('id') || '').maybeSingle();
    image = data?.receipt_image ?? null; owner = data?.created_by ?? null;
  }
  if (!image) return new NextResponse('Not found', { status: 404 });
  if (s.profile.role !== 'owner' && owner !== s.user.id) return new NextResponse('Forbidden', { status: 403 });
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(image);
  if (!m) return new NextResponse('Bad image', { status: 500 });
  return new NextResponse(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=3600' } });
}
