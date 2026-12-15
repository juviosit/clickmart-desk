import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth';
import { refCount } from '@/lib/data';
import { supabaseServer } from '@/lib/supabase/server';
import { SideNav, MobileBar, type NavItem } from '@/components/Nav';
import TableLabels from '@/components/TableLabels';
import Icon from '@/components/Icon';
import Busy from '@/components/Busy';
import { Suspense } from 'react';

async function signOut() {
  'use server';
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect('/login');
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireSession();
  const owner = profile.role === 'owner';
  const need = await refCount(user.id, owner);
  const main: NavItem[] = [
    { href: '/', label: 'Overview', icon: 'home' },
    { href: '/sales', label: 'Sales', icon: 'sales' },
    { href: '/expenses', label: 'Expenses', icon: 'expenses', badge: need },
  ];
  const rest: NavItem[] = [
    { href: '/products', label: 'Products', icon: 'products' },
    ...(owner ? [{ href: '/payouts', label: 'Payouts', icon: 'payouts' }, { href: '/team', label: 'Team', icon: 'team' }, { href: '/settings', label: 'Settings', icon: 'settings' }, { href: '/activity', label: 'Activity', icon: 'activity' }] : []),
    { href: '/account', label: 'Account', icon: 'account' },
  ];
  return (
    <div className="shell">
      <a href="#main" className="skip">Skip to content</a>
      <aside className="side">
        <div className="brand"><img src="/ck-mark-96.png" alt="" width={32} height={32} /><b>CM Desk</b></div>
        <SideNav items={[...main, ...rest]} />
        <div className="who">
          <div><b>{profile.email}</b>{owner ? 'Owner' : 'Partner'}</div>
          <form action={signOut}><button className="btn ghost sm" aria-label="Sign out"><Icon name="logout" /></button></form>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          <div className="mlogo"><img src="/ck-mark-96.png" alt="" width={32} height={32} />CM Desk</div>
          <div className="crumb">ClickMart Finance Desk</div>
          <div className="sp" />
          <Link href="/sales/new" className="btn desk-only"><Icon name="plus" />New sale</Link>
        </header>
        <main className="main" id="main" tabIndex={-1}>
          {!owner && need > 0 && <Link href="/expenses?need=1" className="banner" role="alert"><b>{need} expense{need === 1 ? ' needs' : 's need'} a reference.</b> Tap to add a note or photos.</Link>}
          {children}
        </main>
      </div>
      <MobileBar items={main} more={rest} email={profile.email} signOut={signOut} />
      <TableLabels />
      <Suspense fallback={null}><Busy /></Suspense>
    </div>
  );
}
