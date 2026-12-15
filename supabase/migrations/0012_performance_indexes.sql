-- Performance indexes for foreign keys and frequently filtered/sorted columns
-- All statements are idempotent (IF NOT EXISTS).

create index if not exists orders_delivery_date_idx
  on public.orders (delivery_date);

create index if not exists orders_status_idx
  on public.orders (status);

create index if not exists orders_order_date_idx
  on public.orders (order_date desc);

create index if not exists orders_customer_id_idx
  on public.orders (customer_id);

create index if not exists order_items_order_id_idx
  on public.order_items (order_id);

create index if not exists order_items_measurement_set_id_idx
  on public.order_items (measurement_set_id);

create index if not exists payments_order_id_idx
  on public.payments (order_id);

create index if not exists payments_paid_on_idx
  on public.payments (paid_on desc);

create index if not exists measurement_sets_customer_id_idx
  on public.measurement_sets (customer_id);

create index if not exists customers_phone_idx
  on public.customers (phone);
