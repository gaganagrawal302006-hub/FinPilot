# FinPilot — Personal Finance Decision-Support Agent Architecture

## Product objective

FinPilot helps a person understand their recorded money activity, upcoming obligations, available planning headroom and progress towards goals. Pip should turn fragmented records into understandable observations and practical next steps.

FinPilot is a decision-support product, not an investment, credit, tax or legal adviser. It must not claim to know a live bank balance unless the user has supplied a dated balance.

## Architecture decision

Use task-routed hosted models, a deterministic finance engine and a validated action layer. Do not call every model for every message.

- **Conversation and intent layer:** Pip understands English, Hindi and Hinglish. Groq-hosted Qwen 3.8 27B is the primary language model for signed-in conversations, Hindi/Hinglish/English intent understanding and safe typo normalization. GPT-OSS 120B is reserved for complex planning explanations; GPT-OSS 20B is the lightweight model fallback. Groq Whisper Large V3 Turbo transcribes voice input.
- **Deterministic fallback:** When the hosted API is unconfigured, offline, rate-limited or out of free quota, Pip continues with its local transaction parser and verified finance answers. No Qwen download is required.
- **Deterministic finance engine:** TypeScript owns money arithmetic, categorisation rules, comparisons, recurring-payment signals, budget headroom, forecasts and goal calculations.
- **Tool/action layer:** A typed router maps a request to a small read or write operation. Every write is validated against an explicit schema and the current user's permissions.
- **Persistence layer:** Existing Supabase data access and Row Level Security remain authoritative. No model receives service-role credentials or direct database access.
- **Voice layer:** Pip offers a continuous voice conversation mode. The browser monitors microphone audio locally, segments each spoken turn after about 1.8 seconds of silence, and sends that clip to the authenticated Groq Whisper transcription endpoint. The transcript is added to the chat and submitted automatically without Enter; Pip speaks its reply, then listening resumes. A Stop voice chat control flushes the current utterance and ends the session. Typed and spoken input use the same validation and action pipeline.

### Hosted inference and privacy

- The primary model is Alibaba Cloud Model Studio `qwen3.8-flash` in the Singapore / International service scope.
- The browser calls the authenticated `money-coach` Supabase Edge Function. `PIP_AI_API_KEY` is stored only as an Edge Function secret; it must never appear in React code, Vite environment variables or Git. Configure `PIP_AI_MODEL`, `PIP_AI_PLANNING_MODEL`, `PIP_AI_FALLBACK_MODEL` and `PIP_TRANSCRIPTION_MODEL` as model selectors.
- The function accepts `answer`, `interpret` and multipart `transcribe` modes, authenticates the Supabase user, applies a per-instance request limit, caps prompt/audio size and uses provider timeouts.
- The model receives the user's message and the minimum verified finance summary required to answer. Use synthetic records in public demos and do not send credentials, card numbers, bank login information or other highly sensitive details.
- Qwen output is explanatory/classificatory only. It cannot access Supabase or execute a write. The typed local validators and existing authenticated app actions remain authoritative.
- The Singapore free quota is time- and token-limited. Configure Alibaba's **Free Quota Only** switch before use; the Edge Function also falls back when the provider returns an error or quota response.
- Keep provider terms, data-retention policy and quotas under review. No model is described as unlimited or guaranteed free.

## Request lifecycle

1. **Capture:** Accept text or a short voice recording transcribed by Groq Whisper through the authenticated Edge Function. FinPilot does not persist the audio file.
2. **Resolve context:** Load the signed-in user's permitted records and recent conversation state. Sample data is clearly labelled and must never be written into a personal account.
3. **Understand:** Detect language, intent, transaction candidates, references to earlier entries, dates, amounts and missing details. Use the optional model only as an assistive classifier/explainer; deterministic validation remains authoritative.
4. **Plan:** Build a typed operation proposal such as `transaction.create`, `transaction.update`, `budget.read`, `budget.upsert`, `goal.read` or `goal.create`.
5. **Validate:** Check amount, currency, date, category, ownership, target record and required fields. If a key detail is missing or ambiguous, ask a focused question. Do not invent a value.
6. **Confirm when consequential:** Clearly summarise edits/deletions and obtain confirmation where needed. A completed transaction with sufficient details can be saved directly and confirmed afterwards; do not ask the user to repeat information already supplied.
7. **Execute:** Call the existing app operation, wait for its result and only then report success. If it fails, say it failed and preserve the user's ability to retry.
8. **Re-read:** Refresh the affected records and recompute all dependent summaries from persisted data.
9. **Explain:** Return a concise answer with the figures, assumptions, data gaps and one practical next step. Never let generated prose override verified figures.
10. **Observe:** Record a privacy-safe operation trace (intent, tool, validation outcome and success/failure), not raw financial prompts or secrets.

