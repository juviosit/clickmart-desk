create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  user_id uuid,
  email text,
  action text not null,
  detail text
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);

