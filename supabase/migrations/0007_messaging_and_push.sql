-- Add editable WhatsApp message templates to settings + push_subscriptions table

alter table public.settings
  add column if not exists msg_ready_template text not null default 'Your order #{no} is ready for pickup',
  add column if not exists msg_balance_template text not null default 'Balance of ₹{amount} is pending for order #{no}',
  add column if not exists msg_reminder_template text not null default 'Reminder: your delivery is on {date}';

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "Owner full access on push_subscriptions"
  on public.push_subscriptions for all to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select, insert, update, delete on public.push_subscriptions to authenticated;

