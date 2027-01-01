# Migration conventions

The following migrations are applied to the FinPilot Supabase project and are committed here for reproducibility:

1. `20270101130019_finpilot_core_user_data.sql` — profiles, transactions, commitments, budgets, savings goals, RLS, user profile trigger and private receipt Storage.
2. `20270101131032_finpilot_ai_usage_limits.sql` — private per-user AI request counters.
3. `20270101131204_finpilot_service_role_function_access.sql` — trusted Edge Function table access.
4. `20270101131300_finpilot_ai_usage_service_policy.sql` — service-role-only access policy for AI usage logs.

## Rules

1. Review SQL before applying it.
2. Never edit an already-applied migration; create a follow-up migration.
3. Prefer additive, reversible changes.
4. Add RLS policies with new user-owned tables.
5. Test ownership boundaries with at least two users.
6. Never seed financial records into user accounts.
