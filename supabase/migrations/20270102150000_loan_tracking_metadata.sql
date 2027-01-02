-- Structured loan metadata. Existing transactions remain unchanged.
alter table public.transactions
  add column if not exists loan_recipient text,
  add column if not exists loan_repayment_expectation text,
  add column if not exists loan_expected_repayment_date date,
  add column if not exists related_loan_transaction_id uuid;

alter table public.transactions
  add constraint transactions_loan_repayment_expectation_check
  check (
    loan_repayment_expectation is null
    or loan_repayment_expectation in ('unknown', 'expected', 'not_expected')
  );

alter table public.transactions
  add constraint transactions_related_loan_transaction_id_fkey
  foreign key (related_loan_transaction_id)
  references public.transactions(id)
  on delete set null;

create index if not exists transactions_related_loan_transaction_id_idx
  on public.transactions (related_loan_transaction_id)
  where related_loan_transaction_id is not null;

create index if not exists transactions_loan_recipient_idx
  on public.transactions (user_id, lower(loan_recipient))
  where category = 'Loans' and type = 'expense';
