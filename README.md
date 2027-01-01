# FinPilot

**Understand your money. Plan it better. Save smarter.**

FinPilot is a personal finance companion for recording everyday spending and income, keeping track of bills, building savings goals, and understanding changes in spending through an AI money guide.

## Current product

- Public landing page with Home, Features, How it works and Privacy navigation.
- Supabase email/password authentication.
- Personal finance records stored in Supabase PostgreSQL with row-level security.
- Quick expense and income entry. Cash purchases can be recorded without a receipt, merchant name or note.
- Private receipt storage in Supabase Storage; receipts remain optional.
- Bills and subscriptions, spending limits and savings goals.
- CSV statement import. Files are parsed in the browser; confirmed transactions are saved to the signed-in user's account.
- AI money guide backed by a protected Supabase Edge Function and OpenAI Responses API.
- Responsive Home, Activity, Bills, Savings and AI guide navigation.
- Light and dark themes.

## Stack

- React 19, TypeScript, Vite, React Router
- Tailwind CSS 4 and Lucide icons
- Supabase Auth, PostgreSQL, RLS, private Storage and Edge Functions
- OpenAI Responses API (`gpt-6-luna`) for AI insights
- Zod validation
- Vercel for frontend hosting

## Local setup

See [Supabase and AI setup](docs/SUPABASE_SETUP.md).

```powershell
Copy-Item .env.example .env.local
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

- The Supabase publishable key is intended for browser use; database tables enforce per-user RLS.
- Never expose the Supabase service-role key or `OPENAI_API_KEY` in frontend code.
- The AI Edge Function verifies the signed-in user, queries only that user's records, and has per-user request limits.
- The AI receives aggregated finance data, not transaction descriptions, merchant names, receipt files or bank credentials.
- OpenAI API usage is billed separately from ChatGPT. Configure a usage budget before enabling the AI service.
- FinPilot does not connect to banks or request bank passwords, OTPs, UPI PINs or card CVVs.

## Current limitations

- No automatic bank connection or live bank sync.
- PDF files are not automatically parsed; CSV import is supported.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- AI insights require the `OPENAI_API_KEY` Supabase Edge Function secret.
- Remaining money is an estimate based on recorded income minus recorded expenses, not a bank balance.

## Branch workflow

- `main`: stable branch.
- `development`: shared integration branch.
- `gagan/frontend`: current frontend and backend integration work.

Do not merge or deploy without an explicit review and approval.