## Read tool catalogue

| Tool | Inputs | Verified output |
|---|---|---|
| `transactions.list` | Date range, category, type, merchant/search term | Matching income and expense records |
| `finance.monthly_overview` | Month | Recorded income, expenses, net recorded cash flow and category totals |
| `finance.category_comparison` | Current month and comparison period | Category-level change; explicitly mark missing history |
| `bills.list` | Status and date range | Upcoming, overdue and paid commitments |
| `bills.compare_actuals` | Bill/commitment ID | Expected amount versus recorded actual payment |
| `budgets.list` | Month and optional category | Limit, actual spending, upcoming commitments and remaining headroom |
| `goals.list` | Goal ID or all active goals | Target, saved amount, remaining amount and progress |
| `finance.recurring_scan` | Historical transactions | Candidate recurring payments with evidence and confidence |
| `finance.anomaly_scan` | Period and category | Unusual amount/frequency candidates, not accusations or definitive fraud claims |
| `finance.forecast` | Category and horizon | Conservative estimate with sample window and data sufficiency |
| `finance.cashflow_plan` | Dated available balance, bills, expected income | Projected headroom and shortfall scenarios with assumptions |

Every read tool must return a typed result and a data-coverage indicator. If there is not enough history, answer that the result is unavailable rather than fabricating a comparison or forecast.

## Write tool catalogue

| Tool | Required validation |
|---|---|
| `transaction.create` | Income/expense type, positive amount, date, description/category; receipt optional |
| `transaction.update` | Existing owned transaction, allowed fields, valid new values |
| `transaction.delete` | Existing owned transaction and explicit user confirmation |
| `bill.create_or_update` | Name, expected amount, due date, recurrence and status |
| `bill.record_payment` | Existing commitment, actual amount/date and duplicate-payment check |
| `bill.update_status` | Existing owned commitment and valid state transition |
| `budget.upsert` | Month, category and non-negative limit; never merge budgets with savings goals |
| `goal.create` | Goal name, target amount and target date where supplied |
| `goal.update` | Existing owned goal and validated target/progress fields |
| `profile.update_planning_inputs` | User-entered dated balance, reserve and payday assumptions |

Do not create a new transaction when the user is adding a detail to a recent transaction. Resolve the target first and update only the relevant field. Do not interpret an expected bill as a completed payment.

## Specialist workflows

### 1. Everyday transaction capture

- Accept multiple completed transactions in one message.
- Split them into separate typed drafts.
- Extract amount, currency, date, type, category, payment method, merchant and purpose when available.
- Save entries that are complete; ask only about missing or ambiguous fields.
- Receipts are optional. Cash and small offline purchases must be supported.
- After each successful write, refresh totals and confirm exactly what was saved.

### 2. Budget planning

- Keep budgets separate from savings goals.
- Show actual spending, upcoming commitments and remaining headroom separately.
- When asked to create a budget, use the user's stated limit if supplied. Otherwise propose a starting amount from available history and label it as a suggestion requiring approval.
- Recommend category limits that are realistic relative to recorded income, fixed commitments and the user's reserve.
- Warn when planned spending would exceed the limit; do not silently change the budget.

### 3. Savings and purchase goals

- Track target, saved amount, remaining amount and target date.
- Calculate the required pace from the remaining amount and time left.
- Compare the pace with recorded surplus and upcoming commitments.
- If the goal is not feasible from available records, explain the gap and suggest adjustable levers; do not promise success.

### 4. Bills and subscriptions

- Detect recurring candidates from repeated records and show the evidence (amount/date pattern).
- Distinguish expected commitments, billed amounts and actual payments.
- Highlight an amount that differs from expectation, but do not infer the reason.
- Avoid duplicate bill/payment entries.

### 5. Spending insights and anomaly signals

