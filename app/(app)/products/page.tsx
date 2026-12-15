import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { currentCosts } from '@/lib/costs';
import { fmt, today } from '@/lib/calc';
import { saveProductCosts, syncProducts } from '@/app/actions';
import ConfirmSubmit from '@/components/ConfirmSubmit';

export const metadata = { title: 'Products' };
export const maxDuration = 60; // the website sync can take a while

const PAGE = 40;

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; saved?: string; filled?: string; synced?: string; err?: string }> }) {
  await requireSession();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const db = admin();
  let query = db.from('products').select('woo_id,name,sku,price,type,parent_id', { count: 'exact' }).eq('active', true).neq('type', 'variable').order('name').range((page - 1) * PAGE, page * PAGE - 1);
  for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) query = query.ilike('name', `%${w.replace(/[%_\\,()]/g, '')}%`);
  const { data: items, count, error } = await query;
  const keys = (items ?? []).map((p: any) => Number(p.woo_id));
  const now = today();
  const [costs, hist, last] = await Promise.all([
    keys.length ? currentCosts(keys, now) : Promise.resolve(new Map<number, number | null>()),
    keys.length ? db.from('product_costs').select('woo_id,cost,effective_from,set_by_email,created_at').in('woo_id', keys).order('effective_from', { ascending: false }) : Promise.resolve({ data: [] as any[] }),
    db.from('products').select('synced_at').order('synced_at', { ascending: false }).limit(1),
  ]);
  const history = new Map<number, any[]>();
  (hist.data ?? []).forEach((h: any) => history.set(Number(h.woo_id), [...(history.get(Number(h.woo_id)) ?? []), h]));
  const who = (e?: string | null) => (e ? e.split('@')[0] : '');
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: number) => `/products?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  const back = href(page);
  const lastSync = last.data?.[0]?.synced_at as string | undefined;

  return (
    <>
      <div className="hero"><div><div className="eyebrow">Products</div><h1>Product costs</h1>
        <p>Set what each product costs us. A new cost applies to orders from the date you choose, and orders already saved keep the cost they have.</p></div>
        <form action={syncProducts}><button className="btn ghost">Sync from clickmart.lk</button></form></div>
      {sp.saved !== undefined && <div role="status" className="note ok" style={{ marginBottom: 14 }}>Saved {sp.saved} cost{sp.saved === '1' ? '' : 's'}.{Number(sp.filled) > 0 && ` ${sp.filled} order${sp.filled === '1' ? '' : 's'} that had no cost now have one.`}</div>}
      {sp.synced !== undefined && <div role="status" className="note ok" style={{ marginBottom: 14 }}>Read {sp.synced} products and variants from clickmart.lk.</div>}
      {sp.err && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>{sp.err}</div>}
      {error && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>The product tables are not set up yet. Run supabase/migration7.sql in Supabase, then press Sync.</div>}
      <form method="get" className="row" style={{ alignItems: 'flex-end', marginBottom: 12 }}>
        <div className="field" style={{ flex: 3 }}><label htmlFor="f-q">Search</label><input id="f-q" name="q" defaultValue={q} placeholder="Product or variant name" /></div>
        <div className="field"><button className="btn ghost">Search</button></div>
      </form>
      <form action={saveProductCosts}>
        <input type="hidden" name="back" value={back} />
        <div className="card" style={{ padding: 6, overflowX: 'auto' }}>
          <table className="t"><thead><tr><th>Product</th><th className="r">Price</th><th>Cost (LKR)</th><th className="r">Margin</th><th>Cost since</th></tr></thead>
            <tbody>{(items ?? []).map((p: any) => {
              const id = Number(p.woo_id); const c = costs.get(id) ?? null; const price = Number(p.price ?? 0); const h = history.get(id) ?? [];
              const cur = h.find((x) => String(x.effective_from).slice(0, 10) <= now);
              return (
                <tr key={id}>
                  <td>{p.name}{p.sku && <span className="m" style={{ marginLeft: 8, fontSize: 12 }}>{p.sku}</span>}</td>
                  <td className="r">{fmt(price)}</td>
                  <td><input name={`c_${id}`} type="number" step="0.01" min="0" inputMode="decimal" defaultValue={c ?? ''} placeholder="Not set" aria-label={`Cost of ${p.name}`} style={{ maxWidth: 160 }} />
                    <input type="hidden" name={`o_${id}`} value={c ?? ''} /></td>
                  <td className="r">{c !== null ? fmt(price - c) : <span className="chip warn">no cost</span>}</td>
                  <td className="m">{cur ? <details><summary style={{ cursor: 'pointer' }}>{String(cur.effective_from).slice(0, 10)}{cur.set_by_email ? ` · ${who(cur.set_by_email)}` : ''}</summary>
                    <div style={{ marginTop: 6, fontSize: 12 }}>{h.map((x) => <div key={x.effective_from}>{String(x.effective_from).slice(0, 10)}: {fmt(Number(x.cost))}{x.set_by_email ? ` (${who(x.set_by_email)})` : ''}</div>)}</div></details> : ''}</td>
                </tr>);
            })}
              {(items ?? []).length === 0 && <tr><td colSpan={5} className="m">{total === 0 && !q ? 'No products yet. Press "Sync from clickmart.lk" to read them from the website.' : 'No products match that search.'}</td></tr>}
            </tbody></table>
        </div>
        <div className="savebar2">
          <div className="field" style={{ margin: 0 }}><label htmlFor="f-from">Apply changed costs from</label><input id="f-from" type="date" name="from" defaultValue={now} required /></div>
          <ConfirmSubmit className="btn" message="Save the changed costs? They apply to orders dated from the chosen date onward. Orders that already have a cost keep it.">Save costs</ConfirmSubmit>
        </div>
      </form>
      <div className="pager">
        {page > 1 ? <Link className="btn ghost sm" href={href(page - 1)}>← Previous</Link> : <span />}
        <span className="m">{total ? `Page ${page} of ${pages} · ${total} products` : ''}{lastSync ? ` · synced ${lastSync.slice(0, 10)}` : ''}</span>
        {page < pages ? <Link className="btn ghost sm" href={href(page + 1)}>Next →</Link> : <span />}
      </div>
    </>
  );
}
