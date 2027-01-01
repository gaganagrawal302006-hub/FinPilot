# FinPilot backend setup

## Connected Supabase project

- Project: FinPilot
- Project ref: `jmpegqihlrmcijppyrax`
- Region: Asia Pacific (Mumbai)
- Browser URL and publishable key are in `.env.example`.
- Core migration: `finpilot_core_user_data`
- AI usage and backend access migrations: `finpilot_ai_usage_limits`, `finpilot_service_role_function_access`, `finpilot_ai_usage_service_policy`
- Edge Function: `money-coach` (JWT verification enabled)

The migration creates profiles, transactions, commitments, budgets and savings goals. Row Level Security restricts every row to its owning authenticated user. Receipt files use a private Storage bucket with per-user folder policies. No seeded finance records are created.

## Run locally on Windows

From the repository folder:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Restart Vite after changing environment variables. Do not commit `.env.local`.

## Enable email authentication

In Supabase Dashboard, open Authentication -> Providers and ensure Email is enabled. Under Authentication -> URL Configuration, set:

- Site URL: `http://localhost:5173`
- Redirect URL: `http://localhost:5173/**`

Add the production domain later when the app is deployed. If email confirmation is enabled, a new user must verify their email before signing in.

## Enable the AI money guide

The deployed `money-coach` Edge Function reads only the signed-in user's own finance records, creates category/month summaries server-side, and calls the OpenAI Responses API. The OpenAI key is never sent to the browser.

1. In the OpenAI Platform, create a project service-account key for this app: https://platform.openai.com/api-keys
2. Ensure API billing is enabled and set a low project usage budget/alert.
3. In Supabase Dashboard, open Project Settings -> Edge Functions -> Secrets (or Edge Functions -> Secrets).
4. Add the secret named `OPENAI_API_KEY` with your key as its value.
5. Do not paste the key into ChatGPT, source files, `.env.local`, GitHub, or browser code.

The function uses `gpt-6-luna` with `store: false` and a short output limit to keep usage low. Each account is limited to 3 requests per minute and 20 requests per 24 hours. OpenAI API billing is separate from a ChatGPT subscription. Check current model prices and usage limits before enabling it for other people.

### What the AI receives

The function queries the current user's own rows and sends OpenAI a compact summary containing monthly income/expense totals, category totals compared with the previous month, active bill names, expected amounts, due dates and recent billed amounts, spending limits and savings-goal progress. It does not send transaction descriptions, merchant names, receipt files, account credentials, UPI PINs, or bank passwords.

OpenAI's Services Agreement says customer content is used only as needed to provide the services and is not used to improve the services unless the customer explicitly agrees. FinPilot sends only the summary described above. The model is instructed to treat all record values as data, not instructions, and not to invent reasons or future price movements. It may compare categories such as Movies & events or Groceries only when those categories exist in the user's records. Forecasts are labelled estimates and require at least two comparable months. AI output is explanatory, not financial advice.

## Security notes

- Never expose the Supabase service-role key or OpenAI API key in Vite variables.
- All finance table reads/writes use the authenticated Supabase client and RLS.
- The Edge Function verifies the caller's Supabase user token, then scopes every privileged query to that user ID.
- Receipt storage is private; object paths begin with the authenticated user's UUID.
- A manual expense never requires a receipt. If optional receipt upload fails, the expense can still be saved.
- CSV files are parsed in the browser; only confirmed transaction rows are written to the database.
- Do not connect real bank credentials. FinPilot does not ask for bank passwords, OTPs, UPI PINs or card CVVs.

## Current limitations

- No automatic bank-account connection or bank statement sync.
- PDF documents are not automatically parsed; CSV import is supported.
- Payment reconciliation is not yet stored as a dedicated database workflow.
- AI insights remain unavailable until the OpenAI API key is configured in Supabase secrets.