- Compare equivalent periods and state the exact periods.
- Separate a factual observation from a possible explanation.
- A change in grocery spending does not prove a price change.
- Flag unusual amounts or frequency as candidates for user review, not fraud findings.

### 6. Monthly financial review

Produce a compact review containing:
- Income and expenses recorded during the period.
- Biggest spending categories and meaningful changes versus the prior period.
- Upcoming commitments and budget headroom.
- Savings-goal progress.
- Two or three evidence-based observations and actionable next steps.
- Data gaps that limit confidence.

## Reliability and safety rules

- All monetary calculations use integer paise and the existing finance formatter.
- The model cannot call Supabase directly, access secrets or decide whether a write succeeded.
- Validate model output with a strict schema; reject malformed, unsupported or low-confidence actions.
- Never infer a missing amount, date, merchant, payment status or bank balance.
- Ask a targeted clarification for ambiguous targets or conflicting details.
- Re-read persisted state after a successful write.
- Keep the user's financial data private; do not send it to an unpaid hosted model tier.
- Use synthetic/demo records in public hackathon demonstrations.
- Keep browser speech and deterministic finance operations available when the optional model is disabled, unsupported or fails.

## Hackathon demonstration sequence

1. Add multiple daily expenses and one income entry using natural language.
2. Ask Pip for the month's overview and largest category.
3. Ask for a budget plan; show the proposed limits, assumptions and user approval before saving.
4. Add a recurring bill, record an actual payment and show expected-versus-actual comparison.
5. Create a savings goal and ask how current spending affects the target date.
6. Ask for a next-month forecast and show the historical period and confidence/data sufficiency.
7. Ask Pip for a concise monthly review with observations and next actions.
8. Demonstrate a failed/ambiguous operation safely: Pip asks a clarification and does not create a guessed record.

## Implementation status

This document is the target contract. Existing code already contains deterministic money-agent tools, transaction parsing, purchase/urgent-cash planning, savings/budget/bill operations and optional local-model support. Before claiming full completion, each catalogue item must be mapped to a real operation and covered by tests. A screen or suggestion alone does not count as a working feature.


## Implemented bill-payment matching

The Bills screen can now match a user-selected existing expense to a commitment. Candidate expenses are limited to the selected month, exclude possible duplicates and transactions already linked to another commitment, and are ranked by merchant/name, category and amount similarity. The user must confirm the match. The selected transaction ID, amount and date are stored in the commitment's existing JSONB history field, so this requires no new table or schema migration. A confirmed paid-history entry takes precedence over the older heuristic when calculating unpaid commitments for budget headroom. A transaction is never duplicated by the matching workflow.


## Implemented history-based budget suggestions

Pip and the Budgets screen can suggest starting category limits when the three immediately preceding complete calendar months each contain recorded activity for that category. The suggested amount is the average recorded category spend rounded up to the next ₹100. Categories with an existing budget for the selected month are not repeated. The user must review the suggestion and explicitly save it. The suggestion is not an assessment of affordability because it does not replace a full review of income, fixed obligations, reserves and savings goals.


## Groq multi-model configuration

After merging the feature branch into `main`, add these Supabase Edge Function Secrets:

| Secret | Value |
|---|---|
| `PIP_AI_API_KEY` | Groq API key |
| `PIP_AI_BASE_URL` | `https://api.groq.com/openai/v1/chat/completions` |
| `PIP_AI_MODEL` | `qwen/qwen3.8-27b` |
| `PIP_AI_PLANNING_MODEL` | `openai/gpt-oss-120b` |
| `PIP_AI_FALLBACK_MODEL` | `openai/gpt-oss-20b` |
| `PIP_TRANSCRIPTION_MODEL` | `whisper-large-v3-turbo` |

Qwen handles everyday multilingual intent and transaction normalization. GPT-OSS 120B is called only for complex budget, forecast and scenario explanations. GPT-OSS 20B is tried after eligible primary-model quota, model-availability or server failures. Whisper is used only when the signed-in user records a voice message. All models use the same Groq API key but their quotas are model-specific and organization-scoped. If all chat models fail, Pip returns deterministic finance answers. If Whisper fails, typed input remains available.

Voice audio leaves the browser and is sent to Groq for transcription. FinPilot does not save the recording, but provider data-use/retention terms apply. Use synthetic data in public demos where possible.
