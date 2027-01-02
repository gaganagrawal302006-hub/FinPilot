# FinPilot backend and local AI setup

## Connected Supabase project

- Project: `FinPilot`
- Project ref: `jmpegqihlrmcijppyrax`
- Region: Asia Pacific (Mumbai)
- Browser URL and publishable key are in `.env.example`.
- Core finance migration: `finpilot_core_user_data`.
- RLS and private receipt policies are applied.
- The old hosted AI endpoint has been retired; it returns HTTP 410 and performs no inference calls.

The database stores profiles, transactions, commitments, budgets and savings goals. Row Level Security restricts finance rows to the signed-in owner. Receipt files use a private Storage bucket with per-user folder policies. No finance demo data is seeded.

## Run locally on Windows

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Restart Vite after changing environment variables. Do not commit `.env.local`.

## Enable email authentication

In Supabase Dashboard, open Authentication -> Providers and ensure Email is enabled. Under Authentication -> URL Configuration, set:

- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173/auth/callback` and `http://localhost:5173/**`

If email confirmation is enabled, a new user must verify their email before signing in.

## Hosted multi-model AI

FinPilot uses Groq-hosted AI for signed-in Pip conversations. No model download is required.

- Qwen 3.8 27B (`qwen/qwen3.8-27b`) is the primary multilingual model for intent understanding and safe typo/grammar normalization.
- GPT-OSS 120B (`openai/gpt-oss-120b`) is reserved for complex forecast, budget and savings-planning explanations.
- GPT-OSS 20B (`openai/gpt-oss-20b`) is the lightweight fallback for eligible model failures.
- Whisper Large V3 Turbo (`whisper-large-v3-turbo`) transcribes signed-in voice recordings through the authenticated Supabase Edge Function.

Deterministic parsing, validation, finance calculations and database writes remain authoritative. Model output cannot independently save or modify records.

### Configure after merging into main

In Supabase Dashboard → Edge Functions → Secrets for project `jmpegqihlrmcijppyrax`, add:

| Secret | Value |
|---|---|
| `PIP_AI_API_KEY` | Your Groq API key |
| `PIP_AI_BASE_URL` | `https://api.groq.com/openai/v1/chat/completions` |
| `PIP_AI_MODEL` | `qwen/qwen3.8-27b` |
| `PIP_AI_PLANNING_MODEL` | `openai/gpt-oss-120b` |
| `PIP_AI_FALLBACK_MODEL` | `openai/gpt-oss-20b` |
| `PIP_TRANSCRIPTION_MODEL` | `whisper-large-v3-turbo` |

Keep Groq on its Free plan and check the actual organization-level model limits at https://console.groq.com/settings/limits. The function tries a different configured chat model after eligible quota, unavailable-model or server errors; if all fail, Pip uses deterministic finance responses. Whisper quota exhaustion displays an error and typed input remains available. No paid tier is activated by the application.

Then deploy only the Edge Function from the merged main branch:

```powershell
cd D:\\GaganStuff\\Projects\\FinPilot
git switch main
git pull --ff-only origin main
npx supabase@latest login
npx supabase@latest functions deploy money-coach --project-ref jmpegqihlrmcijppyrax
```

No frontend API key or Vercel secret is needed. Never put Groq keys in Vite variables, frontend code, GitHub or chat. Voice recordings leave the browser and are sent to Groq for transcription; FinPilot does not persist them, but Groq's data-use terms apply. Receipt image OCR remains on-device.

## Security notes

- Never expose the Supabase service-role key in browser code.
- Finance database tables use RLS and are scoped to the authenticated user.
- Receipt storage is private; object paths begin with the authenticated user's UUID.
- Manual expenses never require a receipt. If optional receipt upload fails, the expense can still be saved.
- CSV files are parsed in the browser; only confirmed transaction rows are written to the database.
- No bank credentials, OTPs, UPI PINs or CVVs are requested.

## Current limitations

- No automatic bank-account connection or live bank statement sync.
- PDF documents are not automatically parsed; CSV import is supported.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- The language model may make mistakes; check the verified figures and original records.

## Local preview without creating an account

Run these commands in the repository root:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Open the local URL printed by Vite. The public Explore demo link or /preview route shows a read-only sample workspace with fictional activity, bills, spending limits, savings goals and a sample AI guide. The sample is not stored in Supabase and is not connected to anyone's account. Your real /app pages remain private and require a signed-in user.

If Vite chooses a port other than 5173, use the exact printed origin in the Supabase redirect allowlist as well. Restart Vite after editing .env.local.

## Google sign-in setup (one-time project configuration)

The FinPilot login and sign-up screens both include Continue with Google. Before the button can authenticate users, enable Google in the connected Supabase project:

1. In Google Cloud Console, create an OAuth 2.0 Client ID for a Web application. Add http://localhost:5173 under Authorized JavaScript origins while developing locally.
2. Add this exact Authorized redirect URI to the Google OAuth client: https://jmpegqihlrmcijppyrax.supabase.co/auth/v1/callback
3. In Supabase Dashboard, open Authentication > Providers > Google, enable it, and paste the Google Client ID and Client Secret. Save the provider.
4. In Supabase Dashboard, open Authentication > URL Configuration. Set the local Site URL to http://localhost:5173 while developing locally. Add http://localhost:5173/auth/callback and http://localhost:5173/** to the Redirect URLs list.
5. Keep the Google Client Secret in the Supabase Dashboard only. Never add it to .env.local, frontend code, GitHub or a message.

