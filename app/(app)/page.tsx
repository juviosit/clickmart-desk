import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { getExpenses, getMonths, getOrders, getSettings } from '@/lib/data';
import { fmt, rangeFor, summarize } from '@/lib/calc';
import Pills, { methodClass } from '@/components/Pills';

export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { profile } = await requireSession();
  const owner = profile.role === 'owner';
  const months = await getMonths();
  const { p: pp } = await searchParams;
  const p = pp ?? months[0] ?? 'all';
  const range = rangeFor(p);
  const [settings, orders, expenses] = await Promise.all([getSettings(), getOrders(range), getExpenses(range)]);
  const t = summarize(orders, expenses, settings);
  const title = p === 'all' ? 'All time' : new Date(p + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Overview · {title}</div>
          <h1>{owner ? 'How the business is doing' : 'Sales this period'}</h1>
          <p>{t.orderCount} orders · LKR {fmt(t.invoiced)} invoiced to customers</p>
        </div>
        <Link href="/sales/new" className="btn">+ New sale</Link>
      </div>
      <Pills base="/" months={months} active={p} />
      {owner ? (
        <div className="grid g4" style={{ marginTop: 16 }}>
          <div className="card stat"><div className="l">Revenue</div><div className="v">{fmt(t.revenue)}</div><div className="s">selling price − cost</div></div>
          <div className="card stat"><div className="l">Expenses</div><div className="v">{fmt(t.expensesTotal)}</div><div className="s">all recorded expenses</div></div>
          <div className="card stat"><div className="l">To split</div><div className="v">{fmt(t.pool)}</div><div className="s">revenue − expenses</div></div>
          <div className="card stat hi"><div className="l">{settings.partnerName}&apos;s payout</div><div className="v">{fmt(t.partnerTotal)}</div><div className="s">{settings.partnerShare}% share + {fmt(t.partnerPaid)} reimbursed</div></div>
        </div>
      ) : (
        <div className="grid g3" style={{ marginTop: 16 }}>
          <div className="card stat"><div className="l">Orders</div><div className="v">{t.orderCount}</div></div>
          <div className="card stat"><div className="l">Invoiced</div><div className="v">{fmt(t.invoiced)}</div></div>
          <div className="card stat ac"><div className="l">Your reimbursements</div><div className="v">{fmt(t.partnerPaid)}</div><div className="s">expenses you paid</div></div>
        </div>
      )}
      <div className="bar"><h2>Latest sales</h2><Link href={`/sales?p=${p}`} className="btn ghost sm">View all</Link></div>
      <div className="card" style={{ padding: 6 }}>
        <table className="t"><thead><tr><th>Date</th><th>Ref</th><th>Product</th><th>Method</th><th className="r">Invoice</th></tr></thead>
          <tbody>{orders.slice(0, 8).map((o) => (
            <tr key={o.id}><td className="m">{o.order_date}</td><td>{o.order_ref}</td><td>{o.product_name}</td>
              <td><span className={`chip ${methodClass(o.payment_method)}`}>{o.payment_method}</span></td><td className="r">{fmt(o.invoice_amount)}</td></tr>
          ))}{orders.length === 0 && <tr><td colSpan={5} className="m">No sales in this period.</td></tr>}</tbody></table>
      </div>
    </>
  );
}
