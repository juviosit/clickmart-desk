import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { syncWooOrder } from '@/lib/wooSync';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const secret = process.env.WC_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get('x-wc-webhook-signature') || '';
  // WooCommerce's connection test ("webhook_id=123") is sent without a signature and carries no data.
  if (!sig && /^webhook_id=\d+$/.test(raw.trim())) return NextResponse.json({ ok: true, ping: true });
  const want = crypto.createHmac('sha256', secret).update(raw).digest('base64');
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: 'bad signature' }, { status: 401 });

  let o: any;
  try { o = JSON.parse(raw); } catch { return NextResponse.json({ ok: true, ping: true }); }
  const res = await syncWooOrder(o, req.headers.get('x-wc-webhook-topic') || '');
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 500 });
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
