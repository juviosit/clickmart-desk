import { admin } from './supabase/admin';
import { DEFAULT_SETTINGS, isCounted, today, type Expense, type Order, type Settings } from './calc';

export async function getSettings(): Promise<Settings> {
  const { data } = await admin().from('settings').select('*').eq('key', 'app').maybeSingle();
  const v = (data?.value ?? {}) as Partial<Settings>;
  return { ...DEFAULT_SETTINGS, ...v, fees: { ...DEFAULT_SETTINGS.fees, ...(v.fees ?? {}) } };
}

export async function getOrders(range: { from?: string; to?: string } = {}, includeAll = false) {
  let q = admin().from('orders').select('*').order('order_date', { ascending: false }).order('created_at', { ascending: false });
  if (range.from) q = q.gte('order_date', range.from);
  if (range.to) q = q.lte('order_date', range.to);
  const { data } = await q;
  const all = (data ?? []) as Order[];
  return includeAll ? all : all.filter(isCounted);
}
// Adds one expense row per month for every active recurring item, up to the current month. Safe to call repeatedly.
let lastMaterialized = 0;
export async function materializeRecurring(force = false) {
  if (!force && Date.now() - lastMaterialized < 10 * 60_000) return;
  lastMaterialized = Date.now();
  const db = admin();
  const { data: rs } = await db.from('recurring_expenses').select('*').eq('active', true);
  if (!rs?.length) return;
  const now = today().slice(0, 7);
  const rows: Record<string, unknown>[] = [];
  for (const r of rs) {
    let [y, m] = String(r.start_month).slice(0, 7).split('-').map(Number);
    for (;;) {
      const ym = `${y}-${String(m).padStart(2, '0')}`;
      if (ym > now) break;
      rows.push({ expense_date: `${ym}-01`, description: r.description, category: r.category, amount: r.amount, quantity: 1, paid_by: r.paid_by, created_by: null, recurring_id: r.id });
      if (++m > 12) { m = 1; y++; }
    }
  }
  if (rows.length) await db.from('expenses').upsert(rows, { onConflict: 'recurring_id,expense_date', ignoreDuplicates: true });
}

const EXP_COLS = 'id,expense_date,description,category,amount,quantity,paid_by,created_at,created_by,reference,has_receipt,recurring_id';
export async function getExpenses(range: { from?: string; to?: string } = {}, createdBy?: string) {
  await materializeRecurring();
  const run = (cols: string) => {
    let q = admin().from('expenses').select(cols).order('expense_date', { ascending: false }).order('created_at', { ascending: false });
    if (createdBy) q = q.eq('created_by', createdBy);
    if (range.from) q = q.gte('expense_date', range.from);
    if (range.to) q = q.lte('expense_date', range.to);
    return q;
  };
  // Falls back to the older column list if migration6.sql has not been run yet.
  let { data, error } = await run(EXP_COLS + ',order_id,img_count,ref_requested_at,has_ref');
  if (error) ({ data } = await run(EXP_COLS));
  const list = (data ?? []) as unknown as Expense[];
  const withImgs = list.filter((e) => (e.img_count ?? 0) > 0).map((e) => e.id);
  if (withImgs.length) {
    const { data: im } = await admin().from('expense_images').select('id,expense_id').in('expense_id', withImgs).order('created_at');
    const by = new Map<string, string[]>();
    (im ?? []).forEach((r: any) => by.set(r.expense_id, [...(by.get(r.expense_id) ?? []), r.id]));
    list.forEach((e) => { if (by.has(e.id)) e.images = by.get(e.id); });
  }
  return list;
}
/** Expenses with no reference: everyone's for the owner; for a partner only those the owner has asked about. */
export async function refCount(userId: string, owner: boolean) {
  let q = admin().from('expenses').select('id', { count: 'exact', head: true }).eq('has_ref', false).is('recurring_id', null);
  if (!owner) q = q.eq('created_by', userId).not('ref_requested_at', 'is', null);
  const { count, error } = await q;
  return error ? 0 : count ?? 0;
}
export async function getMonths() {
  await materializeRecurring();
  const [o, e] = await Promise.all([
    admin().from('orders').select('order_date'),
    admin().from('expenses').select('expense_date'),
  ]);
  const set = new Set<string>();
  (o.data ?? []).forEach((r: any) => set.add(String(r.order_date).slice(0, 7)));
  (e.data ?? []).forEach((r: any) => set.add(String(r.expense_date).slice(0, 7)));
  return [...set].sort().reverse();
}
