# Migration conventions

The following migrations are applied to the FinPilot Supabase project:

1. `20270101130019_finpilot_core_user_data.sql` — finance tables, RLS, user profile trigger and private receipt Storage.
2. `20270101131032_finpilot_ai_usage_limits.sql` — historical hosted-AI usage counter table (subsequently removed).
3. `20270101131204_finpilot_service_role_function_access.sql` — trusted backend table access.
4. `20270101131300_finpilot_ai_usage_service_policy.sql` — historical service-role policy for the usage counter (subsequently removed).
5. `20270101131420_finpilot_remove_hosted_ai_usage.sql` — removes unused hosted-AI counters. No finance records are affected.

## Rules

1. Review SQL before applying it.
2. Never edit an already-applied migration; create a follow-up migration.
3. Prefer additive, reversible changes.
4. Add RLS policies with new user-owned tables.
5. Test ownership boundaries with at least two users.
6. Never seed financial records into user accounts.