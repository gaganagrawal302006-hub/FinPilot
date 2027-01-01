# FinPilot Frontend Blueprint

## Product experience

FinPilot is an everyday personal finance companion for students, employees, households and freelancers. It should work for people who use cash, UPI, cards or bank transfers, and should not require financial terminology or receipts.

## Navigation

Public site: Home, Features, How it works, Privacy, Sign in and Get started.
Signed-in app: Home, Activity, Bills, Savings and AI money guide. Settings is available from the account menu. Less frequently used tools are reached contextually rather than filling the main navigation.

## Home

- Large piggy-bank visual beside Money left this month.
- The remaining amount is calculated as recorded income minus recorded expenses for the selected month.
- Clearly state that this is an estimate from user-entered records, not a bank balance.
- Show spending, income, top categories, upcoming bills, one savings goal and a short path to AI insights.
- Provide direct Add income and Add expense actions.

## Entry principles

- Expense and income are separate flows.
- Amount, category and date are sufficient for a manual expense.
- Payment method defaults to Cash.
- Merchant, note and receipt are optional.
- Receipt files are uploaded to private Supabase Storage when selected; a failed upload must never block saving an expense.
- ₹35 cash food and ₹80 auto-rickshaw examples must save without receipts.

## Data and authentication

- Supabase email/password Auth.
- Supabase PostgreSQL tables: profiles, transactions, commitments, budgets, savings_goals and ai_usage_events.
- RLS restricts finance records to their owner.
- Receipt Storage is private and user-folder scoped.
- No financial records are stored in localStorage.

## AI money guide

- FinPilot's domain agent is `src/lib/money-agent.ts`.
- Deterministic tools calculate monthly totals, category changes, budget usage, upcoming bills, recent billed amounts and savings-goal progress.
- The optional Qwen 2.5 0.5B Instruct model runs in the browser through Transformers.js and WebGPU, using 4-bit quantization.
- Model files download from Hugging Face on first use and are cached in browser storage.
- User questions and finance summaries are not sent to an inference API.
- There is no OpenAI, Gemini, Groq or other hosted inference dependency and no API key is required.
- Unsupported devices use deterministic answers; exact numbers remain sourced from verified calculations.
- Never let the language model invent arithmetic, merchants, reasons or prices. AI output is explanatory, not authoritative financial data.
## Visual system

- Dark navy surfaces with high-contrast emerald primary actions.
- Light mode uses clean white surfaces and muted cool-grey backgrounds.
- Selected navigation uses a distinct emerald-tinted background and readable text.
- Cards, fields, tabs and buttons must use shared theme tokens.
- Motion is subtle and purposeful; reduced-motion preferences are respected.
- Logo and favicon use the FinPilot piggy-bank identity.

## Routes

- `/` public landing page.
- `/login`, `/signup`, `/forgot-password`, `/reset-password` authentication.
- `/app/overview` Home.
- `/app/transactions` Activity.
- `/app/commitments` Bills.
- `/app/goals` Savings.
- `/app/insights` AI money guide.
- `/app/settings` account and appearance settings.

## Limitations to communicate honestly

- No automatic bank connections or live bank sync.
- CSV import is supported; PDF text extraction is not yet implemented.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- No hosted AI provider key is required; optional on-device inference needs WebGPU and a one-time model download.
- AI explanations are not financial advice and may be inaccurate.