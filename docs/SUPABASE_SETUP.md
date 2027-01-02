# FinPilot backend and local setup

## Connected Supabase project

- Project: `FinPilot`
- Project ref: `jmpegqihlrmcijppyrax`
- Region: Asia Pacific (Mumbai)
- Frontend configuration: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.example`.
- Finance tables use Row Level Security and user-owned policies.
- Receipt uploads use a private Storage bucket and per-user folder policies.
- The loan-tracking migration `20270102132030_loan_tracking_metadata` is applied. It adds optional loan metadata and linked-repayment constraints without rewriting existing transaction rows.

## Run locally on Windows

```powershell
cd D:\GaganStuff\Projects\FinPilot
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The two `VITE_` values are public browser configuration values; the Supabase publishable key is designed for browser use and access is controlled by RLS. Do not add secret keys to `.env.local`.

Restart Vite after changing environment variables.

## Supabase Auth redirects

Keep the production Site URL set to the deployed production origin. Add local URLs under Authentication → URL Configuration → Redirect URLs:

- `http://localhost:5173/auth/callback`
- `http://localhost:5173/reset-password`
- `http://localhost:5173/**`

The exact production origin and callback routes must also remain allow-listed. Google OAuth requires one-time provider setup in Supabase Auth → Providers → Google. The Google OAuth client secret belongs only in Supabase Auth provider settings, never in frontend variables or Git.

## Hosted Pip AI and voice

The `money-coach` Supabase Edge Function is currently deployed as **version 10** with JWT verification enabled. Its source is `supabase/functions/money-coach/index.ts`.

It uses Groq-hosted models:

| Secret | Value |
|---|---|
| `PIP_AI_API_KEY` | Groq API key |
| `PIP_AI_BASE_URL` | `https://api.groq.com/openai/v1/chat/completions` |
| `PIP_AI_MODEL` | `qwen/qwen3.8-27b` |
| `PIP_AI_PLANNING_MODEL` | `openai/gpt-oss-120b` |
| `PIP_AI_FALLBACK_MODEL` | `openai/gpt-oss-20b` |
| `PIP_TRANSCRIPTION_MODEL` | `whisper-large-v3-turbo` |

These are Supabase Edge Function secrets, not Vite variables. The app does not need a Groq key in the browser or in Vercel. Do not paste secrets into chat, source files or commits.

The function authenticates each request, requires a valid signed-in user, limits request size and rate, and applies provider timeouts. The function uses a per-instance request limit, so it is a safeguard rather than a global account quota. Provider-side limits still apply. If a configured provider/model is unavailable or rate-limited, the application returns to deterministic verified finance answers and transaction parsing. No paid fallback is automatically activated by FinPilot.

For voice chat, the browser buffers one utterance and submits it after roughly 1.8 seconds of silence (or when the user presses Stop). The audio is sent to Groq Whisper through this authenticated function; FinPilot does not persist the audio recording. Browser speech synthesis reads Pip's response. Actual microphone availability and voice quality depend on the browser and device.

The function was updated from an old retired stub to the current main-branch handler and deployed as version 10. Do not redeploy it unless the source changes. When a future source change needs deployment:

```powershell
npx supabase@latest login
npx supabase@latest functions deploy money-coach --project-ref jmpegqihlrmcijppyrax
```

Keep `verify_jwt` enabled. Never place a service-role key in the browser.

## Data and transaction safety

- Existing manual income and expenses are saved through authenticated app actions.
- Receipts are optional; small cash expenses remain valid without proof.
- CSV and selectable-text PDF statements are parsed in the browser and shown for review. Only user-confirmed statement rows are inserted.
- Scanned statement PDFs without selectable text are not reliably parsed; use CSV or manual entry instead.
- Loan principal is represented by a normal expense in the Loans category with extra structured metadata. Each linked repayment is retained as a separate entry and reduces the derived outstanding balance. Returned principal is not counted as earned income.
- The database enforces same-user loan references and prevents linked repayments from exceeding the original principal.
- Commitment payment matches are suggestions until the user confirms an existing transaction. No duplicate payment entry is created by the match workflow.

## Vercel frontend configuration

The frontend build uses:

- Framework: Vite
- Install: `npm ci`
- Build: `npm run build`
- Output: `dist`

The repository's `vercel.json` currently sets `git.deploymentEnabled` to `false` to pause all automatic Git deployments until the final release window. At that point, enable only `main` using:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "git": {
    "deploymentEnabled": {
      "*": false,
      "main": true
    }
  },
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Only public Supabase browser configuration belongs in Vercel frontend variables. Do not add Supabase service-role keys, Google OAuth client secrets or Groq API keys to `VITE_` variables.

## Known limitations and release checks

- No automatic bank-account connection or live bank sync.
- Current balance estimates are based on user-entered data and recorded transactions; they are not bank balances.
- Groq free-plan model and transcription quotas/rate limits apply and can change. Check the current organisation/model limits before a public demo.
- A real signed-in text-model and microphone/Whisper round trip must be checked in a browser before claiming those hosted paths have passed end-to-end QA.
- Supabase security checks currently report leaked-password protection as disabled. Consider enabling it in Authentication password security settings before public launch.
- For public email/password sign-up, configure a suitable custom SMTP provider or Auth Send Email hook. The built-in Supabase test email sender is not intended for public production traffic.
