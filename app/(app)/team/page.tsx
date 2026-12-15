import { requireOwner } from '@/lib/auth';
import { addUser, resetUserPassword } from '@/app/actions';
import { admin } from '@/lib/supabase/admin';

export const metadata = { title: 'Team' };

export default async function Team({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  await requireOwner();
  const { u } = await searchParams;
  const { data: users } = await admin().from('profiles').select('id,email,role').order('role');
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Team</div><h1>Who can sign in</h1><p>Add partners and reset their passwords.</p></div></div>

      <div className="card" >
        <div className="eyebrow">Accounts</div>
        {u && <div className={`note ${['added','reset'].includes(u) ? 'ok' : 'bad'}`} style={{ marginBottom: 14 }}>{u === 'added' ? 'User added.' : u === 'reset' ? 'Password changed.' : u === 'weak' ? 'Use an email and a password of 10+ characters.' : 'That did not work. The email may already exist.'}</div>}
        {(users ?? []).map((x) => (
          <form key={x.id} action={resetUserPassword} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
            <input type="hidden" name="id" value={x.id} />
            <span style={{ minWidth: 240 }}><b>{x.email}</b> <span style={{ color: 'var(--muted-fg)' }}>({x.role})</span></span>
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
