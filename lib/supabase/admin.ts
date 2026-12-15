import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Server-only. All data access in this app goes through the server using this client,
// after the user's session and role have been checked.
let client: SupabaseClient<any, 'public', any> | null = null;
export function admin() {
  if (client) return client;
  client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
