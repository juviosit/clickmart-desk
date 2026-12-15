-- Migration 3: recurring monthly expenses.
create table if not exists public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  category text,
  amount numeric(12,2) not null,
  paid_by text not null default 'company' check (paid_by in ('company','owner','partner')),
  start_month date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.recurring_expenses enable row level security;
grant all on public.recurring_expenses to service_role;
alter table public.expenses add column if not exists recurring_id uuid references public.recurring_expenses(id) on delete set null;
alter table public.expenses drop constraint if exists expenses_recurring_unique;
alter table public.expenses add constraint expenses_recurring_unique unique (recurring_id, expense_date);
