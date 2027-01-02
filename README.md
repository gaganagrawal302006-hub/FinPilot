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
- FinPilot Money Agent: verified deterministic finance tools, with hosted Qwen 3.8 Flash for natural-language intent and explanations when configured.
- Dark and light themes.

## AI architecture: zero inference API cost

- No OpenAI, Gemini, Groq or other hosted model API is called by the application.
- FinPilot calculates all amounts, comparisons and budget states using local TypeScript functions.
- Hosted Qwen 3.8 Flash runs through the authenticated Supabase `money-coach` Edge Function. The API key stays in Supabase secrets and is never shipped to the browser.
- If the provider is unavailable or its free quota is exhausted, Pip uses its verified deterministic answer path; transaction parsing, calculations and writes do not depend on the model.
- In the default mode, all finance logic runs in the browser. If the optional model is enabled, user questions and finance summaries are still processed locally and are not sent to an inference provider.
- Devices without WebGPU still get deterministic local answers and verified figures.
- Hinglish expense phrases, common Indian rupee formats such as 50rs or 50 rs, and everyday items such as chai and gajar are parsed locally, with clarification instead of guessing missing details.
- Typed requests receive text replies; voice requests receive spoken replies, including an explicit restatement before a transaction is saved.
- Pip can remember up to 24 confirmed item/category labels locally per signed-in account and browser. Full chats, amounts and audio are not stored as memory; this is phrase personalization, not model-weight training.

## Stack

- React 19, TypeScript, Vite, React Router
- Tailwind CSS 4 and Lucide icons
- Supabase Auth, PostgreSQL, RLS and private Storage
- Hosted Qwen inference through an authenticated Supabase Edge Function, with deterministic local finance fallbacks
- Qwen 3.8 Flash (hosted through Alibaba Cloud Model Studio)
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
- Signed-in Pip conversations send the question and the relevant verified financial summary to Alibaba Cloud Model Studio. Use synthetic data in public demos. Voice recognition remains browser-managed and Pip discloses when it cannot run on-device.
- FinPilot does not connect to banks or request bank passwords, OTPs, UPI PINs or card CVVs.

## Current limitations

- Hosted Qwen requires an internet connection and a configured provider key. Free quota, request limits and expiry apply; enable Alibaba's Free Quota Only mode to prevent paid fallback.
- If hosted AI is unavailable or out of quota, verified deterministic answers remain available.
- No automatic bank connection or live bank sync.
- CSV import is supported; PDF text extraction is not yet implemented.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- Remaining money is an estimate from recorded income minus recorded expenses, not a bank balance.

## Branch workflow

- `main`: stable branch.
- `development`: shared integration branch.
- `gagan/frontend`: current frontend and backend integration work.

Do not merge or deploy without an explicit review and approval.

## Hosted Pip AI (after the feature branch is merged)

Pip uses Groq-hosted Qwen 3.8 27B for multilingual conversation and safe transaction-text normalization, GPT-OSS 120B for complex planning explanations, GPT-OSS 20B for chat fallback, and Whisper Large V3 Turbo for voice transcription. Configure the provider/model secrets in Supabase Edge Functions → Secrets; never add them to Vercel or frontend variables. See [Supabase setup](docs/SUPABASE_SETUP.md) for exact values and deployment steps. Transaction parsing, calculations, validation and writes remain deterministic and application-controlled.