The Google button starts the hosted Supabase OAuth flow and returns to /auth/callback. Email/password sign-up also sends its confirmation link to that route. When email confirmation is enabled, users must click the verification link before signing in. Email sign-up needs only an email address and password; a name is not required.

If login still fails, read the exact message shown on the sign-in page. Common causes are a missing .env.local, an incorrect project URL/key, Email not enabled, a missing local redirect URL, an unverified email, or Google not enabled in the Supabase provider settings.


## Hosted setup: Supabase, Google OAuth and Vercel

The production site URL currently intended for FinPilot is `https://finpilot-sepia.vercel.app`. Keep the Site URL set to this hosted URL, not localhost. Local development redirects are allowed separately.

### Supabase Auth URL Configuration

In Supabase Dashboard → Authentication → URL Configuration:

- **Site URL:** `https://finpilot-sepia.vercel.app`
- **Redirect URLs:**
  - `https://finpilot-sepia.vercel.app/auth/callback`
  - `https://finpilot-sepia.vercel.app/reset-password`
  - `http://localhost:5173/auth/callback`
  - `http://localhost:5173/reset-password`
  - Optionally add the exact current FinPilot Vercel preview URL paths when testing OAuth from Preview deployments. Use a narrowly scoped wildcard only if the preview hostname pattern is confirmed.

The app sends users to `/auth/callback` after Google sign-in and email confirmation, and to `/reset-password` for password reset. Both paths must be in the Redirect URLs allow-list.

### Google Cloud OAuth client

Create an OAuth 2.0 Client ID with application type **Web application**.

**Authorized JavaScript origins:**
- `https://finpilot-sepia.vercel.app`
- `http://localhost:5173` (for local development)

**Authorized redirect URI:**
- `https://jmpegqihlrmcijppyrax.supabase.co/auth/v1/callback`

The Google redirect URI points to Supabase Auth, not to the application's `/auth/callback` route. After Google returns to Supabase, Supabase redirects to the app route.

Then, in Supabase Dashboard → Authentication → Providers → Google:
- Enable Google.
- Paste the Google OAuth Client ID.
- Paste the Google OAuth Client Secret.
- Save the provider.

Keep the Google Client Secret in Supabase Auth provider settings only. Do not put it in Vercel, `.env.local`, `.env.example`, frontend source code, or GitHub.

### Vercel project settings

For the existing FinPilot Vite project, expected build settings are:
- Framework preset: **Vite**
- Root directory: repository root
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`
- Production branch: keep the current configured production branch. Do not change it to `development` unless intentionally changing the production release workflow.

The repository already contains `vercel.json` with a single-page-app rewrite to `/index.html`; do not add another competing rewrite.

### Vercel environment variables

The frontend reads exactly these two variables from `import.meta.env`:

| Name | Value | Vercel type | Targets |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | `https://jmpegqihlrmcijppyrax.supabase.co` | Config | Production, Preview, Development |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The project's active `sb_publishable_...` key (see `.env.example`) | Config | Production, Preview, Development |

These are public browser configuration values. The `VITE_` prefix deliberately exposes them in built JavaScript, so never put a private key in a `VITE_` variable. The publishable key is safe for browser use because authorization is enforced by RLS.

Do **not** add these as Vercel environment variables:
- Google OAuth Client Secret — configure it in Supabase Auth → Google.
- Supabase Secret Key / legacy service-role key — server-side privileged credential; never expose it to the browser. The account-deletion Edge Function uses Supabase's server-side function environment.
- OpenAI, Gemini, Groq or other inference API keys — FinPilot's assistant does not use a hosted inference API.

For local development, copy `.env.example` to `.env.local`; keep `.env.local` out of Git. Vite must be restarted after changing local environment values.

### Verification checklist

1. Confirm Email is enabled under Supabase Authentication → Providers.
2. Confirm Google is enabled and the Client ID/Secret are saved in the Google provider settings.
3. Confirm the Supabase Site URL and all required Redirect URLs above.
4. Confirm both public Vite variables exist in the Vercel project for Production, Preview and Development.
5. Test email sign-up, email confirmation, Google sign-in, password reset and sign-out on the hosted site and local `http://localhost:5173`.
6. After changing Vercel variables, create a new deployment for the affected environment; existing deployments keep their old build-time values.
7. Keep the personal-data RLS policies and private receipt Storage policies enabled. Do not disable RLS to troubleshoot login or deployment.


### Important: hosted email delivery limits

Google OAuth does not depend on Supabase sending confirmation emails. Email/password sign-up confirmation and password-reset links do.

Supabase's built-in email sender is for testing: it only sends to addresses belonging to the Supabase project's organization team and is limited to 2 emails per hour across the project. It is not suitable for public sign-ups. For public email/password accounts, configure a custom SMTP provider or an Auth Send Email hook. A provider's free tier and quotas can change; do not assume a third-party email service will remain free forever. Do not disable email confirmation merely to bypass delivery limits without deliberately accepting the account-verification trade-off.

Official limits and setup: https://supabase.com/docs/guides/auth/auth-smtp
