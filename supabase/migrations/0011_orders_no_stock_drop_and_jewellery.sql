-- 1. Convert orders.order_no to editable integer + add starting_order_no setting
alter table public.orders
  alter column order_no drop identity if exists;

alter table public.settings
  add column if not exists starting_order_no integer not null default 1001 check (starting_order_no >= 1);

-- 2. Safely drop Fabric & Stock tables ONLY if they are empty
do $$
declare
  p_count integer := 0;
  s_count integer := 0;
begin
  if to_regclass('public.products') is not null then
    execute 'select count(*) from public.products' into p_count;
  end if;
  if to_regclass('public.stock_transactions') is not null then
    execute 'select count(*) from public.stock_transactions' into s_count;
  end if;

  if p_count = 0 and s_count = 0 then
    drop table if exists public.stock_transactions;
    drop table if exists public.products;
    drop type if exists public.stock_tx_type;
    drop type if exists public.product_category;
  else
    raise notice 'Skipped dropping products/stock_transactions because rows exist (products=%, stock_transactions=%)', p_count, s_count;
  end if;
end $$;

-- 3. Jewellery module tables
create table if not exists public.jewellery_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  sort_order integer not null default 0,
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.jewellery_categories (key, label, sort_order, is_custom)
values
  ('necklace', 'Necklace', 1, false),
  ('earrings', 'Earrings', 2, false),
  ('bangles', 'Bangles', 3, false),
  ('ring', 'Ring', 4, false),
  ('set', 'Set', 5, false),
  ('other', 'Other', 6, false)
on conflict (key) do nothing;

create table if not exists public.jewellery_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'necklace',
  item_code text,
  photo_path text,
  purchase_price numeric(12, 2) not null default 0 check (purchase_price >= 0),
  selling_price numeric(12, 2) not null default 0 check (selling_price >= 0),
  quantity_in_stock integer not null default 0 check (quantity_in_stock >= 0),
  low_stock_level integer not null default 3 check (low_stock_level >= 0),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.jewellery_purchases (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.jewellery_items(id) on delete restrict,
  supplier_name text not null,
  purchase_date date not null default current_date,
  quantity integer not null check (quantity > 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  total_cost numeric(12, 2) not null check (total_cost >= 0),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.jewellery_sales (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.jewellery_items(id) on delete restrict,
  sale_date date not null default current_date,
  quantity integer not null check (quantity > 0),
  selling_price numeric(12, 2) not null check (selling_price >= 0),
  cost_price numeric(12, 2) not null check (cost_price >= 0),
  channel text not null default 'Online',
  customer_id uuid references public.customers(id) on delete set null,
  mode public.payment_mode not null default 'upi',
  payment_status text not null default 'paid' check (payment_status in ('paid', 'pending')),
  amount_received numeric(12, 2) not null default 0 check (amount_received >= 0),
  note text,
  created_at timestamptz not null default now()
);

-- Indexes on foreign keys and dates
create index if not exists jewellery_items_category_idx
  on public.jewellery_items (category, is_active);

create index if not exists jewellery_purchases_item_idx
  on public.jewellery_purchases (item_id, purchase_date desc);

create index if not exists jewellery_purchases_date_idx
  on public.jewellery_purchases (purchase_date desc);

create index if not exists jewellery_sales_item_idx
  on public.jewellery_sales (item_id, sale_date desc);

create index if not exists jewellery_sales_date_idx
  on public.jewellery_sales (sale_date desc);

create index if not exists jewellery_sales_customer_idx
  on public.jewellery_sales (customer_id);

-- RLS for authenticated owner only
alter table public.jewellery_categories enable row level security;
alter table public.jewellery_items enable row level security;
alter table public.jewellery_purchases enable row level security;
alter table public.jewellery_sales enable row level security;

create policy "Owner full access on jewellery_categories"
  on public.jewellery_categories for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on jewellery_items"
  on public.jewellery_items for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on jewellery_purchases"
  on public.jewellery_purchases for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on jewellery_sales"
  on public.jewellery_sales for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.jewellery_categories to authenticated;
grant select, insert, update, delete on public.jewellery_items to authenticated;
grant select, insert, update, delete on public.jewellery_purchases to authenticated;
grant select, insert, update, delete on public.jewellery_sales to authenticated;

-- Private storage bucket for jewellery photos
insert into storage.buckets (id, name, public)
values ('jewellery-photos', 'jewellery-photos', false)
on conflict (id) do nothing;

create policy "Owner can view jewellery photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'jewellery-photos' and auth.uid() is not null);

create policy "Owner can upload jewellery photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'jewellery-photos' and auth.uid() is not null);

create policy "Owner can update jewellery photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'jewellery-photos' and auth.uid() is not null);

create policy "Owner can delete jewellery photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'jewellery-photos' and auth.uid() is not null);
