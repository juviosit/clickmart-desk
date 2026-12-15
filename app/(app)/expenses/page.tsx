import { requireSession } from '@/lib/auth';
import { getExpenses, getMonths } from '@/lib/data';
import { expenseTotal, fmt, rangeFor, today } from '@/lib/calc';
import { deleteExpense, saveExpense, saveRecurring, stopRecurring } from '@/app/actions';
import { admin } from '@/lib/supabase/admin';
import Pills from '@/components/Pills';
import ReceiptField from '@/components/ReceiptField';

const WHO: Record<string, string> = { company: 'Company', owner: 'Owner (reimburse)', partner: 'Partner (reimburse)' };

export default async function Expenses({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const months = await getMonths();
  const { p: pp } = await searchParams;
  const p = pp ?? 'all';
  const list = await getExpenses(rangeFor(p), owner ? undefined : user.id);
  const { data: recurring } = owner ? await admin().from('recurring_expenses').select('*').eq('active', true).order('created_at') : { data: [] as any[] };
  const total = list.reduce((a, e) => a + expenseTotal(e), 0);
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Expenses</div><h1>What we spend</h1><p>LKR {fmt(total)} in this view</p></div></div>
      <div className="card">
        <div className="eyebrow">Add an expense</div>
        <form action={saveExpense} className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: 2 }}><label>Description</label><input name="description" required placeholder="e.g. Facebook ads, PayHere paid plan" /></div>
          <div className="field"><label>Category</label><input name="category" list="cats" placeholder="Ads" />
            <datalist id="cats"><option>Ads</option><option>Software</option><option>Internet</option><option>Meals</option><option>Delivery</option><option>Reimbursement</option></datalist></div>
          <div className="field"><label>Amount (LKR)</label><input name="amount" type="number" step="0.01" required /></div>
          <div className="field"><label>× Months</label><input name="quantity" type="number" min="1" defaultValue="1" /></div>
          <div className="field"><label>Date</label><input name="expense_date" type="date" defaultValue={today()} required /></div>
          {owner && <div className="field"><label>Paid by</label><select name="paid_by"><option value="company">Company</option><option value="owner">Owner (reimburse)</option><option value="partner">Partner (reimburse)</option></select></div>}
          <div className="field" style={{ flex: 2 }}><label>Reference / note</label><input name="reference" placeholder="Supplier invoice no., delivery ref, or a note" /></div>
          <ReceiptField />
          <div className="field"><button className="btn">Add</button></div>
        </form>
        {!owner && <div className="note">Expenses you add here are recorded as paid by you and reimbursed. You only see the expenses you added.</div>}
      </div>
      {owner && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="eyebrow">Recurring monthly expenses</div>
          <p className="m" style={{ marginTop: 0 }}>Added automatically on the 1st of each month from the start month, e.g. Starlink, software plans.</p>
          <form action={saveRecurring} className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: 2 }}><label>Description</label><input name="description" required placeholder="e.g. Starlink" /></div>
            <div className="field"><label>Category</label><input name="category" list="cats" /></div>
            <div className="field"><label>Amount / month</label><input name="amount" type="number" step="0.01" required /></div>
            <div className="field"><label>Starts</label><input name="start_month" type="month" defaultValue={today().slice(0, 7)} required /></div>
            <div className="field"><label>Paid by</label><select name="paid_by"><option value="company">Company</option><option value="owner">Owner (reimburse)</option><option value="partner">Partner (reimburse)</option></select></div>
            <div className="field"><button className="btn">Add recurring</button></div>
          </form>
          {(recurring ?? []).map((r: any) => (
            <form key={r.id} action={stopRecurring} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
              <input type="hidden" name="id" value={r.id} />
              <span style={{ flex: 1 }}><b>{r.description}</b> <span className="m">· from {String(r.start_month).slice(0, 7)}</span></span>
              <span>{fmt(Number(r.amount))} / month</span>
              <button className="btn danger sm">Stop</button>
            </form>
          ))}
          {(recurring ?? []).length === 0 && <div className="note">No recurring expenses yet.</div>}
        </div>
      )}
      <div className="bar"><h2>History</h2></div>
      <Pills base="/expenses" months={months} active={p} />
      <div className="card" style={{ padding: 6, marginTop: 16, overflowX: 'auto' }}>
        <table className="t"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Reference</th><th>Paid by</th><th className="r">Amount</th><th className="r">Total</th>{owner && <th></th>}</tr></thead>
          <tbody>{list.map((e) => (
            <tr key={e.id}><td className="m">{e.expense_date}</td><td>{e.description}{e.recurring_id && <span className="chip" style={{ marginLeft: 8 }}>monthly</span>}</td><td className="m">{e.category}</td>
              <td className="m">{e.reference}{e.has_receipt && <> <a href={`/api/receipt?id=${e.id}`} target="_blank" className="chip ok">photo</a></>}</td>
              <td><span className={`chip ${e.paid_by === 'company' ? '' : 'warn'}`}>{WHO[e.paid_by]}</span></td>
              <td className="r">{fmt(e.amount)}{e.quantity > 1 ? ` × ${e.quantity}` : ''}</td><td className="r">{fmt(expenseTotal(e))}</td>
              {owner && <td className="r"><form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><button className="btn danger sm">Delete</button></form></td>}
            </tr>))}{list.length === 0 && <tr><td colSpan={8} className="m">Nothing here yet.</td></tr>}</tbody></table>
      </div>
    </>
  );
}
