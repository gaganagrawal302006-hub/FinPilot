alter table public.profiles
  add column if not exists available_balance_minor bigint,
  add column if not exists balance_as_of_date date,
  add column if not exists minimum_reserve_minor bigint not null default 0,
  add column if not exists salary_payday_day smallint,
  add column if not exists expected_salary_minor bigint;

alter table public.profiles
  drop constraint if exists profiles_available_balance_nonnegative,
  add constraint profiles_available_balance_nonnegative
    check (available_balance_minor is null or available_balance_minor >= 0),
  drop constraint if exists profiles_balance_as_of_required,
  add constraint profiles_balance_as_of_required
    check (available_balance_minor is null or balance_as_of_date is not null),
  drop constraint if exists profiles_minimum_reserve_nonnegative,
  add constraint profiles_minimum_reserve_nonnegative
    check (minimum_reserve_minor >= 0),
  drop constraint if exists profiles_salary_payday_day_range,
  add constraint profiles_salary_payday_day_range
    check (salary_payday_day is null or (salary_payday_day between 1 and 31)),
  drop constraint if exists profiles_expected_salary_positive,
  add constraint profiles_expected_salary_positive
    check (expected_salary_minor is null or expected_salary_minor > 0);

comment on column public.profiles.available_balance_minor is
  'User-entered available funds in paise; not synced from a bank.';
comment on column public.profiles.balance_as_of_date is
  'Date on which the user last confirmed the available funds amount.';
comment on column public.profiles.minimum_reserve_minor is
  'User-selected minimum reserve that purchase planning should preserve.';
comment on column public.profiles.salary_payday_day is
  'Optional expected monthly salary day (1-31); historical salary transactions may be used when unset.';
comment on column public.profiles.expected_salary_minor is
  'Optional expected monthly salary amount in paise; historical salary transactions may be used when unset.';
