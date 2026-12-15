import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';

async function signOut() {
  'use server';
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect('/login');
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireSession();
  const owner = profile.role === 'owner';
  const items = [
    ['/', 'Overview'], ['/sales', 'Sales'], ['/expenses', 'Expenses'],
    ...(owner ? [['/payouts', 'Payouts'], ['/team', 'Team'], ['/settings', 'Settings']] : []),
    ['/account', 'Account'],
  ];
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <img src="https://clickmart.lk/wp-content/uploads/2024/10/clickmart-blue-logo1.png" alt="ClickMart" />
          <span className="tag">DESK</span>
        </div>
        <nav className="nav">
          {items.map(([href, label]) => (
            <Link key={href} href={href}><span className="dot" />{label}</Link>
          ))}
        </nav>
        <Link href="/sales/new" className="btn" style={{ justifyContent: 'center', marginTop: 10 }}>+ New sale</Link>
        <div className="who">
          <b>{profile.full_name || profile.email}</b>
          {owner ? 'Owner' : 'Partner'}
          <form action={signOut} style={{ marginTop: 10 }}><button className="btn ghost sm">Sign out</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
