'use client';
import { useEffect, useRef, useState } from 'react';
import OrderCosts from './OrderCosts';

type P = { id: number; name: string; permalink: string; price: number; image: string | null; cost?: number | null };
type Init = {
  id?: string; order_date: string; order_ref?: string | null; product_name: string; product_url?: string | null;
  woo_product_id?: number | null; payment_method: string; selling_price: number; cost: number; delivery_charge: number;
  customer_name?: string | null; customer_phone?: string | null; customer_email?: string | null; notes?: string | null;
};

export default function SaleForm({
  action, settings, isOwner, init, mode,
}: {
  action: (fd: FormData) => void;
  settings: { fees: Record<string, number>; delivery: number };
  isOwner: boolean; init: Init; mode: 'new' | 'edit';
}) {
  const [name, setName] = useState(init.product_name);
  const [url, setUrl] = useState(init.product_url ?? '');
  const [wooId, setWooId] = useState<number | ''>(init.woo_product_id ?? '');
  const [price, setPrice] = useState(String(init.selling_price || ''));
  const [method, setMethod] = useState(init.payment_method);
  const [delivery, setDelivery] = useState(String(init.delivery_charge));
  const [autoCost, setAutoCost] = useState<number | null>(null); // product's cost from the cost table
  const [results, setResults] = useState<P[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<any>(null);

  useEffect(() => {
    if (!open || name.trim().length < 2) { setResults([]); return; }
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`/api/products?q=${encodeURIComponent(name)}`); setResults(await r.json()); } catch { setResults([]); }
    }, 250);
  }, [name, open]);

  const p = Number(price) || 0;
  const rate = settings.fees[method] ?? 0;
  const fee = Math.round(p * rate) / 100;
  const inv = p + fee + (Number(delivery) || 0);
  const money = (n: number) => n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <form action={action} className="grid g2 saleform" style={{ alignItems: 'start' }}>
      {init.id && <input type="hidden" name="id" value={init.id} />}
      <input type="hidden" name="product_url" value={url} />
      <input type="hidden" name="woo_product_id" value={wooId} />
      <div className="card">
        <div className="field picker">
          <label htmlFor="f-product_name">Product (search clickmart.lk)</label>
          <input id="f-product_name" name="product_name" required value={name} autoComplete="off"
            onChange={(e) => { setName(e.target.value); setWooId(''); setUrl(''); setAutoCost(null); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Start typing a product name…" />
          {open && results.length > 0 && (
            <div className="list">
              {results.map((r) => (
                <div key={r.id} className="item" onMouseDown={() => { setName(r.name); setUrl(r.permalink); setWooId(r.id); setPrice(String(r.price)); setAutoCost(r.cost ?? null); setOpen(false); }}>
                  {r.image ? <img src={r.image} alt="" /> : <img alt="" />}
                  <div><div style={{ fontWeight: 600 }}>{r.name}</div><div style={{ color: 'var(--muted-fg)', fontSize: 12 }}>LKR {money(r.price)}{r.cost != null ? ` · cost ${money(r.cost)}` : ''}</div></div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="row">
          <div className="field"><label htmlFor="f-order_date">Date</label><input id="f-order_date" type="date" name="order_date" required defaultValue={init.order_date} /></div>
          <div className="field"><label htmlFor="f-order_ref">Order / invoice ref</label><input id="f-order_ref" name="order_ref" defaultValue={init.order_ref ?? ''} placeholder="Auto if empty" /></div>
        </div>
        <div className="row">
          <div className="field"><label htmlFor="f-payment_method">Payment method</label>
            <select id="f-payment_method" name="payment_method" value={method} onChange={(e) => setMethod(e.target.value)}>
              {Object.keys(settings.fees).map((m) => <option key={m}>{m}</option>)}
            </select></div>
          <div className="field"><label htmlFor="f-selling_price">Selling price (LKR)</label><input id="f-selling_price" name="selling_price" type="number" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        </div>
        <div className="row">
          <div className="field"><label htmlFor="f-cost">Cost from supplier (LKR)</label>
            <input id="f-cost" name="cost" type="number" step="0.01" defaultValue={init.cost || ''} placeholder={autoCost !== null ? `Auto: ${money(autoCost)}` : '0'} aria-describedby="cost-hint" />
            <div id="cost-hint" className="m" style={{ fontSize: 12, marginTop: 4 }}>{autoCost !== null ? 'Leave blank to use the product cost on the sale date.' : 'Blank = taken from the Products cost table if one is set.'}</div></div>
          <div className="field"><label htmlFor="f-delivery_charge">Delivery &amp; packing (LKR)</label><input id="f-delivery_charge" name="delivery_charge" type="number" step="0.01" value={delivery} onChange={(e) => setDelivery(e.target.value)} /></div>
        </div>
        <div className="row full">
          <div className="field"><label htmlFor="f-customer_name">Customer name</label><input id="f-customer_name" name="customer_name" defaultValue={init.customer_name ?? ''} /></div>
          <div className="field"><label htmlFor="f-customer_phone">Customer phone</label><input id="f-customer_phone" name="customer_phone" type="tel" inputMode="tel" defaultValue={init.customer_phone ?? ''} /></div>
          <div className="field"><label htmlFor="f-customer_email">Customer email</label><input id="f-customer_email" name="customer_email" type="email" inputMode="email" autoCapitalize="off" defaultValue={init.customer_email ?? ''} placeholder="blank = shop@clickmart.lk" /></div>
        </div>
        <div className="field"><label htmlFor="f-notes">Notes</label><textarea id="f-notes" name="notes" rows={2} defaultValue={init.notes ?? ''} /></div>
        {mode === 'new' && <OrderCosts isOwner={isOwner} />}
        {mode === 'new' && (
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', textTransform: 'none', letterSpacing: 0, fontFamily: 'inherit', fontSize: 13, color: 'var(--foreground)' }}>
            <input type="checkbox" name="sync_site" defaultChecked style={{ width: 'auto' }} /> Also create this order on clickmart.lk and email the customer their order (blank email = shop@clickmart.lk, and an invoice is shown for you to hand over)
          </label>
        )}
      </div>
      <div className="card preview" style={{ position: 'sticky', top: 20 }}>
        <div className="eyebrow">Invoice preview</div>
        <table className="t"><tbody>
          <tr><td className="m">Product price</td><td className="r">{money(p)}</td></tr>
          <tr><td className="m">{method} fee ({rate}%)</td><td className="r">{money(fee)}</td></tr>
          <tr><td className="m">Delivery &amp; packing</td><td className="r">{money(Number(delivery) || 0)}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Customer pays</td><td className="r" style={{ fontWeight: 700, fontSize: 18 }}>LKR {money(inv)}</td></tr>
        </tbody></table>
        <button className="btn saveinline" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>{mode === 'new' ? 'Save sale & open invoice' : 'Save changes'}</button>
      </div>
      <div className="savebar">
        <div><small>Customer pays</small><b>LKR {money(inv)}</b></div>
        <button className="btn">{mode === 'new' ? 'Save sale' : 'Save changes'}</button>
      </div>
    </form>
  );
}
