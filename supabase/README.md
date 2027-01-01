# Supabase

The FinPilot Supabase project is configured and the migrations are applied.

- Project ref: `jmpegqihlrmcijppyrax`
- Region: `ap-south-1`
- `finpilot_core_user_data`: profiles, transactions, commitments, budgets, savings goals, private receipt bucket and per-user RLS.
- `finpilot_ai_usage_limits`: private AI request usage counters.
- `finpilot_service_role_function_access` and `finpilot_ai_usage_service_policy`: restrict function usage logs to trusted backend access.
- `money-coach` Edge Function: active, JWT verification enabled, OpenAI-backed.

See [../docs/SUPABASE_SETUP.md](../docs/SUPABASE_SETUP.md) for local setup, Auth URL configuration and the required `OPENAI_API_KEY` secret.

Never commit service-role keys or AI API keys. Never remove or reset existing user data to apply frontend changes.