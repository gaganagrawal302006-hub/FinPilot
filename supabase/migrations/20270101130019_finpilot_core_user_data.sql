create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'INR' check (currency = 'INR'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  description text not null,
  merchant text,
  category text not null,
  transaction_date date not null default current_date,
  payment_method text not null check (payment_method in ('cash', 'upi', 'card', 'bank_transfer', 'other')),
  source text not null default 'manual' check (source in ('manual', 'statement', 'receipt')),
  verification_status text not null default 'user_entered' check (verification_status in ('user_entered', 'statement_imported', 'receipt_supported')),
  has_receipt boolean not null default false,
  receipt_file_name text,
  receipt_path text,
  note text,
  possible_duplicate boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commitments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'bill' check (kind in ('bill', 'subscription', 'other')),
  category text not null default 'Other',
  expected_amount_minor bigint not null check (expected_amount_minor > 0),
  amount_mode text not null default 'fixed' check (amount_mode in ('fixed', 'variable')),
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'quarterly', 'yearly', 'custom')),
  custom_frequency_label text,
  next_due_date date not null,
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
  merchant text,
  note text,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  limit_minor bigint not null check (limit_minor > 0),
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  created_at timestamptz not null default now(),
  unique (user_id, category, month_key)
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_minor bigint not null check (target_minor > 0),
  current_minor bigint not null default 0 check (current_minor >= 0),
  target_date date not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_user_date_idx on public.transactions(user_id, transaction_date desc);
create index if not exists commitments_user_due_idx on public.commitments(user_id, next_due_date);
create index if not exists budgets_user_month_idx on public.budgets(user_id, month_key);
create index if not exists savings_goals_user_status_idx on public.savings_goals(user_id, status);

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.commitments enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;

drop policy if exists "Users manage their own profile" on public.profiles;
create policy "Users manage their own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users manage their own transactions" on public.transactions;
create policy "Users manage their own transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own commitments" on public.commitments;
create policy "Users manage their own commitments" on public.commitments
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own budgets" on public.budgets;
create policy "Users manage their own budgets" on public.budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own savings goals" on public.savings_goals;
create policy "Users manage their own savings goals" on public.savings_goals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.profiles, public.transactions, public.commitments, public.budgets, public.savings_goals from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.transactions, public.commitments, public.budgets, public.savings_goals to authenticated;

create or replace function public.handle_finpilot_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_finpilot_user_created() from public, anon, authenticated;
drop trigger if exists on_finpilot_user_created on auth.users;
create trigger on_finpilot_user_created
  after insert on auth.users
  for each row execute procedure public.handle_finpilot_user_created();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finpilot-receipts', 'finpilot-receipts', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read their own FinPilot receipts" on storage.objects;
create policy "Users read their own FinPilot receipts" on storage.objects
  for select to authenticated
  using (bucket_id = 'finpilot-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users upload their own FinPilot receipts" on storage.objects;
create policy "Users upload their own FinPilot receipts" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'finpilot-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users update their own FinPilot receipts" on storage.objects;
create policy "Users update their own FinPilot receipts" on storage.objects
  for update to authenticated
  using (bucket_id = 'finpilot-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'finpilot-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users delete their own FinPilot receipts" on storage.objects;
create policy "Users delete their own FinPilot receipts" on storage.objects
  for delete to authenticated
  using (bucket_id = 'finpilot-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
