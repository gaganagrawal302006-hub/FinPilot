-- Structured loan metadata. Existing transactions remain unchanged.
alter table public.transactions
  add column if not exists loan_recipient text,
  add column if not exists loan_repayment_expectation text,
  add column if not exists loan_expected_repayment_date date,
  add column if not exists related_loan_transaction_id uuid;

-- A composite key lets PostgreSQL enforce that a repayment and its loan
-- belong to the same account, not merely that the referenced UUID exists.
alter table public.transactions
  add constraint transactions_user_id_id_unique unique (user_id, id);

alter table public.transactions
  add constraint transactions_loan_repayment_expectation_check
  check (
    loan_repayment_expectation is null
    or loan_repayment_expectation in ('unknown', 'expected', 'not_expected')
  );

alter table public.transactions
  add constraint transactions_loan_metadata_shape_check
  check (
    (
      category = 'Loans'
      and type = 'expense'
      and nullif(btrim(loan_recipient), '') is not null
      and loan_repayment_expectation is not null
      and (loan_expected_repayment_date is null or loan_repayment_expectation = 'expected')
      and related_loan_transaction_id is null
    )
    or
    (
      category <> 'Loans'
      and loan_recipient is null
      and loan_repayment_expectation is null
      and loan_expected_repayment_date is null
    )
  );

alter table public.transactions
  add constraint transactions_loan_repayment_shape_check
  check (
    (related_loan_transaction_id is null and category <> 'Loan repayments')
    or
    (related_loan_transaction_id is not null and type = 'income' and category = 'Loan repayments')
  );

alter table public.transactions
  add constraint transactions_related_loan_transaction_id_fkey
  foreign key (user_id, related_loan_transaction_id)
  references public.transactions(user_id, id)
  on delete no action
  deferrable initially deferred;

-- Enforce that the same-account target is specifically a loan expense and
-- that the total of all linked repayments never exceeds its principal.
-- SECURITY INVOKER is intentional: the user's existing RLS policy remains active.
create or replace function public.validate_transaction_loan_repayment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  original_amount_minor bigint;
  already_repaid_minor bigint;
begin
  if tg_op = 'UPDATE'
     and old.type = 'expense'
     and old.category = 'Loans'
     and (new.type <> 'expense' or new.category <> 'Loans')
     and exists (
       select 1 from public.transactions as repayments
       where repayments.user_id = old.user_id
         and repayments.related_loan_transaction_id = old.id
     ) then
    raise exception 'A loan with recorded repayments cannot be changed into a non-loan transaction.';
  end if;

  if new.related_loan_transaction_id is not null then
    select original_loan.amount_minor
      into original_amount_minor
    from public.transactions as original_loan
    where original_loan.user_id = new.user_id
      and original_loan.id = new.related_loan_transaction_id
      and original_loan.type = 'expense'
      and original_loan.category = 'Loans'
    for update;

    if not found then
      raise exception 'A loan repayment must reference an existing loan expense owned by the same account.';
    end if;

    select coalesce(sum(repayments.amount_minor), 0)
      into already_repaid_minor
    from public.transactions as repayments
    where repayments.user_id = new.user_id
      and repayments.related_loan_transaction_id = new.related_loan_transaction_id
      and repayments.id <> new.id;

    if already_repaid_minor + new.amount_minor > original_amount_minor then
      raise exception 'The linked loan repayments cannot exceed the original loan principal.';
    end if;
  end if;

  return new;
end;
$$;

create trigger transactions_validate_loan_repayment
before insert or update of user_id, type, category, amount_minor, related_loan_transaction_id
on public.transactions
for each row
execute function public.validate_transaction_loan_repayment();

create index if not exists transactions_related_loan_transaction_id_idx
  on public.transactions (user_id, related_loan_transaction_id)
  where related_loan_transaction_id is not null;

create index if not exists transactions_loan_recipient_idx
  on public.transactions (user_id, lower(loan_recipient))
  where category = 'Loans' and type = 'expense';
