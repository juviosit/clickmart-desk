const BASE = () => (process.env.WC_URL || 'https://clickmart.lk').replace(/\/$/, '');

export type WooProduct = { id: number; name: string; permalink: string; price: number; image: string | null };

export async function searchProducts(q: string): Promise<WooProduct[]> {
  const url = `${BASE()}/wp-json/wc/store/v1/products?per_page=8&search=${encodeURIComponent(q)}`;
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) return [];
  const list = (await res.json()) as any[];
  return list.map((p) => {
    const minor = Number(p.prices?.currency_minor_unit ?? 2);
    return {
      id: p.id,
      name: String(p.name).replace(/&amp;/g, '&').replace(/&#8217;/g, '’'),
      permalink: p.permalink,
      price: Number(p.prices?.price ?? 0) / Math.pow(10, minor),
      image: p.images?.[0]?.thumbnail ?? p.images?.[0]?.src ?? null,
    };
  });
}

export const wooConfigured = () => Boolean(process.env.WC_KEY && process.env.WC_SECRET);

export async function createWooOrder(o: {
  productId: number | null; name: string; price: number; delivery: number; method: string;
  customer: string | null; phone: string | null; email?: string | null; invoice: string; note: string | null;
}): Promise<{ ok: true; id: number; account: 'created' | 'existing' | 'none' } | { ok: false; error: string }> {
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
    return { ok: true, id: j.id, account };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'network error' };
  }
}
