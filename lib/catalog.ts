import { admin } from './supabase/admin';
import { wooConfigured } from './woo';

const clean = (s: unknown) => String(s ?? '').replace(/&amp;/g, '&').replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&#8212;/g, '—').replace(/&quot;/g, '"');
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : null; };

/** Reads every product and variant from the website into the `products` table. Returns how many were saved. */
export async function syncCatalog(): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  if (!wooConfigured()) return { ok: false, error: 'WC_KEY / WC_SECRET not set' };
  const base = (process.env.WC_URL || 'https://clickmart.lk').replace(/\/$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${process.env.WC_KEY}:${process.env.WC_SECRET}`).toString('base64')}`, Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; CMDesk/1.0)' };
  const started = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];
  const variable: { id: number; name: string }[] = [];
  const fields = 'id,name,sku,price,type,permalink,images,status';
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(`${base}/wp-json/wc/v3/products?per_page=100&page=${page}&status=publish&_fields=${fields}`, { headers, cache: 'no-store' });
    if (!res.ok) return { ok: false, error: `WooCommerce answered ${res.status}` };
    const list = (await res.json()) as any[];
    for (const p of list) {
      rows.push({ woo_id: p.id, parent_id: null, name: clean(p.name), sku: p.sku || null, type: p.type, price: num(p.price), permalink: p.permalink, image: p.images?.[0]?.src ?? null, active: true, synced_at: started });
      if (p.type === 'variable') variable.push({ id: p.id, name: clean(p.name) });
    }
    if (list.length < 100) break;
  }
  // Variants, a few products at a time.
  for (let i = 0; i < variable.length; i += 5) {
    await Promise.all(variable.slice(i, i + 5).map(async (v) => {
      const res = await fetch(`${base}/wp-json/wc/v3/products/${v.id}/variations?per_page=100&_fields=id,sku,price,permalink,image,attributes,status`, { headers, cache: 'no-store' });
      if (!res.ok) return;
      for (const x of (await res.json()) as any[]) {
        const label = (x.attributes || []).map((a: any) => clean(a.option)).filter(Boolean).join(' / ');
        rows.push({ woo_id: x.id, parent_id: v.id, name: `${v.name}${label ? ' – ' + label : ''}`, sku: x.sku || null, type: 'variation', price: num(x.price), permalink: x.permalink, image: x.image?.src ?? null, active: x.status !== 'private', synced_at: started });
      }
    }));
  }
  const db = admin();
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from('products').upsert(rows.slice(i, i + 200), { onConflict: 'woo_id' });
    if (error) return { ok: false, error: error.message };
  }
  await db.from('products').update({ active: false }).lt('synced_at', started); // gone from the website
  return { ok: true, count: rows.length };
}
