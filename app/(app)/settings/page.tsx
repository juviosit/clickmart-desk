import { requireOwner } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { saveSettings } from '@/app/actions';
import { wooConfigured } from '@/lib/woo';

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireOwner();
  const s = await getSettings();
  const { saved } = await searchParams;
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Settings</div><h1>Rates &amp; rules</h1><p>Changes apply to new and edited sales. Existing sales keep the rate they were logged with.</p></div></div>
      {saved && <div className="note ok" style={{ marginBottom: 14 }}>Settings saved.</div>}
      <form action={saveSettings} className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="eyebrow">Payment fees added to the customer price (%)</div>
          {Object.entries(s.fees).map(([m, v]) => (
            <div className="field" key={m}><label>{m}</label><input name={`fee_${m}`} type="number" step="0.01" defaultValue={v} /></div>
          ))}
        </div>
        <div className="card">
          <div className="eyebrow">Business rules</div>
          <div className="field"><label>Delivery &amp; packing per order (LKR)</label><input name="delivery" type="number" step="0.01" defaultValue={s.delivery} /></div>
          <div className="field"><label>Company capital set aside from net, after expenses (%)</label><input name="capitalPct" type="number" step="0.01" defaultValue={s.capitalPct} /></div>
          <div className="field"><label>Partner share of what is left after capital (%)</label><input name="partnerShare" type="number" step="0.01" defaultValue={s.partnerShare} /></div>
          <div className="field"><label>Partner name (on payout PDFs)</label><input name="partnerName" defaultValue={s.partnerName} /></div>
          <button className="btn">Save settings</button>
          <div className="note" style={{ marginTop: 16 }}>Website connection: {wooConfigured() ? 'WooCommerce key found. Cash sales can be created on clickmart.lk.' : 'no WooCommerce key yet. Product search works; creating orders on the site needs WC_KEY and WC_SECRET in Vercel.'}</div>
        </div>
      </form>
    </>
  );
}
