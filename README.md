# FinPilot

**Understand your money. Plan it better. Save smarter.**

FinPilot is a personal finance companion for recording everyday spending and income, keeping track of bills, building savings goals, and getting clear answers from Pip without installing software or downloading a model.

## Current product

- Public landing page and a read-only /preview workspace with sample dashboard, activity, bills, spending limits, savings and AI guide; private finance routes remain protected.
- Focused signed-in navigation: Home, Activity, Bills, Savings and AI money guide.
- Supabase email/password and Google OAuth authentication with per-user PostgreSQL records. Google requires one-time provider setup in the Supabase Dashboard.
- Quick expense and income entry. Cash purchases do not require a receipt, merchant name or note.
- Private receipt storage; receipts are optional.
- Bills, subscriptions, spending limits and savings goals.
- CSV statement import, parsed in the browser.
- FinPilot Money Agent: instant, no-download financial help by default, with an optional Qwen 2.5 0.5B model in Settings for users who choose it.
- Dark and light themes.

## AI architecture: zero inference API cost

- No OpenAI, Gemini, Groq or other hosted model API is called by the application.
- FinPilot calculates all amounts, comparisons and budget states using local TypeScript functions.
- The optional Qwen 2.5 0.5B model runs in the browser with Transformers.js and WebGPU after the user explicitly enables it in Settings.
- Model weights are downloaded from Hugging Face on first use and cached in the browser; this is a model download, not a paid inference API.
- In the default mode, all finance logic runs in the browser. If the optional model is enabled, user questions and finance summaries are still processed locally and are not sent to an inference provider.
- Devices without WebGPU still get deterministic local answers and verified figures.
- Hinglish expense phrases, common Indian rupee formats such as 50rs or 50 rs, and everyday items such as chai and gajar are parsed locally, with clarification instead of guessing missing details.
- Typed requests receive text replies; voice requests receive spoken replies, including an explicit restatement before a transaction is saved.
- Pip can remember up to 24 confirmed item/category labels locally per signed-in account and browser. Full chats, amounts and audio are not stored as memory; this is phrase personalization, not model-weight training.

## Stack

- React 19, TypeScript, Vite, React Router
- Tailwind CSS 4 and Lucide icons
- Supabase Auth, PostgreSQL, RLS and private Storage
- Transformers.js, ONNX Runtime and WebGPU for optional browser-local inference
- Qwen 2.5 0.5B Instruct, 4-bit model
- Zod validation
- Vercel for frontend hosting

## Local setup

See [Supabase setup](docs/SUPABASE_SETUP.md), the [Money Agent workflow](docs/MONEY_AGENT_WORKFLOW.md), and the [FinPilot agent architecture](docs/FINPILOT_AGENT_ARCHITECTURE.md) for the request lifecycle, read/write tool catalogue, validation rules and hackathon demo flow.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Quality checks:

```powershell
npm run typecheck
npm run lint
npm run build
```

## Data and security

- The Supabase publishable key is intended for browser use; finance tables enforce per-user RLS.
- Never expose the Supabase service-role key in frontend code.
- Optional AI inference runs on the user's device; no financial prompts are sent to OpenAI, Gemini or Groq.
- The optional model is downloaded from public model hosting only after a user chooses to enable it; inference then occurs locally. Voice recognition may use the browser's speech service when on-device recognition is unavailable, which Pip discloses when voice input is selected.
- FinPilot does not connect to banks or request bank passwords, OTPs, UPI PINs or card CVVs.

## Current limitations

- The optional local language model requires WebGPU and a first-time model download. Device memory and browser support vary; the default Pip experience does not require a model download.
- If the local model cannot run, deterministic analysis remains available.
- No automatic bank connection or live bank sync.
- CSV import is supported; PDF text extraction is not yet implemented.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- Remaining money is an estimate from recorded income minus recorded expenses, not a bank balance.

## Branch workflow

- `main`: stable branch.
- `development`: shared integration branch.
- `gagan/frontend`: current frontend and backend integration work.

Do not merge or deploy without an explicit review and approval.