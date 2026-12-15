-- Website (WooCommerce) order sync
alter table public.orders add column if not exists woo_status text;
create unique index if not exists orders_woo_order_id_key on public.orders (woo_order_id) where woo_order_id is not null;
