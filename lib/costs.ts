import { admin } from './supabase/admin';

export type Line = { key: number; qty: number };
type CostRow = { woo_id: number; cost: number; effective_from: string };

const n = (v: unknown) => Number(v ?? 0) || 0;

/** Costs for the given product keys, oldest first, plus each key's parent (a variant falls back to its product's cost). */
async function load(keys: number[]) {
  const uniq = [...new Set(keys.filter(Boolean))];
  const db = admin();
  const { data: prods } = uniq.length ? await db.from('products').select('woo_id,parent_id').in('woo_id', uniq) : { data: [] as any[] };
  const parent = new Map<number, number>();
  (prods ?? []).forEach((p: any) => { if (p.parent_id) parent.set(Number(p.woo_id), Number(p.parent_id)); });
  const all = [...new Set([...uniq, ...parent.values()])];
  const { data: rows } = all.length
    ? await db.from('product_costs').select('woo_id,cost,effective_from').in('woo_id', all).order('effective_from')
    : { data: [] as any[] };
  const by = new Map<number, CostRow[]>();
  (rows ?? []).forEach((r: any) => { const k = Number(r.woo_id); by.set(k, [...(by.get(k) ?? []), { woo_id: k, cost: n(r.cost), effective_from: String(r.effective_from).slice(0, 10) }]); });
  return { by, parent };
}

function costAt(ctx: Awaited<ReturnType<typeof load>>, key: number, date: string): number | null {
  const pick = (k: number) => { let hit: CostRow | null = null; for (const r of ctx.by.get(k) ?? []) if (r.effective_from <= date) hit = r; return hit ? hit.cost : null; };
  const own = pick(key);
  if (own !== null) return own;
  const p = ctx.parent.get(key);
  return p ? pick(p) : null;
}

/** Cost of an order as of its date. `known` is true only when every line has a cost. */
export async function resolveCost(lines: Line[], date: string) {
  const [r] = await resolveMany([{ lines, date }]);
  return r;
}
export async function resolveMany(orders: { lines: Line[]; date: string }[]) {
  const ctx = await load(orders.flatMap((o) => o.lines.map((l) => l.key)));
  return orders.map((o) => {
    if (!o.lines.length) return { cost: 0, known: false };
    let total = 0, known = true;
    for (const l of o.lines) { const c = costAt(ctx, l.key, o.date); if (c === null) { known = false; break; } total += c * Math.max(1, l.qty); }
    return known ? { cost: Math.round(total * 100) / 100, known: true } : { cost: 0, known: false };
  });
}

/** Current cost (as of `date`) for a list of products, for showing in tables and the sale form. */
export async function currentCosts(keys: number[], date: string) {
  const ctx = await load(keys);
  const out = new Map<number, number | null>();
  keys.forEach((k) => out.set(k, costAt(ctx, k, date)));
  return out;
}

/** After costs change: fills in orders that had no cost yet and are dated on or after `from`. Existing costs are never touched. */
export async function backfillUnknown(from: string) {
  const db = admin();
  const { data } = await db.from('orders').select('id,order_date,woo_lines').eq('cost_known', false).gte('order_date', from).not('woo_lines', 'is', null).limit(1000);
  const list = (data ?? []).filter((o: any) => Array.isArray(o.woo_lines) && o.woo_lines.length);
  if (!list.length) return 0;
  const res = await resolveMany(list.map((o: any) => ({ lines: o.woo_lines as Line[], date: String(o.order_date).slice(0, 10) })));
  let filled = 0;
  for (let i = 0; i < list.length; i++) {
    if (!res[i].known) continue;
    await db.from('orders').update({ cost: res[i].cost, cost_known: true }).eq('id', list[i].id).eq('cost_known', false);
    filled++;
  }
  return filled;
}
