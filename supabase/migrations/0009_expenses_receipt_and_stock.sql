-- Add optional receipt_url to expenses + create products and stock_transactions tables

alter table public.expenses
  add column if not exists receipt_url text;

create type public.product_category as enum ('fabric', 'top', 'kurti', 'accessory');
create type public.stock_tx_type as enum ('sale', 'restock');

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category public.product_category not null default 'fabric',
  unit text not null default 'piece',
  cost_price numeric(10, 2) not null default 0 check (cost_price >= 0),
  selling_price numeric(10, 2) not null default 0 check (selling_price >= 0),
  quantity_in_stock numeric(10, 2) not null default 0 check (quantity_in_stock >= 0),
  low_stock_level numeric(10, 2) not null default 5 check (low_stock_level >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.stock_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  type public.stock_tx_type not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit_price numeric(10, 2) not null default 0 check (unit_price >= 0),
  total_amount numeric(10, 2) not null default 0 check (total_amount >= 0),
  mode public.payment_mode not null default 'cash',
  customer_id uuid references public.customers(id) on delete set null,
  tx_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists stock_transactions_product_idx
  on public.stock_transactions (product_id, tx_date desc);

create index if not exists stock_transactions_date_idx
  on public.stock_transactions (tx_date desc);

alter table public.products enable row level security;
alter table public.stock_transactions enable row level security;

create policy "Owner full access on products"
  on public.products for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on stock_transactions"
  on public.stock_transactions for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.stock_transactions to authenticated;

