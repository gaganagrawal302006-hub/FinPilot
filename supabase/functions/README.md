# Supabase Edge Functions

FinPilot's money agent runs locally in the browser and does not use an AI inference Edge Function.

- The legacy `money-coach` endpoint is retired and returns HTTP 410.
- Do not add OpenAI, Gemini, Groq or other paid/hosted inference calls.
- Financial arithmetic and comparisons must remain deterministic and independently testable.
- Any future Edge Function must validate authentication, scope records to the requesting user and keep privileged keys server-side.
