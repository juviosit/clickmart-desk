import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { getMonths, getOrders } from '@/lib/data';
import { fmt, rangeFor, isCounted } from '@/lib/calc';
import Pills, { methodClass } from '@/components/Pills';
import StatusButtons from '@/components/StatusButtons';
import { getWooStatuses } from '@/lib/woo';
import { setOrderStatus } from '@/app/actions';

export default async function Sales({ searchParams }: { searchParams: Promise<{ p?: string; done?: string; to?: string; err?: string }> }) {
  const { profile } = await requireSession();
  const owner = profile.role === 'owner';
  const months = await getMonths();
  const { p: pp, done, to, err } = await searchParams;
  const p = pp ?? 'all';
  const [orders, statuses] = await Promise.all([getOrders(rangeFor(p), true), getWooStatuses()]);
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Sales</div><h1>Order log</h1><p>{orders.length} orders</p></div><Link href="/sales/new" className="btn">+ New sale</Link></div>
      {err && <div className="note bad" style={{ marginBottom: 14 }}>Could not change the status on clickmart.lk: {err}</div>}
      {done !== undefined && <div className="note ok" style={{ marginBottom: 14 }}>Sale saved and created on clickmart.lk{done ? ` as order #${done}` : ''}. WordPress will email the order to {to}, so no invoice is needed.</div>}
      <Pills base="/sales" months={months} active={p} />
      <div className="card" style={{ padding: 6, marginTop: 16, overflowX: 'auto' }}>
        <table className="t"><thead><tr>
          <th>Date</th><th>Ref</th><th>Product</th><th>Method</th><th className="r">Price</th>
          {owner && <><th className="r">Cost</th><th className="r">Revenue</th></>}<th className="r">Invoice</th><th>Website status</th><th></th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id} style={isCounted(o) ? undefined : { opacity: 0.55 }}>
              <td className="m">{o.order_date}</td><td>{o.order_ref}</td>
              <td>{o.product_url ? <a href={o.product_url} target="_blank">{o.product_name}</a> : o.product_name}
                {o.woo_order_id && <span className="chip ok" style={{ marginLeft: 8 }}>on site</span>}{!isCounted(o) && <span className="chip warn" style={{ marginLeft: 8 }}>not counted</span>}</td>
              <td><span className={`chip ${methodClass(o.payment_method)}`}>{o.payment_method}</span>{o.payment_method === 'Cash' && <span className="m" style={{ marginLeft: 6, fontSize: 12 }}>separate</span>}</td>
              <td className="r">{fmt(o.selling_price)}</td>
              {owner && <><td className="r">{o.cost_known ? fmt(o.cost) : <span className="chip warn">cost needed</span>}</td>
                <td className="r">{fmt(o.selling_price - o.cost)}</td></>}
              <td className="r">{fmt(o.invoice_amount)}</td>
              <td>{o.woo_order_id ? <StatusButtons id={o.id} current={o.woo_status ?? null} statuses={statuses} action={setOrderStatus} /> : <span className="m">Not on website</span>}</td>
              <td className="r"><Link href={`/invoice/${o.id}`} className="btn ghost sm">Invoice</Link>{owner && <> <Link href={`/sales/${o.id}`} className="btn ghost sm">Edit</Link></>}</td>
            </tr>))}</tbody></table>
      </div>
    </>
  );
}
