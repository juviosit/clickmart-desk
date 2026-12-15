import { requireSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { notFound } from 'next/navigation';
import { fmt } from '@/lib/calc';
import PrintButton from '@/components/PrintButton';
import StatusButtons from '@/components/StatusButtons';
import { getWooStatuses } from '@/lib/woo';
import { setOrderStatus } from '@/app/actions';

export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ woo?: string; why?: string }> }) {
  await requireSession();
  const { id } = await params; const { woo, why } = await searchParams;
  const { data: o } = await admin().from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  const statuses = o.woo_order_id ? await getWooStatuses() : [];
  let soldBy = '';
  if (o.created_by) {
    const { data: pr } = await admin().from('profiles').select('full_name,email').eq('id', o.created_by).maybeSingle();
    const nm = pr?.full_name || (pr?.email ? String(pr.email).split('@')[0] : '');
    soldBy = nm ? nm.charAt(0).toUpperCase() + nm.slice(1) : '';
  }
  const fee = (Number(o.selling_price) * Number(o.fee_rate)) / 100;
  return (
    <>
      {woo === 'ok' && <div className="note ok noprint">Created on clickmart.lk as order #{o.woo_order_id}.</div>}
      {woo === 'fail' && <div className="note bad noprint">Sale saved, but it could not be created on clickmart.lk{why ? ` (${why})` : ''}. Check the WooCommerce key in Vercel settings.</div>}
      {woo === 'nokey' && <div className="note bad noprint">Sale saved, but the website connection (WC_KEY / WC_SECRET) isn&apos;t set up in Vercel yet.</div>}
      {woo === 'dup' && <div className="note noprint">This sale was already saved a moment ago, so it was not added again.</div>}
      {woo === 'off' && o.source !== 'woo' && <div className="note noprint">Sale saved here. It was not sent to clickmart.lk.</div>}
      <div className="invoice">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div><img src="https://clickmart.lk/wp-content/uploads/2024/10/clickmart-blue-logo1.png" alt="ClickMart" style={{ height: 26 }} />
            <div style={{ color: 'var(--muted-fg)', marginTop: 8 }}>clickmart.lk</div></div>
          <div style={{ textAlign: 'right' }}><div className="stamp">PAID · {o.payment_method}</div><div className="eyebrow" style={{ marginBottom: 6, marginTop: 10 }}>Invoice</div><h2 style={{ fontSize: 26 }}>{o.order_ref}</h2><div style={{ color: 'var(--muted-fg)' }}>{o.order_date}</div></div>
        </div>
        <div style={{ margin: '28px 0' }}>
          <div className="eyebrow">Billed to</div>
          <b>{o.customer_name || 'Walk-in customer'}</b>{o.customer_phone && <div style={{ color: 'var(--muted-fg)' }}>{o.customer_phone}</div>}{o.customer_email && <div style={{ color: 'var(--muted-fg)' }}>{o.customer_email}</div>}
        </div>
        <table className="invt"><thead><tr><th>Item</th><th className="r">Amount (LKR)</th></tr></thead><tbody>
          <tr><td>{o.product_name}</td><td className="r">{fmt(Number(o.selling_price))}</td></tr>
          {fee > 0 && <tr><td className="m">{o.payment_method} fee ({Number(o.fee_rate)}%)</td><td className="r">{fmt(fee)}</td></tr>}
          {Number(o.delivery_charge) > 0 && <tr><td className="m">Delivery &amp; packing</td><td className="r">{fmt(Number(o.delivery_charge))}</td></tr>}
          <tr><td style={{ fontWeight: 700 }}>Total</td><td className="r" style={{ fontWeight: 700, fontSize: 18 }}>{fmt(Number(o.invoice_amount))}</td></tr>
        </tbody></table>
        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', color: 'var(--muted-fg)' }}>
          <span>Paid via <b style={{ color: 'var(--foreground)' }}>{o.payment_method}</b>{soldBy && <> · Served by <b style={{ color: 'var(--foreground)' }}>{soldBy}</b></>}</span><span>Thank you for shopping with ClickMart.</span>
        </div>
      </div>
      {o.woo_order_id && <div className="noprint" style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}><StatusButtons id={o.id} current={o.woo_status ?? null} statuses={statuses} action={setOrderStatus} /></div>}
      <div className="noprint" style={{ textAlign: 'center' }}><PrintButton /></div>
    </>
  );
}
