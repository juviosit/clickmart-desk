import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { searchProducts } from '@/lib/woo';

export async function GET(req: Request) {
  if (!(await getSession())) return NextResponse.json([], { status: 401 });
  const q = new URL(req.url).searchParams.get('q') || '';
  if (q.trim().length < 2) return NextResponse.json([]);
  const { items, debug } = await searchProducts(q.trim());
  return NextResponse.json(items, { headers: { 'x-woo-debug': debug } });
}
