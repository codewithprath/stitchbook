-- Add delivery capacity and festival/holiday dates to boutique settings

alter table public.settings
  add column if not exists max_orders_per_day integer not null default 5 check (max_orders_per_day > 0),
  add column if not exists festival_dates jsonb not null default '[]'::jsonb;

