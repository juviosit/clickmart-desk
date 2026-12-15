import { admin } from '@/lib/supabase/admin';
import { resolveCost, type Line } from '@/lib/costs';

const n = (v: unknown) => Number(v ?? 0) || 0;
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

export function wooMethod(o: any): string {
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

/** Creates or updates the portal row for one WooCommerce order. Used by the webhook and the daily catch-up. */
export async function syncWooOrder(o: any, topic = ''): Promise<{ ok: boolean; error?: string; desk?: boolean }> {
  if (!o?.id) return { ok: true };
  const status = topic === 'order.deleted' ? 'trash' : String(o.status || '');
  const db = admin();
  const { data: existing } = await db.from('orders').select('id,cost_known').eq('woo_order_id', o.id).maybeSingle();
  const fromDesk = (o.meta_data || []).some((m: any) => m.key === '_created_via_desk');

  // Orders we created ourselves already have a row: only follow their status.
  if (fromDesk) {
    if (existing) await db.from('orders').update({ woo_status: status }).eq('id', existing.id);
    return { ok: true, desk: true };
  }

  const items = (o.line_items || []) as any[];
  const itemsTotal = r2(items.reduce((s, l) => s + n(l.total), 0));
  const feeTotal = r2((o.fee_lines || []).reduce((s: number, f: any) => s + n(f.total), 0));
  const refunded = r2(Math.abs((o.refunds || []).reduce((s: number, r: any) => s + n(r.total), 0)));
  const partial = refunded > 0 && status !== 'refunded';
  const price = r2(Math.max(0, itemsTotal - (partial ? refunded : 0)));
  const lines: Line[] = items.map((l) => ({ key: Number(l.variation_id) || Number(l.product_id), qty: n(l.quantity) || 1 })).filter((l) => l.key);
  const row: Record<string, unknown> = {
    order_ref: String(o.number || o.id),
    order_date: String(o.date_created || new Date().toISOString()).slice(0, 10),
    product_name: items.map((l) => (n(l.quantity) > 1 ? `${l.name} ×${l.quantity}` : l.name)).join(', ').slice(0, 300) || 'Website order',
    woo_product_id: lines[0]?.key || items[0]?.product_id || null,
    payment_method: wooMethod(o),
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

  // Cost comes from the product cost table, as of the order date. A cost that was typed in by hand is never replaced.
  let cost = { cost: 0, known: false };
  if (!existing || !existing.cost_known) { try { cost = await resolveCost(lines, String(row.order_date)); } catch { /* cost tables not set up yet */ } }
  const withCost = { ...row, woo_lines: lines, ...(cost.known ? { cost: cost.cost, cost_known: true } : {}) };

  if (existing) {
    let { error } = await db.from('orders').update(withCost).eq('id', existing.id); // keeps cost, ref and cost_known unless the cost table fills them in
    if (error) ({ error } = await db.from('orders').update(row).eq('id', existing.id)); // older database without woo_lines
    if (error) return { ok: false, error: error.message };
  } else {
    const fresh = { woo_order_id: o.id, source: 'woo', cost: 0, cost_known: false };
    let { error } = await db.from('orders').insert({ ...fresh, ...withCost });
    if (error && !String(error.message).includes('duplicate')) ({ error } = await db.from('orders').insert({ ...fresh, ...row }));
    if (error && !String(error.message).includes('duplicate')) return { ok: false, error: error.message };
  }
  return { ok: true };
}
