# Migration conventions

Store ordered SQL migration files here, for example 20270101090000_initial_finance_schema.sql.

1. Review SQL before applying it.
2. Never edit an already-applied migration; create a follow-up migration.
3. Prefer additive, reversible changes.
4. Add RLS policies with new user-owned tables.
5. Test ownership boundaries with at least two users.
6. Never seed real financial data.
