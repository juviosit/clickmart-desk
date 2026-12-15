'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Icon from './Icon';

export type NavItem = { href: string; label: string; icon: string };
const active = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="nav">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={active(path, i.href) ? 'on' : ''}><Icon name={i.icon} />{i.label}</Link>
      ))}
    </nav>
  );
}

export function MobileBar({ items, more, email, signOut }: { items: NavItem[]; more: NavItem[]; email: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [a, b, c] = items;
  const tab = (i?: NavItem) => i && <Link key={i.href} href={i.href} className={active(path, i.href) ? 'on' : ''}><Icon name={i.icon} />{i.label}</Link>;
  return (
    <>
      <div className="mbar">
        {tab(a)}{tab(b)}
        <Link href="/sales/new" className="fab" aria-label="New sale"><Icon name="plus" /></Link>
        {tab(c)}
        <button className="tab" onClick={() => setOpen(true)}><Icon name="more" />More</button>
      </div>
      <div className={`sheet ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div className="panel" onClick={(e) => e.stopPropagation()}>
          <div className="who">{email}</div>
          {more.map((i) => <Link key={i.href} href={i.href} onClick={() => setOpen(false)}><Icon name={i.icon} />{i.label}</Link>)}
          <form action={signOut}><button type="submit"><Icon name="logout" />Sign out</button></form>
        </div>
      </div>
    </>
  );
}
