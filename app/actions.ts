'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { admin } from '@/lib/supabase/admin';
import { requireOwner, requireSession, OWNER_EMAIL } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { invoiceFor, num, r2, type Settings } from '@/lib/calc';
import { createWooOrder, wooConfigured } from '@/lib/woo';

const s = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? '').trim(); return v === '' ? null : v; };

const okImg = (v: unknown): v is string => typeof v === 'string' && v.startsWith('data:image/') && v.length < 3_000_000;
// Stores up to five reference photos for an expense and clears any pending "please add a reference" request.
async function saveImages(expenseId: string, userId: string, imgs: unknown[]) {
  const list = imgs.filter(okImg).slice(0, 5);
  if (!list.length) return;
  const db = admin();
  const { error } = await db.from('expense_images').insert(list.map((image) => ({ expense_id: expenseId, image, created_by: userId })));
  if (error) return;
  const { count } = await db.from('expense_images').select('id', { count: 'exact', head: true }).eq('expense_id', expenseId);
  await db.from('expenses').update({ img_count: count ?? list.length, ref_requested_at: null }).eq('id', expenseId);
}
const WHO = ['company', 'owner', 'partner'];

export async function saveSale(fd: FormData) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const settings = await getSettings();
  const id = s(fd, 'id');
  if (id && !owner) redirect('/sales');
  const price = num(fd.get('selling_price'));
  const method = String(fd.get('payment_method'));
  const delivery = fd.get('delivery_charge') === null ? settings.delivery : num(fd.get('delivery_charge'));
  const { rate, invoice } = invoiceFor(price, method, settings, delivery);
  const row: Record<string, unknown> = {
    order_date: s(fd, 'order_date'), product_name: s(fd, 'product_name'), product_url: s(fd, 'product_url'),
    woo_product_id: s(fd, 'woo_product_id') ? Number(s(fd, 'woo_product_id')) : null,
    payment_method: method, selling_price: price, fee_rate: rate, delivery_charge: delivery, invoice_amount: invoice,
    customer_name: s(fd, 'customer_name'), customer_phone: s(fd, 'customer_phone'), customer_email: s(fd, 'customer_email')?.toLowerCase() ?? null, notes: s(fd, 'notes'),
  };
  const ref = s(fd, 'order_ref');
  if (ref) row.order_ref = ref;
  if (owner) { row.cost = num(fd.get('cost')); row.cost_known = num(fd.get('cost')) > 0 || id !== null; }
  const db = admin();
  if (id) {
    await db.from('orders').update(row).eq('id', id);
    revalidatePath('/', 'layout');
    redirect('/sales');
  }
  row.created_by = user.id;
  row.source = method === 'Cash' ? 'cash' : 'manual';
  if (!owner) { row.cost = 0; row.cost_known = false; }
  // Duplicate guard: the same user saving the identical sale within 30s (double tap) reuses the first.
  const since = new Date(Date.now() - 30_000).toISOString();
  const { data: dup } = await db.from('orders').select('id').eq('created_by', user.id).eq('product_name', row.product_name as string)
    .eq('selling_price', price).eq('payment_method', method).gte('created_at', since).limit(1);
  if (dup?.[0]) redirect(`/invoice/${dup[0].id}?woo=dup`);
  const { data, error } = await db.from('orders').insert(row).select('*').single();
  if (error || !data) redirect('/sales/new?e=1');
  // Costs for this order (delivery, packaging...) become expenses linked to the sale.
  const descs = fd.getAll('exp_desc').map(String), amts = fd.getAll('exp_amt').map(Number), bys = fd.getAll('exp_by').map(String);
  const photos = fd.getAll('receipt');
  for (let i = 0; i < descs.length; i++) {
    const d = descs[i].trim(), a = amts[i];
    if (!d || !(a > 0)) continue;
    const { data: ex } = await db.from('expenses').insert({
      expense_date: row.order_date, description: d, category: 'Order costs', amount: a, quantity: 1,
      paid_by: owner ? (WHO.includes(bys[i]) ? bys[i] : 'company') : 'partner', created_by: user.id, order_id: data.id,
    }).select('id').single();
    if (ex?.id) await saveImages(ex.id, user.id, photos);
  }
  let woo = 'off';
  let wooWhy = '';
  const wantsSync = Boolean(fd.get('sync_site'));
  if (wantsSync && !wooConfigured()) woo = 'nokey';
  if (wantsSync && wooConfigured()) {
    const res = await createWooOrder({
      productId: data.woo_product_id, name: data.product_name, price, delivery, fee: r2(price * rate / 100), method,
      customer: data.customer_name, phone: data.customer_phone, email: data.customer_email, invoice: data.order_ref, note: data.notes,
    });
    if (res.ok) { await db.from('orders').update({ woo_order_id: res.id, order_ref: res.number }).eq('id', data.id); woo = 'ok'; } else { woo = 'fail'; wooWhy = res.error; }
  }
  revalidatePath('/', 'layout');
  // The website emails the customer the order, so an invoice is only needed when there is no customer email.
  if (woo === 'ok' && data.customer_email) redirect(`/sales?done=${encodeURIComponent(data.order_ref ?? '')}&to=${encodeURIComponent(data.customer_email)}`);
  redirect(`/invoice/${data.id}?woo=${woo}${wooWhy ? `&why=${encodeURIComponent(wooWhy.slice(0, 160))}` : ''}`);
}

