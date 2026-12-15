-- Migration 2: receipts/reference on expenses, opening balances, wipe imported sheet data.
alter table public.expenses add column if not exists reference text;
alter table public.expenses add column if not exists receipt_image text;
alter table public.expenses add column if not exists has_receipt boolean generated always as (receipt_image is not null) stored;

create table if not exists public.balances (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  partner_amount numeric(12,2) not null,
  owner_amount numeric(12,2) not null,
  note text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.balances enable row level security;
grant all on public.balances to service_role;

delete from public.orders;
delete from public.expenses;

insert into public.balances (label, partner_amount, owner_amount, note)
select 'Opening balance up to 30 Nov 2026', 31097.95, 21770.95,
  'Kasun: 21,770.95 share + 9,327.00 reimbursements. Owner: 21,770.95 share. Settled from the sheet; ledger starts fresh from December.'
where not exists (select 1 from public.balances);
