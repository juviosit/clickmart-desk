-- ClickMart Desk schema. Run once in the Supabase SQL editor.
create sequence if not exists public.desk_seq start 1001;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'partner' check (role in ('owner','partner'))
);
create table if not exists public.settings (key text primary key, value jsonb not null);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null default ('DK-' || nextval('public.desk_seq')),
  order_date date not null,
  product_name text not null,
  product_url text,
  woo_product_id int,
  woo_order_id int,
  payment_method text not null,
  selling_price numeric(12,2) not null,
  cost numeric(12,2) not null default 0,
  cost_known boolean not null default true,
  fee_rate numeric(6,2) not null default 0,
  delivery_charge numeric(12,2) not null default 0,
  invoice_amount numeric(12,2) not null default 0,
  source text not null default 'manual',
  customer_name text, customer_phone text, notes text,
  created_by uuid, created_at timestamptz not null default now()
);
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null,
  description text not null,
  category text,
  amount numeric(12,2) not null,
  quantity int not null default 1,
  paid_by text not null default 'company' check (paid_by in ('company','owner','partner')),
  created_by uuid, created_at timestamptz not null default now()
);
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  period_from date not null, period_to date not null,
  amount_payable numeric(12,2) not null,
  snapshot jsonb not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.expenses enable row level security;
alter table public.payouts enable row level security;
-- No policies on purpose: the browser never reads tables directly. The server uses the service role.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, case when (select count(*) from public.profiles) = 0 then 'owner' else 'partner' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.settings (key, value) values ('app',
  '{"fees":{"Koko":12,"OnePay":6,"PayHere":6,"Bank Transfer":0,"Cash":0},"delivery":1000,"partnerShare":50,"partnerName":"Kasun"}')
on conflict (key) do nothing;