export async function deleteSale(fd: FormData) {
  await requireOwner();
  await admin().from('orders').delete().eq('id', String(fd.get('id')));
  revalidatePath('/', 'layout');
  redirect('/sales');
}

export async function saveExpense(fd: FormData) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const since = new Date(Date.now() - 30_000).toISOString();
  const { data: dup } = await admin().from('expenses').select('id').eq('created_by', user.id).eq('description', s(fd, 'description') as string)
    .eq('amount', num(fd.get('amount'))).gte('created_at', since).limit(1);
  if (dup?.[0]) redirect('/expenses');
  const { data: ex } = await admin().from('expenses').insert({
    expense_date: s(fd, 'expense_date'), description: s(fd, 'description'), category: s(fd, 'category'),
    amount: num(fd.get('amount')), quantity: Math.max(1, Math.round(num(fd.get('quantity')) || 1)),
    paid_by: owner ? String(fd.get('paid_by') || 'company') : 'partner', created_by: user.id,
    reference: s(fd, 'reference'),
  }).select('id').single();
  if (ex?.id) await saveImages(ex.id, user.id, fd.getAll('receipt'));
  revalidatePath('/', 'layout');
  redirect('/expenses');
}
export async function saveRecurring(fd: FormData) {
  await requireOwner();
  const month = String(fd.get('start_month') || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month) || !s(fd, 'description')) redirect('/expenses');
  await admin().from('recurring_expenses').insert({
    description: s(fd, 'description'), category: s(fd, 'category'), amount: num(fd.get('amount')),
    paid_by: String(fd.get('paid_by') || 'company'), start_month: `${month}-01`,
  });
  (await import('@/lib/data')).materializeRecurring(true).catch(() => {});
  revalidatePath('/', 'layout');
  redirect('/expenses');
}
export async function stopRecurring(fd: FormData) {
  await requireOwner();
  await admin().from('recurring_expenses').update({ active: false }).eq('id', String(fd.get('id')));
  revalidatePath('/', 'layout');
  redirect('/expenses');
}
export async function markBalancePaid(fd: FormData) {
  await requireOwner();
  await admin().from('balances').update({ paid_at: new Date().toISOString() }).eq('id', String(fd.get('id')));
  revalidatePath('/payouts');
  redirect('/payouts');
}
export async function deleteExpense(fd: FormData) {
  await requireOwner();
  await admin().from('expenses').delete().eq('id', String(fd.get('id')));
  revalidatePath('/', 'layout');
  redirect('/expenses');
}

export async function saveSettings(fd: FormData) {
  await requireOwner();
  const cur = await getSettings();
  const fees: Record<string, number> = {};
  for (const m of Object.keys(cur.fees)) fees[m] = num(fd.get(`fee_${m}`));
  const value: Settings = {
    fees, delivery: num(fd.get('delivery')), partnerShare: num(fd.get('partnerShare')), capitalPct: num(fd.get('capitalPct')),
    partnerName: String(fd.get('partnerName') || 'Partner'),
  };
  await admin().from('settings').upsert({ key: 'app', value });
  revalidatePath('/', 'layout');
  redirect('/settings?saved=1');
}

