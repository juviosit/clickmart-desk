import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { searchProducts } from '@/lib/woo';
import { admin } from '@/lib/supabase/admin';
import { currentCosts } from '@/lib/costs';
import { today } from '@/lib/calc';

// Product search for the sale form. Uses the synced catalogue (products and variants, with costs) and
// falls back to a live search of the website if the catalogue is empty.
export async function GET(req: Request) {
  if (!(await getSession())) return NextResponse.json([], { status: 401 });
  const q = new URL(req.url).searchParams.get('q') || '';
  if (q.trim().length < 2) return NextResponse.json([]);
  const words = q.trim().split(/\s+/).slice(0, 5).map((w) => w.replace(/[%_\\,()]/g, ''));
  try {
    let query = admin().from('products').select('woo_id,name,price,permalink,image').eq('active', true).neq('type', 'variable').order('name').limit(8);
    for (const w of words) if (w) query = query.ilike('name', `%${w}%`);
    const { data } = await query;
    if (data?.length) {
      const costs = await currentCosts(data.map((p: any) => Number(p.woo_id)), today());
      return NextResponse.json(data.map((p: any) => ({ id: Number(p.woo_id), name: p.name, permalink: p.permalink, price: Number(p.price ?? 0), image: p.image, cost: costs.get(Number(p.woo_id)) ?? null })), { headers: { 'x-woo-debug': 'catalogue' } });
    }
  } catch { /* catalogue not set up yet */ }
  const { items, debug } = await searchProducts(q.trim());
  let costs = new Map<number, number | null>();
  try { costs = await currentCosts(items.map((i) => i.id), today()); } catch { /* no cost table yet */ }
  return NextResponse.json(items.map((i) => ({ ...i, cost: costs.get(i.id) ?? null })), { headers: { 'x-woo-debug': debug } });
}
