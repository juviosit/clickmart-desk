import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const n = (v: unknown) => Number(v ?? 0) || 0;
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

function method(o: any): string {
  const id = String(o.payment_method || '').toLowerCase();
  const t = String(o.payment_method_title || '').toLowerCase();
  const h = `${id} ${t}`;
  if (h.includes('koko')) return 'Koko';
  if (h.includes('onepay')) return 'OnePay';
  if (h.includes('payhere')) return 'PayHere';
  if (h.includes('bacs') || h.includes('bank')) return 'Bank Transfer';
  if (id === 'cod' || h.includes('cash on delivery')) return 'COD';
  return String(o.payment_method_title || o.payment_method || 'Website').slice(0, 40);
}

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
  try { o = JSON.parse(raw); } catch { return NextResponse.json({ ok: true, ping: true }); } // WooCommerce's test ping
  if (!o?.id) return NextResponse.json({ ok: true, ignored: true });

  const topic = req.headers.get('x-wc-webhook-topic') || '';
  const status = topic === 'order.deleted' ? 'trash' : String(o.status || '');
  const db = admin();
  const { data: existing } = await db.from('orders').select('id').eq('woo_order_id', o.id).maybeSingle();
  const fromDesk = (o.meta_data || []).some((m: any) => m.key === '_created_via_desk');

  // Orders we created ourselves already have a row: only follow their status.
  if (fromDesk) {
    if (existing) await db.from('orders').update({ woo_status: status }).eq('id', existing.id);
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, desk: true });
  }

  const items = (o.line_items || []) as any[];
  const itemsTotal = r2(items.reduce((s, l) => s + n(l.total), 0));
  const feeTotal = r2((o.fee_lines || []).reduce((s: number, f: any) => s + n(f.total), 0));
  const refunded = r2(Math.abs((o.refunds || []).reduce((s: number, r: any) => s + n(r.total), 0)));
  const partial = refunded > 0 && status !== 'refunded';
  const price = r2(Math.max(0, itemsTotal - (partial ? refunded : 0)));
  const row: Record<string, unknown> = {
    order_ref: String(o.number || o.id),
    order_date: String(o.date_created || new Date().toISOString()).slice(0, 10),
    product_name: items.map((l) => (n(l.quantity) > 1 ? `${l.name} ×${l.quantity}` : l.name)).join(', ').slice(0, 300) || 'Website order',
    woo_product_id: items[0]?.product_id || null,
    payment_method: method(o),
    selling_price: price,
    fee_rate: itemsTotal > 0 ? r2((feeTotal / itemsTotal) * 100) : 0,
    delivery_charge: r2(n(o.shipping_total)),
    invoice_amount: r2(n(o.total) - (partial ? refunded : 0)),
    customer_name: [o.billing?.first_name, o.billing?.last_name].filter(Boolean).join(' ') || null,
    customer_phone: o.billing?.phone || null,
    customer_email: o.billing?.email ? String(o.billing.email).toLowerCase() : null,
    notes: o.customer_note || null,
    woo_status: status,
  };

  if (existing) {
    await db.from('orders').update(row).eq('id', existing.id); // keeps cost, ref and cost_known
  } else {
    const { error } = await db.from('orders').insert({ ...row, woo_order_id: o.id, source: 'woo', cost: 0, cost_known: false });
    if (error && !String(error.message).includes('duplicate')) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
