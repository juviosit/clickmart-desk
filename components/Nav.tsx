'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from './Icon';

export type NavItem = { href: string; label: string; icon: string; badge?: number };
const active = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={active(path, i.href) ? 'on' : ''} aria-current={active(path, i.href) ? 'page' : undefined}><Icon name={i.icon} />{i.label}{i.badge ? <span className="badge" aria-label={`${i.badge} need attention`}>{i.badge}</span> : null}</Link>
      ))}
    </nav>
  );
}

export function MobileBar({ items, more, email, signOut }: { items: NavItem[]; more: NavItem[]; email: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [a, b, c] = items;
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  useEffect(() => setOpen(false), [path]);
  const tab = (i?: NavItem) => i && <Link key={i.href} href={i.href} className={active(path, i.href) ? 'on' : ''} aria-current={active(path, i.href) ? 'page' : undefined}><Icon name={i.icon} />{i.label}{i.badge ? <span className="badge" aria-label={`${i.badge} need attention`}>{i.badge}</span> : null}</Link>;
  return (
    <>
      <nav className="mbar" aria-label="Primary">
        {tab(a)}{tab(b)}
        <Link href="/sales/new" className="fab" aria-label="New sale"><Icon name="plus" /></Link>
        {tab(c)}
        <button className="tab" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}><Icon name="more" />More</button>
      </nav>
      <div className={`sheet ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div className="panel" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
          <div className="who">{email}</div>
          {more.map((i) => <Link key={i.href} href={i.href} onClick={() => setOpen(false)}><Icon name={i.icon} />{i.label}</Link>)}
          <form action={signOut}><button type="submit"><Icon name="logout" />Sign out</button></form>
        </div>
      </div>
    </>
  );
}
