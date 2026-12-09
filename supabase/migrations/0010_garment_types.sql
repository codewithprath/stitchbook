-- Dynamic Garment Types table, presets, field lists, and foreign key references

-- 1. Create garment_types table
create table if not exists public.garment_types (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists garment_types_sort_idx
  on public.garment_types (sort_order, created_at);

alter table public.garment_types enable row level security;

create policy "Owner full access on garment_types"
  on public.garment_types for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.garment_types to authenticated;

-- 2. Add optional hint column to measurement_field_defs
alter table public.measurement_field_defs
  add column if not exists hint text;

-- 3. Seed existing 5 presets + 11 extra presets
insert into public.garment_types (key, label, sort_order, is_active, is_custom)
values
  ('blouse', 'Blouse', 1, true, false),
  ('princess_cut', 'Princess Cut', 2, true, false),
  ('punjabi', 'Punjabi', 3, true, false),
  ('salwar', 'Salwar', 4, true, false),
  ('one_piece', 'One-piece', 5, true, false),
  ('lehenga', 'Lehenga', 6, true, false),
  ('anarkali', 'Anarkali', 7, true, false),
  ('kurti', 'Kurti', 8, true, false),
  ('churidar', 'Churidar', 9, true, false),
  ('patiala', 'Patiala', 10, true, false),
  ('saree_fall_pico', 'Saree Fall/Pico', 11, true, false),
  ('gown', 'Gown', 12, true, false),
  ('shirt', 'Shirt', 13, true, false),
  ('trouser', 'Trouser', 14, true, false),
  ('kids_frock', 'Kids Frock', 15, true, false),
  ('petticoat', 'Petticoat', 16, true, false)
on conflict (key) do nothing;

-- 4. Backfill any pre-existing garment_type keys so FK constraints never fail
insert into public.garment_types (key, label, sort_order, is_active, is_custom)
select distinct
  src.garment_type,
  initcap(replace(src.garment_type, '_', ' ')),
  100,
  true,
  true
from (
  select garment_type from public.measurement_field_defs
  union
  select garment_type from public.measurement_sets
  union
  select garment_type from public.order_items
) as src
where src.garment_type is not null
  and trim(src.garment_type) <> ''
on conflict (key) do nothing;

-- 5. Seed sensible measurement field lists for the 11 new presets
insert into public.measurement_field_defs (garment_type, key, label, sort_order, is_custom, is_active)
values
  -- Lehenga
  ('lehenga', 'lehenga_length', 'Lehenga Length', 1, false, true),
  ('lehenga', 'waist', 'Waist', 2, false, true),
  ('lehenga', 'hip', 'Hip', 3, false, true),
  ('lehenga', 'flair', 'Flair', 4, false, true),
  ('lehenga', 'blouse_length', 'Blouse Length', 5, false, true),
  ('lehenga', 'shoulder', 'Shoulder', 6, false, true),
  ('lehenga', 'bust', 'Bust', 7, false, true),
  ('lehenga', 'sleeve_length', 'Sleeve Length', 8, false, true),
  ('lehenga', 'arm_round', 'Arm Round', 9, false, true),
  ('lehenga', 'neck_front', 'Neck Front', 10, false, true),
  ('lehenga', 'neck_back', 'Neck Back', 11, false, true),

  -- Anarkali
  ('anarkali', 'full_length', 'Full Length', 1, false, true),
  ('anarkali', 'shoulder', 'Shoulder', 2, false, true),
  ('anarkali', 'bust', 'Bust', 3, false, true),
  ('anarkali', 'waist', 'Waist', 4, false, true),
  ('anarkali', 'hip', 'Hip', 5, false, true),
  ('anarkali', 'yoke_length', 'Yoke Length', 6, false, true),
  ('anarkali', 'sleeve_length', 'Sleeve Length', 7, false, true),
  ('anarkali', 'arm_round', 'Arm Round', 8, false, true),
  ('anarkali', 'neck_front', 'Neck Front', 9, false, true),
  ('anarkali', 'neck_back', 'Neck Back', 10, false, true),
  ('anarkali', 'flair', 'Flair', 11, false, true),

  -- Kurti
  ('kurti', 'full_length', 'Full Length', 1, false, true),
  ('kurti', 'shoulder', 'Shoulder', 2, false, true),
  ('kurti', 'bust', 'Bust', 3, false, true),
  ('kurti', 'waist', 'Waist', 4, false, true),
  ('kurti', 'hip', 'Hip', 5, false, true),
  ('kurti', 'sleeve_length', 'Sleeve Length', 6, false, true),
  ('kurti', 'arm_round', 'Arm Round', 7, false, true),
  ('kurti', 'neck_front', 'Neck Front', 8, false, true),
  ('kurti', 'neck_back', 'Neck Back', 9, false, true),
  ('kurti', 'slit_length', 'Slit Length', 10, false, true),

  -- Churidar
  ('churidar', 'churidar_length', 'Churidar Length', 1, false, true),
  ('churidar', 'waist', 'Waist', 2, false, true),
  ('churidar', 'hip', 'Hip', 3, false, true),
  ('churidar', 'thigh', 'Thigh', 4, false, true),
  ('churidar', 'knee', 'Knee', 5, false, true),
  ('churidar', 'calf', 'Calf', 6, false, true),
  ('churidar', 'mohri', 'Ankle / Mohri', 7, false, true),

  -- Patiala
  ('patiala', 'salwar_length', 'Salwar Length', 1, false, true),
  ('patiala', 'waist', 'Waist', 2, false, true),
  ('patiala', 'hip', 'Hip', 3, false, true),
  ('patiala', 'belt_length', 'Belt Length', 4, false, true),
  ('patiala', 'mohri', 'Bottom / Mohri', 5, false, true),

  -- Saree Fall/Pico
  ('saree_fall_pico', 'saree_length', 'Saree Length', 1, false, true),
  ('saree_fall_pico', 'fall_length', 'Fall Length', 2, false, true),
  ('saree_fall_pico', 'blouse_piece', 'Blouse Piece Length', 3, false, true),

  -- Gown
  ('gown', 'full_length', 'Full Length', 1, false, true),
  ('gown', 'shoulder', 'Shoulder', 2, false, true),
  ('gown', 'bust', 'Bust', 3, false, true),
  ('gown', 'waist', 'Waist', 4, false, true),
  ('gown', 'hip', 'Hip', 5, false, true),
  ('gown', 'yoke_length', 'Yoke Length', 6, false, true),
  ('gown', 'sleeve_length', 'Sleeve Length', 7, false, true),
  ('gown', 'arm_round', 'Arm Round', 8, false, true),
  ('gown', 'neck_front', 'Neck Front', 9, false, true),
  ('gown', 'neck_back', 'Neck Back', 10, false, true),

  -- Shirt
  ('shirt', 'full_length', 'Full Length', 1, false, true),
  ('shirt', 'shoulder', 'Shoulder', 2, false, true),
  ('shirt', 'chest', 'Chest', 3, false, true),
  ('shirt', 'waist', 'Waist', 4, false, true),
  ('shirt', 'sleeve_length', 'Sleeve Length', 5, false, true),
  ('shirt', 'cuff', 'Cuff', 6, false, true),
  ('shirt', 'collar', 'Collar / Neck', 7, false, true),

  -- Trouser
  ('trouser', 'trouser_length', 'Trouser Length', 1, false, true),
  ('trouser', 'waist', 'Waist', 2, false, true),
  ('trouser', 'hip', 'Hip', 3, false, true),
  ('trouser', 'thigh', 'Thigh', 4, false, true),
  ('trouser', 'knee', 'Knee', 5, false, true),
  ('trouser', 'hem', 'Bottom / Hem', 6, false, true),
  ('trouser', 'inseam', 'Crotch / Inseam', 7, false, true),

  -- Kids Frock
  ('kids_frock', 'full_length', 'Full Length', 1, false, true),
  ('kids_frock', 'shoulder', 'Shoulder', 2, false, true),
  ('kids_frock', 'chest', 'Chest', 3, false, true),
  ('kids_frock', 'waist', 'Waist', 4, false, true),
  ('kids_frock', 'yoke_length', 'Yoke Length', 5, false, true),
  ('kids_frock', 'sleeve_length', 'Sleeve Length', 6, false, true),
  ('kids_frock', 'neck', 'Neck', 7, false, true),

  -- Petticoat
  ('petticoat', 'full_length', 'Length', 1, false, true),
  ('petticoat', 'waist', 'Waist', 2, false, true),
  ('petticoat', 'hip', 'Hip', 3, false, true),
  ('petticoat', 'flair', 'Flair / Bottom', 4, false, true)
on conflict (garment_type, key) do nothing;

-- 6. Add foreign keys from garment_type columns to garment_types(key)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'measurement_field_defs_garment_type_fkey'
  ) then
    alter table public.measurement_field_defs
      add constraint measurement_field_defs_garment_type_fkey
      foreign key (garment_type) references public.garment_types(key)
      on update cascade on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'measurement_sets_garment_type_fkey'
  ) then
    alter table public.measurement_sets
      add constraint measurement_sets_garment_type_fkey
      foreign key (garment_type) references public.garment_types(key)
      on update cascade on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'order_items_garment_type_fkey'
  ) then
    alter table public.order_items
      add constraint order_items_garment_type_fkey
      foreign key (garment_type) references public.garment_types(key)
      on update cascade on delete restrict;
  end if;
end $$;

-- 7. Add indexes on garment_type reference columns
create index if not exists measurement_sets_garment_idx
  on public.measurement_sets (garment_type);

create index if not exists order_items_garment_idx
  on public.order_items (garment_type);
