import { requireSession } from '@/lib/auth';
import { getExpenses, getMonths } from '@/lib/data';
import { expenseTotal, fmt, needsRef, rangeFor, today } from '@/lib/calc';
import { addReference, deleteExpense, requestReferences, saveExpense, saveRecurring, stopRecurring } from '@/app/actions';
import { admin } from '@/lib/supabase/admin';
import Pills from '@/components/Pills';
import PhotoField from '@/components/PhotoField';
import ReqBar from '@/components/ReqBar';
import Link from 'next/link';
import { getSettings } from '@/lib/data';

const WHO: Record<string, string> = { company: 'Company', owner: 'Owner (reimburse)', partner: 'Partner (reimburse)' };

export const metadata = { title: 'Expenses' };

export default async function Expenses({ searchParams }: { searchParams: Promise<{ p?: string; need?: string; asked?: string }> }) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const { p: pp, need: needQ, asked } = await searchParams;
  const onlyNeed = Boolean(needQ);
  const p = pp ?? 'all';
  const [months, all, { data: recurring }, settings] = await Promise.all([
    getMonths(),
    getExpenses(onlyNeed ? {} : rangeFor(p), owner ? undefined : user.id),
    owner ? admin().from('recurring_expenses').select('*').eq('active', true).order('created_at') : Promise.resolve({ data: [] as any[] }),
    getSettings(),
  ]);
  const missing = all.filter(needsRef);
  const list = onlyNeed ? missing : all;
  const total = list.reduce((a, e) => a + expenseTotal(e), 0);
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Expenses</div><h1>What we spend</h1><p>LKR {fmt(total)} in this view</p></div></div>
      <div className="card">
        <div className="eyebrow">Add an expense</div>
        <form action={saveExpense} className="row pairs" style={{ alignItems: 'flex-end' }}>
          <div className="field wide" style={{ flex: 2 }}><label htmlFor="f-description">Description</label><input id="f-description" name="description" required placeholder="e.g. Facebook ads, PayHere paid plan" /></div>
          <div className="field"><label htmlFor="f-category">Category</label><input id="f-category" name="category" list="cats" placeholder="Ads" />
            <datalist id="cats"><option>Ads</option><option>Software</option><option>Internet</option><option>Meals</option><option>Delivery</option><option>Reimbursement</option></datalist></div>
          <div className="field"><label htmlFor="f-amount">Amount (LKR)</label><input id="f-amount" name="amount" type="number" step="0.01" required /></div>
          <div className="field"><label htmlFor="f-quantity">× Months</label><input id="f-quantity" name="quantity" type="number" min="1" defaultValue="1" /></div>
          <div className="field"><label htmlFor="f-expense_date">Date</label><input id="f-expense_date" name="expense_date" type="date" defaultValue={today()} required /></div>
          {owner && <div className="field"><label htmlFor="f-paid_by">Paid by</label><select id="f-paid_by" name="paid_by"><option value="company">Company</option><option value="owner">Owner (reimburse)</option><option value="partner">Partner (reimburse)</option></select></div>}
          <div className="field wide" style={{ flex: 2 }}><label htmlFor="f-reference">Reference / note</label><input id="f-reference" name="reference" placeholder="Supplier invoice no., delivery ref, or a note" /></div>
          <PhotoField />
          <div className="field wide"><button className="btn">Add</button></div>
        </form>
        {!owner && <div className="note">Expenses you add here are recorded as paid by you and reimbursed. You only see the expenses you added.</div>}
      </div>
      {owner && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="eyebrow">Recurring monthly expenses</div>
          <p className="m" style={{ marginTop: 0 }}>Added automatically on the 1st of each month from the start month, e.g. Starlink, software plans.</p>
          <form action={saveRecurring} className="row pairs" style={{ alignItems: 'flex-end' }}>
            <div className="field wide" style={{ flex: 2 }}><label htmlFor="f-description-2">Description</label><input id="f-description-2" name="description" required placeholder="e.g. Starlink" /></div>
            <div className="field"><label htmlFor="f-category-2">Category</label><input id="f-category-2" name="category" list="cats" /></div>
            <div className="field"><label htmlFor="f-amount-2">Amount / month</label><input id="f-amount-2" name="amount" type="number" step="0.01" required /></div>
            <div className="field wide"><label htmlFor="f-start_month">Starts</label><input id="f-start_month" name="start_month" type="month" defaultValue={today().slice(0, 7)} required /></div>
            <div className="field"><label htmlFor="f-paid_by-2">Paid by</label><select id="f-paid_by-2" name="paid_by"><option value="company">Company</option><option value="owner">Owner (reimburse)</option><option value="partner">Partner (reimburse)</option></select></div>
            <div className="field wide"><button className="btn">Add recurring</button></div>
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
      {asked && <div role="status" className="note ok" style={{ marginTop: 16 }}>Asked {settings.partnerName} for {asked} reference{asked === '1' ? '' : 's'}. They will see it the next time they open CM Desk.</div>}
      {!owner && missing.some((e) => e.ref_requested_at) && <div role="alert" className="note warn" style={{ marginTop: 16 }}>The highlighted expenses need a note or a photo. Tap <b>Add reference</b> on each one.</div>}
      <div className="bar"><h2>History</h2>
        {missing.length > 0 && (onlyNeed ? <Link href="/expenses" className="btn ghost sm">Show all expenses</Link> : <Link href="/expenses?need=1" className="chip warn">{missing.length} need a reference</Link>)}
      </div>
      {owner && missing.length > 0 && (<><form id="reqform" action={requestReferences} /><ReqBar n={missing.length} who={settings.partnerName} /></>)}
      {!onlyNeed && <Pills base="/expenses" months={months} active={p} />}
      <div className="card" style={{ padding: 6, marginTop: 16, overflowX: 'auto' }}>
        <table className="t"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Reference</th><th>Paid by</th><th className="r">Amount</th><th className="r">Total</th>{owner && <th></th>}</tr></thead>
          <tbody>{list.map((e) => (
            <tr key={e.id} className={needsRef(e) ? 'need' : undefined}><td className="m">{e.expense_date}</td><td>{e.description}{e.recurring_id && <span className="chip" style={{ marginLeft: 8 }}>monthly</span>}{e.order_id && <span className="chip" style={{ marginLeft: 8 }}>sale cost</span>}</td><td className="m">{e.category}</td>
              <td className="m">{e.reference}
                {e.has_receipt && <> <a href={`/api/receipt?id=${e.id}`} target="_blank" className="chip ok">photo</a></>}
                {(e.images ?? []).map((im, i) => <span key={im}> <a href={`/api/receipt?img=${im}`} target="_blank" className="chip ok">photo {i + 1}</a></span>)}
                {needsRef(e) && (
                  <div className="needwrap">
                    {owner && <label className="pick"><input type="checkbox" name="ids" value={e.id} form="reqform" /> <span className="chip warn">No reference</span></label>}
                    {!owner && <span className="chip warn">No reference</span>}
                    {e.ref_requested_at && <span className="chip">Asked {String(e.ref_requested_at).slice(0, 10)}</span>}
                    {(owner || e.created_by === user.id) && (
                      <details className="addref"><summary className="btn ghost sm">Add reference</summary>
                        <form action={addReference} className="addform">
                          <input type="hidden" name="id" value={e.id} /><input type="hidden" name="back" value={onlyNeed ? '/expenses?need=1' : '/expenses'} />
                          <div className="field"><label htmlFor={`ref-${e.id}`}>Note</label><input id={`ref-${e.id}`} name="reference" placeholder="Supplier invoice no., delivery ref, or a note" /></div>
                          <PhotoField label="Photos" wide={false} />
                          <button className="btn sm">Save reference</button>
                        </form>
                      </details>
                    )}
                  </div>
                )}
              </td>
              <td><span className={`chip ${e.paid_by === 'company' ? '' : 'warn'}`}>{WHO[e.paid_by]}</span></td>
              <td className="r">{fmt(e.amount)}{e.quantity > 1 ? ` × ${e.quantity}` : ''}</td><td className="r">{fmt(expenseTotal(e))}</td>
              {owner && <td className="r"><form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><button className="btn danger sm">Delete</button></form></td>}
            </tr>))}{list.length === 0 && <tr><td colSpan={8} className="m">{onlyNeed ? 'Every expense has a reference.' : 'Nothing here yet.'}</td></tr>}</tbody></table>
      </div>
    </>
  );
}
