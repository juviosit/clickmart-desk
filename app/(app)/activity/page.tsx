import { requireOwner } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';

export const metadata = { title: 'Activity' };

export default async function Activity() {
  await requireOwner();
  const { data, error } = await admin().from('audit_log').select('at,email,action,detail').order('at', { ascending: false }).limit(200);
  const when = (a: string) => new Date(a).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Security</div><h1>Activity</h1><p>Who changed sales, costs, settings and accounts. The latest 200 entries.</p></div></div>
      {error && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>The activity log is not set up yet. Run supabase/migration7.sql.</div>}
      <div className="card" style={{ padding: 6, overflowX: 'auto' }}>
        <table className="t"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
          <tbody>{(data ?? []).map((r: any, i: number) => (
            <tr key={i}><td className="m">{when(r.at)}</td><td>{String(r.email || '').split('@')[0]}</td><td><span className="chip">{r.action}</span></td><td className="m">{r.detail}</td></tr>))}
            {(data ?? []).length === 0 && <tr><td colSpan={4} className="m">Nothing recorded yet.</td></tr>}</tbody></table>
      </div>
    </>
  );
}
