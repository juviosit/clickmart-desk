'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Global click/submit guard.
 *  - A form can only be submitted once until the page changes (stops double orders).
 *  - Submit buttons show a busy state; links and forms show a progress bar straight away.
 */
export default function Busy() {
  const path = usePathname();
  const sp = useSearchParams();
  const [on, setOn] = useState(false);
  const timer = useRef<any>(null);
  const locked = useRef<Set<HTMLFormElement>>(new Set());

  const start = () => { setOn(true); clearTimeout(timer.current); timer.current = setTimeout(release, 20000); };
  const release = () => {
    setOn(false); clearTimeout(timer.current);
    locked.current.forEach((f) => { f.removeAttribute('data-busy'); f.querySelectorAll<HTMLButtonElement>('button[data-was-busy]').forEach((b) => { b.disabled = false; b.removeAttribute('data-was-busy'); }); });
    locked.current.clear();
  };

  // Navigation finished.
  useEffect(() => { release(); }, [path, sp]);

  useEffect(() => {
    const onSubmit = (e: Event) => {
      const f = e.target as HTMLFormElement;
      if (!(f instanceof HTMLFormElement) || f.method === 'get') return;
      if (f.hasAttribute('data-busy')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      f.setAttribute('data-busy', '1'); locked.current.add(f); start();
      requestAnimationFrame(() => f.querySelectorAll<HTMLButtonElement>('button:not([type=button])').forEach((b) => { b.disabled = true; b.setAttribute('data-was-busy', '1'); }));
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      start();
    };
    document.addEventListener('submit', onSubmit, true);
    document.addEventListener('click', onClick);
    return () => { document.removeEventListener('submit', onSubmit, true); document.removeEventListener('click', onClick); };
  }, []);

  return <div className={`busybar ${on ? 'on' : ''}`} aria-hidden />;
}
