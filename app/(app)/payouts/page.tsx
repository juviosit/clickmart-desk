import Link from 'next/link';
import { requireOwner } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { getExpenses, getOrders, getSettings } from '@/lib/data';
import { fmt, summarize } from '@/lib/calc';
import { generatePayout, markPaid, markBalancePaid } from '@/app/actions';

export const metadata = { title: 'Payouts' };

export default async function Payouts({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; new?: string }> }) {
  await requireOwner();
  const q = await searchParams;
  const now = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  const from = q.from || now.slice(0, 7) + '-01'; const to = q.to || now;
  const [{ data: list }, { data: balances }, settings, orders, expenses] = await Promise.all([
    admin().from('payouts').select('*').order('created_at', { ascending: false }),
    admin().from('balances').select('*').order('created_at'),
    getSettings(), getOrders({ from, to }), getExpenses({ from, to }),
  ]);
  const t = summarize(orders, expenses, settings);
  return (
    <>
      {orders.some((o) => !o.cost_known) && <div role="alert" className="note bad" style={{ marginBottom: 12 }}>{orders.filter((o) => !o.cost_known).length} order(s) in this period have no cost yet. Add their cost on the Sales page before generating a payout.</div>}
      <div className="hero"><div><div className="eyebrow">Payouts</div><h1>{settings.partnerName}&apos;s statement</h1><p>Pick a period, check the numbers, then generate the PDF.</p></div></div>
      {q.new && <div role="status" className="note ok" style={{ marginBottom: 14 }}>Statement created. <a href={`/api/payout-pdf?id=${q.new}`} target="_blank"><b>Open PDF</b></a></div>}
      {(balances ?? []).map((b: any) => (
        <div className="card" key={b.id} style={{ marginBottom: 16 }}>
          <div className="eyebrow">{b.label}</div>
          <div className="row" style={{ alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            <div><div className="m">To pay {settings.partnerName}</div><div style={{ fontSize: 26, fontWeight: 800 }}>LKR {fmt(Number(b.partner_amount))}</div></div>
            <div><div className="m">Your share</div><div style={{ fontSize: 26, fontWeight: 800 }}>LKR {fmt(Number(b.owner_amount))}</div></div>
            <div>{b.paid_at ? <span className="chip ok">paid</span> : <form action={markBalancePaid}><input type="hidden" name="id" value={b.id} /><button className="btn">Mark {settings.partnerName} paid</button></form>}</div>
          </div>
          {b.note && <div className="note" style={{ marginTop: 10 }}>{b.note}</div>}
        </div>
      ))}
      <div className="grid paygrid" style={{ alignItems: 'start' }}>
        <div className="card">
          <form method="get" className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field"><label htmlFor="f-from">From</label><input id="f-from" type="date" name="from" defaultValue={from} /></div>
            <div className="field"><label htmlFor="f-to">To</label><input id="f-to" type="date" name="to" defaultValue={to} /></div>
            <div className="field"><button className="btn ghost">Preview</button></div>
          </form>
          <table className="kv"><tbody>
            <tr><td className="m">Online orders (cash sales are separate)</td><td className="r">{t.orderCount}</td></tr>
            <tr><td className="m">Revenue (price − cost)</td><td className="r">{fmt(t.revenue)}</td></tr>
            <tr><td className="m">Expenses</td><td className="r">− {fmt(t.expensesTotal)}</td></tr>
            <tr><td className="m">Net after expenses</td><td className="r">{fmt(t.pool)}</td></tr>
            <tr><td className="m">Company capital ({settings.capitalPct}%)</td><td className="r">− {fmt(t.capital)}</td></tr>
            <tr><td className="m">To split</td><td className="r">{fmt(t.distributable)}</td></tr>
            <tr><td className="m">{settings.partnerName}&apos;s {settings.partnerShare}% share</td><td className="r">{fmt(t.partnerShare)}</td></tr>
            <tr><td className="m">Reimbursements to {settings.partnerName}</td><td className="r">{fmt(t.partnerPaid)}</td></tr>
            <tr><td style={{ fontWeight: 700 }}>Total payable</td><td className="r" style={{ fontWeight: 700, fontSize: 18 }}>LKR {fmt(t.partnerTotal)}</td></tr>
          </tbody></table>
          <form action={generatePayout} style={{ marginTop: 14 }}>
            <input type="hidden" name="from" value={from} /><input type="hidden" name="to" value={to} />
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', textTransform: 'none', letterSpacing: 0, fontFamily: 'inherit', fontSize: 13, color: 'var(--foreground)' }}>
              <input type="checkbox" name="lines" style={{ width: 'auto' }} /> Include order-by-order lines in the PDF
            </label>
            <button className="btn" style={{ marginTop: 12 }}>Generate payout PDF</button>
          </form>
        </div>
        <div className="card" style={{ padding: 6 }}>
          <table className="t"><thead><tr><th>Period</th><th className="r">Payable</th><th></th></tr></thead><tbody>
            {(list ?? []).map((p: any) => (
              <tr key={p.id}><td>{p.period_from} → {p.period_to}<div className="m" style={{ fontSize: 12 }}>{p.paid_at ? <span className="chip ok">paid</span> : <span className="chip warn">unpaid</span>}</div></td>
                <td className="r">{fmt(Number(p.amount_payable))}</td>
                <td className="r"><Link href={`/api/payout-pdf?id=${p.id}`} target="_blank" className="btn ghost sm">PDF</Link>
                  {!p.paid_at && <form action={markPaid} style={{ display: 'inline', marginLeft: 6 }}><input type="hidden" name="id" value={p.id} /><button className="btn sm">Mark paid</button></form>}</td></tr>
            ))}{(list ?? []).length === 0 && <tr><td colSpan={3} className="m">No statements yet.</td></tr>}</tbody></table>
        </div>
      </div>
    </>
  );
}
