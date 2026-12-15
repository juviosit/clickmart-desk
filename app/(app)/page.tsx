import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { getExpenses, getMonths, getOrders, getSettings } from '@/lib/data';
import { fmt, rangeFor, summarize } from '@/lib/calc';
import Pills, { methodClass } from '@/components/Pills';
import MiniChart from '@/components/MiniChart';

export const metadata = { title: 'Overview' };

export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const { p: pp } = await searchParams;
  // Start the month list immediately; when a month is chosen the data queries run alongside it instead of after it.
  const monthsP = getMonths();
  const p = pp ?? (await monthsP)[0] ?? 'all';
  const range = rangeFor(p);
  const [months, settings, orders, expenses] = await Promise.all([monthsP, getSettings(), getOrders(range), getExpenses(range, owner ? undefined : user.id)]);
  const t = summarize(orders, expenses, settings);
  const buckets = new Map<string, number>();
  if (p !== 'all') { const [y, m] = p.split('-').map(Number); for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) buckets.set(String(d).padStart(2, '0'), 0); }
  for (const o of orders) { const k = p === 'all' ? o.order_date.slice(0, 7) : o.order_date.slice(8, 10); buckets.set(k, (buckets.get(k) ?? 0) + (owner ? Number(o.selling_price) - Number(o.cost) : Number(o.invoice_amount))); }
  const chart = [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }));
  const title = p === 'all' ? 'All time' : new Date(p + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Overview · {title}</div>
          <h1>{owner ? 'How the business is doing' : 'Sales this period'}</h1>
          <p>{t.orderCount} online orders · LKR {fmt(t.invoiced)} invoiced · {t.cashCount} cash sales on top</p>
        </div>
        <Link href="/sales/new" className="btn dup">+ New sale</Link>
      </div>
      {owner && orders.some((o) => !o.cost_known) && (
        <Link href="/sales" role="alert" className="note bad" style={{ display: 'block', marginBottom: 12 }}>
          {orders.filter((o) => !o.cost_known).length} order(s) have no cost yet, so their revenue is overstated until you add it.
        </Link>
      )}
      <Pills base="/" months={months} active={p} />
      {owner ? (
        <div className="grid g4" style={{ marginTop: 16 }}>
          <div className="card stat"><div className="l">Revenue</div><div className="v">{fmt(t.revenue)}</div><div className="s">selling price − cost</div></div>
          <div className="card stat"><div className="l">Expenses</div><div className="v">{fmt(t.expensesTotal)}</div><div className="s">all recorded expenses</div></div>
          <div className="card stat"><div className="l">Company capital</div><div className="v">{fmt(t.capital)}</div><div className="s">{settings.capitalPct}% of net, set aside</div></div>
          <div className="card stat hi"><div className="l">{settings.partnerName}&apos;s payout</div><div className="v">{fmt(t.partnerTotal)}</div><div className="s">{settings.partnerShare}% of what's left after capital + {fmt(t.partnerPaid)} reimbursed</div></div>
        </div>
      ) : (
        <div className="grid g3" style={{ marginTop: 16 }}>
          <div className="card stat"><div className="l">Orders</div><div className="v">{t.orderCount}</div></div>
          <div className="card stat"><div className="l">Invoiced</div><div className="v">{fmt(t.invoiced)}</div></div>
          <div className="card stat ac"><div className="l">Your reimbursements</div><div className="v">{fmt(t.partnerPaid)}</div><div className="s">expenses you paid</div></div>
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="eyebrow">{owner ? 'Revenue by day' : 'Invoiced by day'}</div>
        <MiniChart data={chart} unit=" LKR" />
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="eyebrow">Cash sales · tracked separately, not part of the split</div>
        <div className="grid g3 cashgrid" style={{ marginTop: 8 }}>
          <div><div className="m">Cash sales</div><div style={{ fontSize: 22, fontWeight: 700 }}>{t.cashCount}</div></div>
          <div><div className="m">Cash collected</div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmt(t.cashCollected)}</div></div>
          {owner && <div><div className="m">Cash revenue (price − cost)</div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmt(t.cashRevenue)}</div></div>}
        </div>
      </div>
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
