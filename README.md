# FinPilot

**Understand your money. Plan it better. Save smarter.**

FinPilot is a personal finance companion for recording everyday spending and income, keeping track of bills, building savings goals, and understanding changes in spending through a private, local-first money agent.

## Current product

- Public landing page and a read-only /preview workspace with sample dashboard, activity, bills, spending limits, savings and AI guide; private finance routes remain protected.
- Focused signed-in navigation: Home, Activity, Bills, Savings and AI money guide.
- Supabase email/password and Google OAuth authentication with per-user PostgreSQL records. Google requires one-time provider setup in the Supabase Dashboard.
- Quick expense and income entry. Cash purchases do not require a receipt, merchant name or note.
- Private receipt storage; receipts are optional.
- Bills, subscriptions, spending limits and savings goals.
- CSV statement import, parsed in the browser.
- FinPilot Money Agent: deterministic financial tools plus an optional Qwen 2.5 0.5B model running locally in the browser.
- Dark and light themes.

## AI architecture: zero inference API cost

- No OpenAI, Gemini, Groq or other hosted model API is called by the application.
- FinPilot calculates all amounts, comparisons and budget states using local TypeScript functions.
- The optional Qwen 2.5 0.5B model runs in the browser with Transformers.js and WebGPU.
- Model weights are downloaded from Hugging Face on first use and cached in the browser; this is a model download, not a paid inference API.
- User questions and finance summaries are not sent to an inference provider.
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

See [Supabase setup](docs/SUPABASE_SETUP.md) and the [Money Agent workflow](docs/MONEY_AGENT_WORKFLOW.md).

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
- AI inference runs on the user's device; no financial prompts are sent to OpenAI, Gemini or Groq.
- The only model-related network transfer is the public model download from Hugging Face; inference occurs locally.
- FinPilot does not connect to banks or request bank passwords, OTPs, UPI PINs or card CVVs.

## Current limitations

- Local language model requires WebGPU and a first-time model download. Device memory and browser support vary.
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