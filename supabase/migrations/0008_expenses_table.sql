-- Create expenses table for monthly income/expense & net profit reports

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text,
  amount numeric(10, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists expenses_date_idx
  on public.expenses (expense_date desc);

alter table public.expenses enable row level security;

create policy "Owner full access on expenses"
  on public.expenses for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.expenses to authenticated;

