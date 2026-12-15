'use client';
import { useEffect, useRef, useState } from 'react';

type P = { id: number; name: string; permalink: string; price: number; image: string | null };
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
          <label>Product (search clickmart.lk)</label>
          <input name="product_name" required value={name} autoComplete="off"
            onChange={(e) => { setName(e.target.value); setWooId(''); setUrl(''); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Start typing a product name…" />
          {open && results.length > 0 && (
            <div className="list">
              {results.map((r) => (
                <div key={r.id} className="item" onMouseDown={() => { setName(r.name); setUrl(r.permalink); setWooId(r.id); setPrice(String(r.price)); setOpen(false); }}>
                  {r.image ? <img src={r.image} alt="" /> : <img alt="" />}
                  <div><div style={{ fontWeight: 600 }}>{r.name}</div><div style={{ color: 'var(--muted-fg)', fontSize: 12 }}>LKR {money(r.price)}</div></div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="row">
          <div className="field"><label>Date</label><input type="date" name="order_date" required defaultValue={init.order_date} /></div>
          <div className="field"><label>Order / invoice ref</label><input name="order_ref" defaultValue={init.order_ref ?? ''} placeholder="Auto if empty" /></div>
        </div>
        <div className="row">
          <div className="field"><label>Payment method</label>
            <select name="payment_method" value={method} onChange={(e) => setMethod(e.target.value)}>
              {Object.keys(settings.fees).map((m) => <option key={m}>{m}</option>)}
            </select></div>
          <div className="field"><label>Selling price (LKR)</label><input name="selling_price" type="number" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        </div>
        <div className="row">
          {isOwner && <div className="field"><label>Cost from supplier (LKR)</label><input name="cost" type="number" step="0.01" defaultValue={init.cost || ''} placeholder="0" /></div>}
          <div className="field"><label>Delivery &amp; packing (LKR)</label><input name="delivery_charge" type="number" step="0.01" value={delivery} onChange={(e) => setDelivery(e.target.value)} /></div>
        </div>
        <div className="row full">
          <div className="field"><label>Customer name</label><input name="customer_name" defaultValue={init.customer_name ?? ''} /></div>
          <div className="field"><label>Customer phone</label><input name="customer_phone" type="tel" inputMode="tel" defaultValue={init.customer_phone ?? ''} /></div>
          <div className="field"><label>Customer email</label><input name="customer_email" type="email" inputMode="email" autoCapitalize="off" defaultValue={init.customer_email ?? ''} placeholder="blank = shop@clickmart.lk" /></div>
        </div>
        <div className="field"><label>Notes</label><textarea name="notes" rows={2} defaultValue={init.notes ?? ''} /></div>
        {mode === 'new' && method === 'Cash' && (
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', textTransform: 'none', letterSpacing: 0, fontFamily: 'inherit', fontSize: 13, color: 'var(--ink)' }}>
            <input type="checkbox" name="sync_site" defaultChecked style={{ width: 'auto' }} /> Also create this order on clickmart.lk, give the customer a website account and email them the order (if no email is entered, shop@clickmart.lk is used)
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', textTransform: 'none', letterSpacing: 0, fontFamily: 'inherit', fontSize: 13, color: 'var(--foreground)' }}>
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
