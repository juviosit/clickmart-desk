import { redirect } from 'next/navigation';
import { admin } from '@/lib/supabase/admin';
import { OWNER_EMAIL } from '@/lib/auth';
import { setupOwner } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function Setup({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { count } = await admin().from('profiles').select('id', { count: 'exact', head: true });
  if ((count ?? 0) > 0) redirect('/login');
  const { e } = await searchParams;
  return (
    <div className="login">
      <div className="card">
        <div className="logo"><img src="/ck-mark-96.png" alt="" width={32} height={32} />CM Desk</div>
        <h1 style={{ fontSize: 24, marginBottom: 6 }}>Create the owner account</h1>
        <p style={{ color: 'var(--muted-fg)', marginTop: 0 }}>Only <b>{OWNER_EMAIL}</b> can be set up here. This page closes once the account exists.</p>
        <form action={setupOwner}>
          <div className="field"><label htmlFor="f-email">Email</label><input id="f-email" name="email" type="email" required defaultValue={OWNER_EMAIL} /></div>
          <div className="field"><label htmlFor="f-password">Choose a password (10+ characters)</label><input id="f-password" name="password" type="password" minLength={10} required /></div>
          <div className="field"><label htmlFor="f-password2">Repeat password</label><input id="f-password2" name="password2" type="password" minLength={10} required /></div>
          {e && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>{e === 'match' ? 'Passwords do not match.' : e === 'email' ? 'That email is not allowed for setup.' : 'Could not create the account.'}</div>}
          <button className="btn" style={{ width: '100%', justifyContent: 'center' }}>Create owner account</button>
        </form>
      </div>
    </div>
  );
}
