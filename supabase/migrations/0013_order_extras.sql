-- Optional extra items on orders (lining, latkan, hooks, buttons, piping, etc.)

create table if not exists public.order_extras (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  name text not null,
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_extras_order_id_idx
  on public.order_extras (order_id);

alter table public.order_extras enable row level security;

create policy "Owner full access on order_extras"
  on public.order_extras for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.order_extras to authenticated;