export async function generatePayout(fd: FormData) {
  await requireOwner();
  const from = String(fd.get('from')); const to = String(fd.get('to'));
  const lines = fd.get('lines') ? true : false;
  const { getOrders, getExpenses } = await import('@/lib/data');
  const { summarize, expenseTotal } = await import('@/lib/calc');
  const settings = await getSettings();
  const [orders, expenses] = await Promise.all([getOrders({ from, to }), getExpenses({ from, to })]);
  const t = summarize(orders, expenses, settings);
  const snapshot = {
    from, to, lines, partnerName: settings.partnerName, sharePct: settings.partnerShare, capitalPct: settings.capitalPct, totals: t,
    expenses: expenses.map((e) => ({ date: e.expense_date, description: e.description, category: e.category, paid_by: e.paid_by, amount: e.amount, quantity: e.quantity, total: expenseTotal(e) })),
    orders: orders.filter((o) => o.payment_method !== 'Cash').map((o) => ({ date: o.order_date, ref: o.order_ref, product: o.product_name, price: o.selling_price, cost: o.cost, revenue: r2(o.selling_price - o.cost) })),
  };
  const { data } = await admin().from('payouts').insert({ period_from: from, period_to: to, amount_payable: t.partnerTotal, snapshot }).select('id').single();
  revalidatePath('/payouts');
  redirect(`/payouts?new=${data?.id ?? ''}`);
}
export async function markPaid(fd: FormData) {
  await requireOwner();
  await admin().from('payouts').update({ paid_at: new Date().toISOString() }).eq('id', String(fd.get('id')));
  revalidatePath('/payouts');
  redirect('/payouts');
}


export async function setupOwner(fd: FormData) {
  const db = admin();
  const { count } = await db.from('profiles').select('id', { count: 'exact', head: true });
  if ((count ?? 0) > 0) redirect('/login');
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const pw = String(fd.get('password') ?? '');
  if (email !== OWNER_EMAIL.toLowerCase()) redirect('/setup?e=email');
  if (pw !== String(fd.get('password2') ?? '')) redirect('/setup?e=match');
  const { error } = await db.auth.admin.createUser({ email, password: pw, email_confirm: true });
  if (error) redirect('/setup?e=fail');
  redirect('/login');
}

export async function addUser(fd: FormData) {
  await requireOwner();
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const pw = String(fd.get('password') ?? '');
  if (!email || pw.length < 10) redirect('/team?u=weak');
  const { error } = await admin().auth.admin.createUser({ email, password: pw, email_confirm: true });
  redirect(error ? '/team?u=fail' : '/team?u=added');
}

export async function resetUserPassword(fd: FormData) {
  await requireOwner();
  const pw = String(fd.get('password') ?? '');
  if (pw.length < 10) redirect('/team?u=weak');
  const { error } = await admin().auth.admin.updateUserById(String(fd.get('id')), { password: pw });
  redirect(error ? '/team?u=fail' : '/team?u=reset');
}

// Owner: asks the person who added these expenses to supply a reference. They see it as a notification.
export async function requestReferences(fd: FormData) {
  await requireOwner();
  const ids = fd.getAll('ids').map(String).filter(Boolean);
  if (ids.length) await admin().from('expenses').update({ ref_requested_at: new Date().toISOString() }).in('id', ids).eq('has_ref', false);
  revalidatePath('/', 'layout');
  redirect(`/expenses?need=1&asked=${ids.length}`);
}
// Adds a note and/or photos to an expense. Allowed for the owner and for whoever added the expense.
export async function addReference(fd: FormData) {
  const { profile, user } = await requireSession();
  const id = String(fd.get('id'));
  const back = String(fd.get('back') || '/expenses');
  const { data: e } = await admin().from('expenses').select('id,created_by').eq('id', id).maybeSingle();
  if (e && (profile.role === 'owner' || e.created_by === user.id)) {
    const note = s(fd, 'reference');
    if (note) await admin().from('expenses').update({ reference: note, ref_requested_at: null }).eq('id', id);
    await saveImages(id, user.id, fd.getAll('receipt'));
  }
  revalidatePath('/', 'layout');
  redirect(back.startsWith('/expenses') ? back : '/expenses');
}
