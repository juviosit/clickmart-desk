import { admin } from './supabase/admin';
import { DEFAULT_SETTINGS, type Expense, type Order, type Settings } from './calc';

export async function getSettings(): Promise<Settings> {
  const { data } = await admin().from('settings').select('*').eq('key', 'app').maybeSingle();
  const v = (data?.value ?? {}) as Partial<Settings>;
  return { ...DEFAULT_SETTINGS, ...v, fees: { ...DEFAULT_SETTINGS.fees, ...(v.fees ?? {}) } };
}

export async function getOrders(range: { from?: string; to?: string } = {}) {
  let q = admin().from('orders').select('*').order('order_date', { ascending: false }).order('created_at', { ascending: false });
  if (range.from) q = q.gte('order_date', range.from);
  if (range.to) q = q.lte('order_date', range.to);
  const { data } = await q;
  return (data ?? []) as Order[];
}
export async function getExpenses(range: { from?: string; to?: string } = {}, createdBy?: string) {
  let q = admin().from('expenses').select('id,expense_date,description,category,amount,quantity,paid_by,created_at,created_by,reference,has_receipt').order('expense_date', { ascending: false }).order('created_at', { ascending: false });
  if (createdBy) q = q.eq('created_by', createdBy);
  if (range.from) q = q.gte('expense_date', range.from);
  if (range.to) q = q.lte('expense_date', range.to);
  const { data } = await q;
  return (data ?? []) as Expense[];
}
export async function getMonths() {
  const [o, e] = await Promise.all([
    admin().from('orders').select('order_date'),
    admin().from('expenses').select('expense_date'),
  ]);
  const set = new Set<string>();
  (o.data ?? []).forEach((r: any) => set.add(String(r.order_date).slice(0, 7)));
  (e.data ?? []).forEach((r: any) => set.add(String(r.expense_date).slice(0, 7)));
  return [...set].sort().reverse();
}
