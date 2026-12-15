'use client';
import { usePathname, useSearchParams } from 'next/navigation';

type S = { slug: string; name: string };
const MAIN = ['processing', 'completed'];
const OTHER = ['pending', 'on-hold', 'cancelled', 'refunded', 'failed'];

export default function StatusButtons({ id, current, statuses, action }: { id: string; current: string | null; statuses: S[]; action: (fd: FormData) => void }) {
  const path = usePathname();
  const sp = useSearchParams();
  const q = new URLSearchParams(sp.toString()); q.delete('t'); q.delete('err');
  const back = path + (q.toString() ? `?${q}` : '');
  const cur = current || 'processing';
  const label = (slug: string) => statuses.find((s) => s.slug === slug)?.name || slug.replace(/-/g, ' ');
  // Quick buttons: Processing, Completed and any custom stage (e.g. At Courier). Standard "problem" states sit under More.
  const quick = statuses.filter((s) => !OTHER.includes(s.slug) && s.slug !== cur).sort((a, b) => (MAIN.includes(a.slug) ? 0 : -1) - (MAIN.includes(b.slug) ? 0 : -1));
  const more = statuses.filter((s) => OTHER.includes(s.slug) && s.slug !== cur);
  const btn = (s: S) => <button key={s.slug} name="status" value={s.slug} className="btn ghost sm">{s.name}</button>;
  return (
    <form action={action} className="stbtns">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <span className={`chip ${['cancelled', 'refunded', 'failed', 'pending', 'on-hold'].includes(cur) ? 'warn' : 'ok'}`}>{label(cur)}</span>
      {quick.map(btn)}
      {more.length > 0 && (
        <details className="stmore"><summary className="btn ghost sm">More</summary><div>{more.map(btn)}</div></details>
      )}
    </form>
  );
}
