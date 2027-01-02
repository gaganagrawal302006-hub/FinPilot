# FinPilot

**Understand your money. Plan it better. Save smarter.**

FinPilot is a personal-finance decision-support app for recording everyday money activity, understanding spending, tracking obligations and goals, and getting practical answers from Pip.

## Product capabilities

- **Transactions:** record expenses and income manually, including small cash purchases. Receipts, merchant names and notes are optional.
- **Loan tracking:** record money lent in the **Loans** expense category, identify the recipient, choose a repayment expectation (defaults to **Not sure**) and optionally enter an expected date. Pip can match partial repayments to an open loan, preserve the original loan entry and calculate the outstanding amount. Loan principal returned is shown separately from earned income.
- **Budgets and savings:** create monthly category budgets, track savings goals and see progress against target dates.
- **Bills and subscriptions:** manage recurring commitments, review detected recurring-payment candidates, and compare expected amounts with recorded payments. Payment matching is confirmed by the user; it does not silently mark a bill paid.
- **Insights and planning:** monthly totals, category comparisons, historical spending estimates, unusual-spending signals, upcoming commitments and cash/purchase planning with stated assumptions.
- **Statements and documents:** import CSV statements and text-based PDF statements through a local review flow. PDF text extraction occurs in the browser. Scanned statement PDFs without selectable text need manual entry or CSV instead.
- **Pip assistant:** natural-language transaction capture, multi-entry parsing, follow-up questions, English/Hindi/Hinglish conversation, verified finance answers and voice conversation mode.
- **Responsive interface:** public landing page, read-only sample preview, signed-in finance workspace, dark/light themes and reduced-motion support.

## Pip and AI architecture

FinPilot separates language assistance from financial truth:

- Deterministic TypeScript code parses and validates transactions, performs money calculations in integer paise, updates records and derives balances/forecasts.
- The authenticated Supabase `money-coach` Edge Function routes language tasks to Groq-hosted Qwen 3.8 27B, GPT-OSS 120B for selected complex planning explanations, and GPT-OSS 20B as an eligible fallback.
- Groq Whisper Large V3 Turbo transcribes voice turns through the same authenticated Edge Function. The browser buffers each utterance locally and submits it after about 1.8 seconds of silence. Pip then speaks the response using browser speech synthesis and resumes listening while voice chat remains active.
- Model responses cannot execute SQL, call Supabase directly or independently save transactions. Typed application actions, validation, authenticated Supabase operations and RLS remain authoritative.
- When the provider is unavailable, unconfigured or rate-limited, Pip falls back to verified deterministic answers and transaction parsing. Paid inference fallback is not enabled by this application. Groq free-tier quotas and model limits apply and can change.
- Voice audio is sent to Groq for transcription. FinPilot does not persist the audio recording; provider data-use and retention terms apply. Typed input remains available when voice or transcription is unavailable.

## Stack

- React 19, TypeScript, Vite and React Router
- Tailwind CSS 4 and Lucide icons
- Supabase Auth, PostgreSQL, Row Level Security and private Storage
- Groq-hosted Qwen / GPT-OSS / Whisper through an authenticated Supabase Edge Function
- Zod validation and PDF.js for local PDF text extraction
- Vercel for frontend hosting

## Run locally (Windows PowerShell)

Use the repository on your D: drive:

```powershell
cd D:\GaganStuff\Projects\FinPilot

# First check for local changes before switching branches.
git status --short
git fetch origin
git switch main
git pull --ff-only origin main

if (!(Test-Path .env.local)) {
  Copy-Item .env.example .env.local
}

npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The `.env.example` contains only the browser-safe Supabase URL and publishable key. Restart Vite after editing `.env.local`. Never put a Supabase service-role key, Groq API key or OAuth client secret in frontend environment variables.

Supabase Auth must allow the local callback URL `http://localhost:5173/auth/callback`. See [Supabase setup](docs/SUPABASE_SETUP.md) for local redirects, provider setup and hosted function configuration.

## Quality checks

```powershell
# Run the same test suite used by GitHub Actions.
$tests = Get-ChildItem .\tests\*.test.mjs | ForEach-Object { $_.FullName }
npx --yes tsx@4.20.6 --test $tests

npm run typecheck
npm run lint
npm run build
```

The current merged release passed GitHub Actions with 207 tests, TypeScript, ESLint and a Vite production build.

## Data protection and limitations

- Finance tables are protected by per-user Row Level Security. Receipt files are stored in a private bucket with per-user folder policies.
- The browser uses only the Supabase publishable key. Never expose a Supabase service-role/secret key or a Groq API key in client code.
- FinPilot does not connect to bank accounts or request bank passwords, OTPs, UPI PINs or card CVVs. It does not know a live bank balance unless the user enters a dated balance.
- Forecasts and recurring-payment/anomaly signals are estimates or candidates, not guarantees or fraud determinations.
- FinPilot is a decision-support product, not an investment, credit, tax or legal adviser.
- Use synthetic records for public demonstrations. Do not show real personal financial information on a hackathon projector or public recording.

## Deployment status

The release is merged into `main`. Automatic Vercel Git deployments are intentionally paused in `vercel.json` while the production deployment quota resets. Re-enable deployments for `main` only when the single final production deployment is approved. Feature branches should remain non-deploying.

## Project documentation

- [Supabase setup and backend configuration](docs/SUPABASE_SETUP.md)
- [Pip / finance agent architecture](docs/FINPILOT_AGENT_ARCHITECTURE.md)
- [Current release handoff and remaining manual checks](docs/HANDOFF.md)
