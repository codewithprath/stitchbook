-- StitchBook initial database schema
-- Single-user boutique management app with Row Level Security (RLS) on all tables.

-- Enums
create type public.measurement_unit as enum ('in', 'cm');

create type public.order_status as enum (
  'received',
  'cutting',
  'stitching',
  'ready',
  'delivered'
);

create type public.payment_mode as enum ('cash', 'upi', 'bank');

-- 1. Customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  notes text,
  created_at timestamptz not null default now()
);

create index customers_name_idx on public.customers using gin (to_tsvector('english', name));
create index customers_phone_idx on public.customers (phone);

-- 2. Measurement Field Definitions
create table public.measurement_field_defs (
  id uuid primary key default gen_random_uuid(),
  garment_type text not null,
  key text not null,
  label text not null,
  sort_order integer not null default 0,
  is_custom boolean not null default false,
  is_active boolean not null default true,
  constraint measurement_field_defs_garment_key_unique unique (garment_type, key)
);

create index measurement_field_defs_garment_idx
  on public.measurement_field_defs (garment_type, sort_order);

-- 3. Measurement Sets
create table public.measurement_sets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  garment_type text not null,
  unit public.measurement_unit not null default 'in',
  measured_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index measurement_sets_customer_idx
  on public.measurement_sets (customer_id, measured_on desc);

-- 4. Measurement Values
create table public.measurement_values (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.measurement_sets(id) on delete cascade,
  field_key text not null,
  values numeric[] not null default '{}',
  constraint measurement_values_set_field_unique unique (set_id, field_key)
);

create index measurement_values_set_idx on public.measurement_values (set_id);

-- 5. Orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no integer generated always as identity unique not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  order_date date not null default current_date,
  delivery_date date,
  status public.order_status not null default 'received',
  is_urgent boolean not null default false,
  discount numeric(10, 2) not null default 0 check (discount >= 0),
  paid_date date,
  created_at timestamptz not null default now()
);

create index orders_customer_idx on public.orders (customer_id);
create index orders_status_delivery_idx on public.orders (status, delivery_date);
create index orders_order_no_idx on public.orders (order_no desc);

-- 6. Order Items
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  garment_type text not null,
  description text,
  design_note text,
  price numeric(10, 2) not null default 0 check (price >= 0),
  measurement_set_id uuid references public.measurement_sets(id) on delete set null
);

create index order_items_order_idx on public.order_items (order_id);

-- 7. Payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  mode public.payment_mode not null default 'cash',
  paid_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create index payments_order_idx on public.payments (order_id);

-- 8. Settings (single row for the boutique owner)
create table public.settings (
  id integer primary key default 1 check (id = 1),
  boutique_name text not null default 'StitchBook',
  logo_url text,
  upi_id text,
  phone text,
  address text,
  receipt_footer text,
  pin_hash text,
  updated_at timestamptz not null default now()
);

insert into public.settings (id, boutique_name)
values (1, 'StitchBook')
on conflict (id) do nothing;

-- Enable Row Level Security on every table
alter table public.customers enable row level security;
alter table public.measurement_field_defs enable row level security;
alter table public.measurement_sets enable row level security;
alter table public.measurement_values enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;

-- Single-owner policies: only authenticated owner can read/write
create policy "Owner full access on customers"
  on public.customers for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on measurement_field_defs"
  on public.measurement_field_defs for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on measurement_sets"
  on public.measurement_sets for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on measurement_values"
  on public.measurement_values for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on orders"
  on public.orders for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on order_items"
  on public.order_items for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on payments"
  on public.payments for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on settings"
  on public.settings for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

