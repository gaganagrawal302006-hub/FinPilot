-- Keep personal financial tables protected even from ordinary table owners.
-- The Supabase service_role remains a trusted server-side bypass role and must
-- never be exposed to browser clients.
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.transactions enable row level security;
alter table public.transactions force row level security;
alter table public.commitments enable row level security;
alter table public.commitments force row level security;
alter table public.budgets enable row level security;
alter table public.budgets force row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_goals force row level security;

-- Public/anonymous clients must not reach private financial tables.
revoke all on table
  public.profiles,
  public.transactions,
  public.commitments,
  public.budgets,
  public.savings_goals
from anon, public;

-- TRUNCATE is not filtered by row-level security. These additional table
-- privileges are not needed by the browser app, so remove them explicitly.
revoke truncate, references, trigger on table
  public.profiles,
  public.transactions,
  public.commitments,
  public.budgets,
  public.savings_goals
from authenticated;

-- Preserve the app's intended per-user CRUD operations. Ownership remains
-- restricted by the existing auth.uid() RLS policies.
grant select, insert, update, delete on table
  public.profiles,
  public.transactions,
  public.commitments,
  public.budgets,
  public.savings_goals
to authenticated;
