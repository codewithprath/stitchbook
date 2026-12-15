-- Karigar (outside worker) module: karigars, work types, jobs, and part payments

create table if not exists public.karigars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  speciality text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.karigar_work_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  default_rate numeric(12, 2) not null default 0 check (default_rate >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.karigar_work_types (name, default_rate, is_active)
values
  ('Pico/Fall', 60, true),
  ('Hooks and Eyes', 20, true),
  ('Tarpai', 40, true),
  ('Embroidery/Hand work', 150, true),
  ('Other', 0, true)
on conflict (name) do nothing;

create table if not exists public.karigar_jobs (
  id uuid primary key default gen_random_uuid(),
  karigar_id uuid not null references public.karigars(id) on delete restrict,
  work_type_id uuid not null references public.karigar_work_types(id) on delete restrict,
  order_id uuid references public.orders(id) on delete set null,
  order_item_id uuid references public.order_items(id) on delete set null,
  given_date date not null default current_date,
  due_date date,
  returned_date date,
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  rate numeric(12, 2) not null default 0 check (rate >= 0),
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  status text not null default 'given' check (status in ('given', 'returned', 'paid')),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  paid_date date,
  payment_mode public.payment_mode,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.karigar_payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.karigar_jobs(id) on delete cascade,
  karigar_id uuid not null references public.karigars(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  mode public.payment_mode not null default 'cash',
  paid_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

-- Indexes on foreign keys and dates
create index if not exists karigar_jobs_karigar_id_idx
  on public.karigar_jobs (karigar_id, given_date desc);

create index if not exists karigar_jobs_order_id_idx
  on public.karigar_jobs (order_id);

create index if not exists karigar_jobs_work_type_id_idx
  on public.karigar_jobs (work_type_id);

create index if not exists karigar_jobs_due_date_idx
  on public.karigar_jobs (due_date);

create index if not exists karigar_jobs_status_idx
  on public.karigar_jobs (status);

create index if not exists karigar_payments_job_id_idx
  on public.karigar_payments (job_id);

create index if not exists karigar_payments_karigar_id_idx
  on public.karigar_payments (karigar_id, paid_on desc);

create index if not exists karigar_payments_paid_on_idx
  on public.karigar_payments (paid_on desc);

-- RLS for authenticated owner only
alter table public.karigars enable row level security;
alter table public.karigar_work_types enable row level security;
alter table public.karigar_jobs enable row level security;
alter table public.karigar_payments enable row level security;

create policy "Owner full access on karigars"
  on public.karigars for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on karigar_work_types"
  on public.karigar_work_types for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on karigar_jobs"
  on public.karigar_jobs for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Owner full access on karigar_payments"
  on public.karigar_payments for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.karigars to authenticated;
grant select, insert, update, delete on public.karigar_work_types to authenticated;
grant select, insert, update, delete on public.karigar_jobs to authenticated;
grant select, insert, update, delete on public.karigar_payments to authenticated;
