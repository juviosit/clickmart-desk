import { requireOwner } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { saveSettings, addUser, resetUserPassword } from '@/app/actions';
import { admin } from '@/lib/supabase/admin';
import { wooConfigured } from '@/lib/woo';

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string; u?: string }> }) {
  await requireOwner();
  const s = await getSettings();
  const { saved, u } = await searchParams;
  const { data: users } = await admin().from('profiles').select('id,email,role').order('role');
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
      <div className="card" style={{ marginTop: 18 }}>
        <div className="eyebrow">Team access</div>
        {u && <div className={`note ${['added','reset'].includes(u) ? 'ok' : 'bad'}`} style={{ marginBottom: 14 }}>{u === 'added' ? 'User added.' : u === 'reset' ? 'Password changed.' : u === 'weak' ? 'Use an email and a password of 10+ characters.' : 'That did not work. The email may already exist.'}</div>}
        {(users ?? []).map((x) => (
          <form key={x.id} action={resetUserPassword} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
            <input type="hidden" name="id" value={x.id} />
            <span style={{ minWidth: 240 }}><b>{x.email}</b> <span style={{ color: 'var(--muted)' }}>({x.role})</span></span>
            <input name="password" type="password" minLength={10} placeholder="New password" style={{ maxWidth: 220 }} />
            <button className="btn ghost">Reset password</button>
          </form>
        ))}
        <form action={addUser} style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <input name="email" type="email" required placeholder="new.user@clickmart.lk" style={{ maxWidth: 260 }} />
          <input name="password" type="password" minLength={10} required placeholder="Password (10+ chars)" style={{ maxWidth: 220 }} />
          <button className="btn">Add partner</button>
        </form>
        <div className="note" style={{ marginTop: 12 }}>New users get the partner role: they can log sales and see history, not payouts or settings. They can change their own password under Account.</div>
      </div>
    </>
  );
}
