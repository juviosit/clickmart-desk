import { admin } from './supabase/admin';

/** Records who did what. Never blocks the action if the log table is missing. */
export async function audit(who: { id: string; email: string }, action: string, detail = '') {
  try { await admin().from('audit_log').insert({ user_id: who.id, email: who.email, action, detail: detail.slice(0, 500) }); } catch { /* ignore */ }
}
