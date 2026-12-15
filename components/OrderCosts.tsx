'use client';
import { useState } from 'react';
import PhotoField from './PhotoField';

type Row = { k: number; desc: string; amt: string };
const money = (n: number) => n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Costs that belong to this one order (delivery, packaging...). Saved to Expenses and linked to the sale.
export default function OrderCosts({ isOwner }: { isOwner: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [n, setN] = useState(1);
  const add = (desc = '') => { setRows((r) => [...r, { k: n, desc, amt: '' }]); setN(n + 1); };
  const set = (k: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.k === k ? { ...x, ...patch } : x)));
  const total = rows.reduce((a, r) => a + (Number(r.amt) || 0), 0);
  return (
    <fieldset className="costs">
      <legend>Costs for this order</legend>
      <p className="m" style={{ margin: '0 0 10px', fontSize: 13 }}>Courier, packaging, fuel and so on. They are added to Expenses and linked to this sale.{!isOwner && ' They are recorded as paid by you and reimbursed.'}</p>
      {rows.map((r, i) => (
        <div className="costrow" key={r.k}>
          <input name="exp_desc" aria-label={`Cost ${i + 1} description`} placeholder="e.g. Courier" value={r.desc} onChange={(e) => set(r.k, { desc: e.target.value })} />
          <input name="exp_amt" aria-label={`Cost ${i + 1} amount (LKR)`} type="number" step="0.01" min="0" inputMode="decimal" placeholder="Amount" value={r.amt} onChange={(e) => set(r.k, { amt: e.target.value })} />
          {isOwner && (
            <select name="exp_by" aria-label={`Cost ${i + 1} paid by`} defaultValue="company">
              <option value="company">Company</option><option value="owner">Owner (reimburse)</option><option value="partner">Partner (reimburse)</option>
            </select>
          )}
          <button type="button" className="btn ghost sm" aria-label={`Remove cost ${i + 1}`} onClick={() => setRows((x) => x.filter((y) => y.k !== r.k))}>Remove</button>
        </div>
      ))}
      <div className="costadd">
        <button type="button" className="btn ghost sm" onClick={() => add('Delivery')}>+ Delivery</button>
        <button type="button" className="btn ghost sm" onClick={() => add('Packaging')}>+ Packaging</button>
        <button type="button" className="btn ghost sm" onClick={() => add('')}>+ Other</button>
        {total > 0 && <span className="m" style={{ marginLeft: 'auto' }}>Total LKR {money(total)}</span>}
      </div>
      {rows.length > 0 && <PhotoField label="Reference photos for these costs (receipts, delivery slip)" />}
    </fieldset>
  );
}
