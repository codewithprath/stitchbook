-- Order item photos & sketches table + storage bucket

create table public.order_item_photos (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  url text not null,
  storage_path text not null,
  label text not null default 'reference_design',
  created_at timestamptz not null default now()
);

create index order_item_photos_item_idx
  on public.order_item_photos (order_item_id, created_at desc);

create index order_item_photos_label_idx
  on public.order_item_photos (label);

alter table public.order_item_photos enable row level security;

create policy "Owner full access on order_item_photos"
  on public.order_item_photos for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.order_item_photos to authenticated;

-- Public storage bucket for order photos and design sketches
insert into storage.buckets (id, name, public)
values ('order-photos', 'order-photos', true)
on conflict (id) do nothing;

create policy "Owner can upload order photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'order-photos' and auth.uid() is not null);

create policy "Owner can update order photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'order-photos' and auth.uid() is not null);

create policy "Owner can delete order photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'order-photos' and auth.uid() is not null);

create policy "Public read access for order photos"
  on storage.objects for select to public
  using (bucket_id = 'order-photos');

