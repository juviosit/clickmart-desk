'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// On phones, tables render as cards; this copies each column heading onto its cells as a label.
export default function TableLabels() {
  const path = usePathname();
  useEffect(() => {
    document.querySelectorAll('table.t').forEach((t) => {
      t.querySelectorAll('thead th').forEach((h) => h.setAttribute('scope', 'col'));
      const heads = Array.from(t.querySelectorAll('thead th')).map((h) => (h.textContent || '').trim());
      t.querySelectorAll('tbody tr').forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => { if (!td.hasAttribute('colspan')) td.setAttribute('data-label', heads[i] || ''); });
      });
    });
  }, [path]);
  return null;
}
