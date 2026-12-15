export const METHODS = ['Koko', 'OnePay', 'PayHere', 'Bank Transfer', 'Cash'] as const;

export type Settings = { fees: Record<string, number>; delivery: number; partnerShare: number; partnerName: string; capitalPct: number };
export const DEFAULT_SETTINGS: Settings = {
  fees: { Koko: 12, OnePay: 6, PayHere: 6, 'Bank Transfer': 0, Cash: 0 },
  delivery: 1000,
  partnerShare: 50,
  partnerName: 'Kasun',
  capitalPct: 20,
};

export type Order = {
  id: string; order_ref: string | null; order_date: string; product_name: string; product_url: string | null;
  woo_product_id: number | null; woo_order_id: number | null; payment_method: string; selling_price: number; cost: number;
  cost_known: boolean; fee_rate: number; delivery_charge: number; invoice_amount: number; source: string;
  woo_status?: string | null; customer_name: string | null; customer_phone: string | null; customer_email?: string | null; notes: string | null; created_at: string;
};
export type Expense = {
  id: string; expense_date: string; description: string; category: string | null; amount: number; quantity: number;
  paid_by: 'company' | 'owner' | 'partner'; created_at: string;
  reference?: string | null; recurring_id?: string | null; has_receipt?: boolean; created_by?: string | null;
  order_id?: string | null; img_count?: number; ref_requested_at?: string | null; has_ref?: boolean; images?: string[];
};
/** An expense with neither a note nor a photo. Monthly recurring items are exempt. */
export const needsRef = (e: Expense) => !e.recurring_id && !(e.has_ref ?? (Boolean(e.reference?.trim()) || Boolean(e.has_receipt)));

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const num = (v: unknown) => Number(v ?? 0) || 0;

export function feeFor(price: number, method: string, s: Settings) {
  const rate = s.fees[method] ?? 0;
  return { rate, fee: r2((price * rate) / 100) };
}
export function invoiceFor(price: number, method: string, s: Settings, delivery = s.delivery) {
  const { rate, fee } = feeFor(price, method, s);
  return { rate, fee, invoice: r2(price + fee + delivery) };
}

export const expenseTotal = (e: Expense) => r2(num(e.amount) * (num(e.quantity) || 1));

// Website orders count unless they are pending, on-hold, cancelled, refunded or failed. Custom stages such as "At Courier" still count.
export const NOT_COUNTED = ['pending', 'on-hold', 'cancelled', 'refunded', 'failed', 'trash', 'checkout-draft'];
export const isCounted = (o: { woo_status?: string | null }) => !o.woo_status || !NOT_COUNTED.includes(o.woo_status);
export const isCash = (o: { payment_method: string }) => o.payment_method === 'Cash';

export function summarize(all: Order[], expenses: Expense[], s: Settings) {
  const cash = all.filter(isCash);
  const orders = all.filter((o) => !isCash(o));
  const cashCollected = r2(cash.reduce((a, o) => a + num(o.invoice_amount), 0));
  const cashRevenue = r2(cash.reduce((a, o) => a + (num(o.selling_price) - num(o.cost)), 0));
  const revenue = r2(orders.reduce((a, o) => a + (num(o.selling_price) - num(o.cost)), 0));
  const fees = r2(orders.reduce((a, o) => a + (num(o.selling_price) * num(o.fee_rate)) / 100, 0));
  const invoiced = r2(orders.reduce((a, o) => a + num(o.invoice_amount), 0));
  const expensesTotal = r2(expenses.reduce((a, e) => a + expenseTotal(e), 0));
  const partnerPaid = r2(expenses.filter((e) => e.paid_by === 'partner').reduce((a, e) => a + expenseTotal(e), 0));
  const pool = r2(revenue - expensesTotal);
  const capital = r2((Math.max(0, pool) * num(s.capitalPct)) / 100);
  const distributable = r2(pool - capital);
  const partnerShare = r2((distributable * s.partnerShare) / 100);
  return {
    orderCount: orders.length, cashCount: cash.length, cashCollected, cashRevenue, revenue, fees, invoiced, expensesTotal, partnerPaid, pool,
    partnerShare, partnerTotal: r2(partnerShare + partnerPaid), ownerTotal: r2(distributable - partnerShare), capital, distributable,
  };
}

export const fmt = (n: number) =>
  Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
export function rangeFor(p: string | undefined): { from?: string; to?: string } {
  if (!p || p === 'all' || !/^\d{4}-\d{2}$/.test(p)) return {};
  const [y, m] = p.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${p}-01`, to: `${p}-${String(last).padStart(2, '0')}` };
}

/** Read-only label for a status that comes from the website (e.g. "at-courier" -> "At courier"). */
export function statusLabel(slug?: string | null) {
  if (!slug) return '';
  const t = slug.replace(/^wc-/, '').replace(/-/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function statusTone(slug?: string | null) {
  const x = (slug || '').replace(/^wc-/, '');
  if (x === 'completed' || x === 'processing') return 'ok';
  if (['pending', 'on-hold', 'cancelled', 'refunded', 'failed', 'trash'].includes(x)) return 'warn';
  return '';
}
