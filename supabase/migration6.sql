-- Migration 6: costs attached to a sale, several reference photos per expense, and "please add a reference" requests.
alter table public.expenses add column if not exists order_id uuid references public.orders(id) on delete set null;
alter table public.expenses add column if not exists img_count int not null default 0;
alter table public.expenses add column if not exists ref_requested_at timestamptz;
alter table public.expenses add column if not exists has_ref boolean generated always as
  (coalesce(btrim(reference), '') <> '' or receipt_image is not null or img_count > 0) stored;

create table if not exists public.expense_images (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  image text not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.expense_images enable row level security;
grant all on public.expense_images to service_role;

create index if not exists expense_images_expense_idx on public.expense_images (expense_id);
create index if not exists expenses_order_idx on public.expenses (order_id);
create index if not exists expenses_missing_ref_idx on public.expenses (created_by) where has_ref = false;
