-- Migration 4: customer email on orders.
alter table public.orders add column if not exists customer_email text;
