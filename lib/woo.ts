const BASE = () => (process.env.WC_URL || 'https://clickmart.lk').replace(/\/$/, '');

export type WooProduct = { id: number; name: string; permalink: string; price: number; image: string | null };

const UA = 'Mozilla/5.0 (compatible; CMDesk/1.0; +https://desk.clickmart.lk)';
const clean = (s: unknown) => String(s).replace(/&amp;/g, '&').replace(/&#8217;/g, '’').replace(/&#8211;/g, '–');

export async function searchProducts(q: string): Promise<{ items: WooProduct[]; debug: string }> {
  const debug: string[] = [];
  const base = BASE();
  // 1) Public Store API
  try {
    const res = await fetch(`${base}/wp-json/wc/store/v1/products?per_page=8&search=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA, Accept: 'application/json' }, cache: 'no-store',
    });
    if (res.ok) {
      const list = (await res.json()) as any[];
      return {
        debug: 'store ok',
        items: list.map((p) => {
          const minor = Number(p.prices?.currency_minor_unit ?? 2);
          return { id: p.id, name: clean(p.name), permalink: p.permalink, price: Number(p.prices?.price ?? 0) / Math.pow(10, minor), image: p.images?.[0]?.thumbnail ?? p.images?.[0]?.src ?? null };
        }),
      };
    }
    debug.push(`store ${res.status}`);
  } catch (e: any) { debug.push(`store err ${String(e?.cause?.code || e?.message).slice(0, 40)}`); }
  // 2) Authenticated REST API as a fallback
  if (wooConfigured()) {
    try {
      const auth = Buffer.from(`${process.env.WC_KEY}:${process.env.WC_SECRET}`).toString('base64');
      const res = await fetch(`${base}/wp-json/wc/v3/products?per_page=8&status=publish&search=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Basic ${auth}`, 'User-Agent': UA, Accept: 'application/json' }, cache: 'no-store',
      });
      if (res.ok) {
        const list = (await res.json()) as any[];
        return { debug: 'rest ok', items: list.map((p) => ({ id: p.id, name: clean(p.name), permalink: p.permalink, price: Number(p.price || p.regular_price || 0), image: p.images?.[0]?.src ?? null })) };
      }
      debug.push(`rest ${res.status}`);
    } catch (e: any) { debug.push(`rest err ${String(e?.cause?.code || e?.message).slice(0, 40)}`); }
  }
  return { items: [], debug: debug.join('; ') || 'failed' };
}

export const wooConfigured = () => Boolean(process.env.WC_KEY && process.env.WC_SECRET);

export async function createWooOrder(o: {
  productId: number | null; name: string; price: number; delivery: number; fee?: number; method: string;
  customer: string | null; phone: string | null; email?: string | null; invoice: string; note: string | null;
}): Promise<{ ok: true; id: number; number: string; account: 'created' | 'existing' | 'none' } | { ok: false; error: string }> {
  if (!wooConfigured()) return { ok: false, error: 'not configured' };
  const auth = Buffer.from(`${process.env.WC_KEY}:${process.env.WC_SECRET}`).toString('base64');
  const headers = { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' };
  // Find or create the customer's website account so the order is attached to it.
  let customerId = 0;
  let account: 'created' | 'existing' | 'none' = 'none';
  // No customer email: attach the order to a shared default account instead.
  const usingDefault = !(o.email || '').trim();
  const email = ((o.email || '').trim() || process.env.WC_DEFAULT_EMAIL || 'shop@clickmart.lk').toLowerCase();
  {
    try {
      const found = await fetch(`${BASE()}/wp-json/wc/v3/customers?email=${encodeURIComponent(email)}`, { headers });
      const list = found.ok ? ((await found.json()) as any[]) : [];
      if (list[0]?.id) { customerId = list[0].id; account = 'existing'; }
      else {
        const [first, ...rest] = (usingDefault ? 'Walk-in Customer' : (o.customer || '')).trim().split(/\s+/);
        const made = await fetch(`${BASE()}/wp-json/wc/v3/customers`, {
          method: 'POST', headers,
          body: JSON.stringify({ email, first_name: first || 'Customer', last_name: rest.join(' '), billing: { first_name: first || '', last_name: rest.join(' '), email, phone: o.phone || '' } }),
        });
        const mj = await made.json();
        if (made.ok && mj?.id) { customerId = mj.id; account = 'created'; }
      }
    } catch { /* fall back to a guest order below */ }
  }
  const body = {
    status: process.env.WC_ORDER_STATUS || 'processing',
    set_paid: true,
    ...(customerId ? { customer_id: customerId } : {}),
    payment_method: o.method.toLowerCase().replace(/\s+/g, '_'),
    payment_method_title: o.method,
    billing: { first_name: o.customer || 'Walk-in customer', phone: o.phone || '', ...(email ? { email } : {}) },
    customer_note: o.note || '',
    line_items: [o.productId
      ? { product_id: o.productId, quantity: 1, subtotal: o.price.toFixed(2), total: o.price.toFixed(2) }
      : { name: o.name, quantity: 1, subtotal: o.price.toFixed(2), total: o.price.toFixed(2) }],
    fee_lines: (o.fee ?? 0) > 0 ? [{ name: `${o.method} fee`, total: (o.fee as number).toFixed(2), tax_status: 'none' }] : [],
    shipping_lines: o.delivery > 0 ? [{ method_id: 'flat_rate', method_title: 'Delivery & packing', total: o.delivery.toFixed(2) }] : [],
    meta_data: [{ key: '_desk_invoice', value: o.invoice }, { key: '_created_via_desk', value: 'yes' }],
  };
  try {
    const res = await fetch(`${BASE()}/wp-json/wc/v3/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!res.ok) return { ok: false, error: j?.message || `HTTP ${res.status}` };
    return { ok: true, id: j.id, number: String(j.number || j.id), account };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'network error' };
  }
}

export type WooStatus = { slug: string; name: string };
const STANDARD: WooStatus[] = [
  { slug: 'pending', name: 'Pending payment' }, { slug: 'processing', name: 'Processing' }, { slug: 'on-hold', name: 'On hold' },
  { slug: 'completed', name: 'Completed' }, { slug: 'cancelled', name: 'Cancelled' }, { slug: 'refunded', name: 'Refunded' }, { slug: 'failed', name: 'Failed' },
];
const authHeaders = () => ({ Authorization: `Basic ${Buffer.from(`${process.env.WC_KEY}:${process.env.WC_SECRET}`).toString('base64')}`, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA });

/** Order statuses registered on the website, including custom ones such as "At Courier". */
export async function getWooStatuses(): Promise<WooStatus[]> {
  if (!wooConfigured()) return STANDARD;
  try {
    const res = await fetch(`${BASE()}/wp-json/wc/v3/reports/orders/totals`, { headers: authHeaders(), next: { revalidate: 600 } });
    if (!res.ok) return STANDARD;
    const list = ((await res.json()) as any[]).map((s) => ({ slug: String(s.slug).replace(/^wc-/, ''), name: String(s.name) }));
    return list.length ? list : STANDARD;
  } catch { return STANDARD; }
}

export async function setWooOrderStatus(wooId: number, status: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!wooConfigured()) return { ok: false, error: 'WC_KEY / WC_SECRET not set' };
  try {
    const res = await fetch(`${BASE()}/wp-json/wc/v3/orders/${wooId}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status }) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); return { ok: false, error: j?.message || `HTTP ${res.status}` }; }
    return { ok: true };
  } catch (e: any) { return { ok: false, error: e?.message || 'network error' }; }
}
