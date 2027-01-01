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

- The signed-in user can ask questions in everyday language.
- The authenticated `money-coach` Edge Function verifies the caller and reads only that user's data.
- The function sends aggregated category/month totals, bills, budgets and savings goals to OpenAI Responses API (`gpt-6-luna`).
- The model should name categories that increased and calculate the recorded difference.
- It must not invent reasons, merchants or price movements.
- Forecasts require at least two comparable months and must be labelled estimates.
- The guide must say that income minus spending is not a bank balance.
- `OPENAI_API_KEY` is stored only in Supabase Edge Function secrets; never in frontend code.
- The function limits each user to 3 requests per minute and 20 per 24 hours.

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
- AI requires an OpenAI API key configured as a Supabase Edge Function secret.
- AI explanations are not financial advice and may be inaccurate.