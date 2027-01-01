# Supabase

FinPilot's Supabase project stores accounts and finance records. It does not run AI inference.

- Project ref: `jmpegqihlrmcijppyrax`
- Region: `ap-south-1`
- Core migration: `finpilot_core_user_data`.
- AI usage counter migrations were superseded by `finpilot_remove_hosted_ai_usage`.
- Finance tables have per-user RLS.
- Receipt bucket `finpilot-receipts` is private and user-folder scoped.
- The legacy `money-coach` Edge Function is retired and returns HTTP 410; the app no longer calls it.

See [../docs/SUPABASE_SETUP.md](../docs/SUPABASE_SETUP.md) for local setup and the zero-API browser-local AI design.

Never commit service-role keys. FinPilot does not require an OpenAI, Gemini, Groq or other AI inference API key.