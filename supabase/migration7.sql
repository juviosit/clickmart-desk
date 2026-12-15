-- Migration 7: product catalogue with dated costs, order line items, and an activity log.

create table if not exists public.products (
  woo_id bigint primary key,            -- WooCommerce product id, or variation id for a variant
  parent_id bigint,                     -- set for variants
  name text not null,
  sku text,
  type text,                            -- simple | variable | variation
  price numeric(12,2),
  permalink text,
  image text,
  active boolean not null default true,
  synced_at timestamptz not null default now()
);
create index if not exists products_name_idx on public.products (lower(name));

-- Every cost change is a new row. A cost applies to orders dated on or after its effective_from date,
-- until a later row replaces it. Older orders keep the cost they were saved with.
create table if not exists public.product_costs (
  id uuid primary key default gen_random_uuid(),
  woo_id bigint not null,
  cost numeric(12,2) not null check (cost >= 0),
  effective_from date not null,
  set_by uuid,
  set_by_email text,
  created_at timestamptz not null default now(),
  unique (woo_id, effective_from)
);
create index if not exists product_costs_lookup_idx on public.product_costs (woo_id, effective_from desc);

alter table public.orders add column if not exists woo_lines jsonb;   -- [{ "key": 123, "qty": 2 }]

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  user_id uuid,
  email text,
  action text not null,
  detail text
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);

alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.audit_log enable row level security;
grant all on public.products, public.product_costs, public.audit_log to service_role;
