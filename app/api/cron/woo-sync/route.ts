import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { syncWooOrder } from '@/lib/wooSync';
import { wooConfigured } from '@/lib/woo';
import { syncCatalog } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Daily catch-up: re-reads recent website orders so nothing is missed if a webhook was lost.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  const fromVercel = (req.headers.get('user-agent') || '').startsWith('vercel-cron');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercel) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!wooConfigured()) return NextResponse.json({ error: 'WC_KEY / WC_SECRET not set' }, { status: 503 });

  const base = (process.env.WC_URL || 'https://clickmart.lk').replace(/\/$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${process.env.WC_KEY}:${process.env.WC_SECRET}`).toString('base64')}`, Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; CMDesk/1.0)' };
  const since = new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 19);
  let synced = 0, failed = 0;
  for (let page = 1; page <= 5; page++) {
    const res = await fetch(`${base}/wp-json/wc/v3/orders?per_page=100&page=${page}&modified_after=${since}&status=any&orderby=modified`, { headers, cache: 'no-store' });
    if (!res.ok) return NextResponse.json({ error: `WooCommerce answered ${res.status}`, synced }, { status: 502 });
    const list = (await res.json()) as any[];
    for (const o of list) { const r = await syncWooOrder(o); r.ok ? synced++ : failed++; }
    if (list.length < 100) break;
  }
  const catalog = await syncCatalog();
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true, synced, failed, products: catalog.ok ? catalog.count : catalog.error });
}
