# Current Development Handoff

## Current state

- Active branch: `gagan/frontend`.
- Main and development have not been modified.
- Public landing page and signed-in application have separate navigation.
- Primary app navigation is Home, Activity, Bills, Savings and AI money guide. Settings is available from the account menu.
- The signed-in Home page shows an oversized piggy-bank visual and a monthly remaining-money estimate based on recorded income minus recorded expenses.
- Dark and light themes use coordinated accessible colors.
- No seeded financial records are created.

## Supabase backend

- Project: `FinPilot`
- Project ref: `jmpegqihlrmcijppyrax`
- Region: `ap-south-1`
- Migration `finpilot_core_user_data` applied.
- Migration `finpilot_ai_usage_limits` applied.
- Migration `finpilot_service_role_function_access` applied.
- Migration `finpilot_ai_usage_service_policy` applied.
- Tables: profiles, transactions, commitments, budgets, savings_goals and ai_usage_events.
- RLS is enabled on all finance tables. The security advisor returned no lints at the last check.
- Private Storage bucket: `finpilot-receipts`; object paths are scoped to the signed-in user's UUID.
- Edge Function: `money-coach`, active version 7, JWT verification enabled.

## Authentication and persistence

- Supabase email/password signup, sign-in, sign-out and password reset are implemented.
- Transactions, commitments, budgets and savings goals persist to Supabase.
- Optional receipt uploads use the private Storage bucket. If receipt upload fails, the expense can still be saved without it.
- CSV rows are parsed in the browser and confirmed transactions are saved to the signed-in user's database records.
- No finance data is stored in localStorage.

## AI money guide

- Uses the OpenAI Responses API through the authenticated `money-coach` Edge Function.
- Model: `gpt-6-luna`; requests set `store: false` and cap output tokens.
- The function verifies the caller, scopes database queries to that user's ID, and limits usage to 3 requests per minute and 20 per 24 hours.
- It sends category/month totals, active bills, budgets and savings-goal progress. It does not send transaction descriptions, merchant names, receipts or bank credentials.
- Required manual setup: add `OPENAI_API_KEY` as a Supabase Edge Function secret. Do not put this key in Vite variables or GitHub.

## Required local setup

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Then verify:

```powershell
npm run typecheck
npm run lint
npm run build
```

Configure Supabase Auth email provider and local redirect URL as described in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

## Remaining verification

- Run typecheck, ESLint and production build on the local Windows checkout after pulling.
- Complete signup, email verification, sign-in, password reset and sign-out in a browser.
- Verify that two separate accounts cannot read each other's rows.
- Add and refresh a ₹35 cash expense and an ₹80 auto-rickshaw expense without receipts.
- Verify optional receipt upload and CSV import.
- Add the OpenAI API secret and test the AI guide with real user-entered records.
- Complete mobile and dark-theme browser QA before merging or deploying.

## Known limitations

- Automatic bank connections and live statement sync are not available.
- PDF text extraction is not implemented; CSV import is supported.
- Payment reconciliation is not yet persisted as a full database workflow.
- The AI guide remains unavailable until the OpenAI API key is configured.