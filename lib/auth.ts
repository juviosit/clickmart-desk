import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';
import { admin } from './supabase/admin';

export const OWNER_EMAIL = process.env.OWNER_EMAIL || 'devinda@juvios.com';

export type Profile = { id: string; email: string; full_name: string | null; role: 'owner' | 'partner' };

// Cached per request: the layout and the page share one lookup instead of repeating it.
export const getSession = cache(async () => {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await admin().from('profiles').select('*').eq('id', user.id).maybeSingle();
  return profile ? { user, profile: profile as Profile } : null;
});
export async function requireSession() {
  const s = await getSession();
  if (!s) redirect('/login?e=noaccess');
  return s;
}
export async function requireOwner() {
  const s = await requireSession();
  if (s.profile.role !== 'owner') redirect('/');
  return s;
}
