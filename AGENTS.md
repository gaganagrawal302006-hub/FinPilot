# FinPilot AI Agent Rules

## Product
FinPilot is an AI-powered personal finance decision-support app. Its signature workflow is Expected -> Billed -> Paid -> Reconciled -> Action. It supports everyday budgeting, not investment advice.

## Sequential team workflow
The two developers work alternately. Only ONE developer/AI assistant may edit the shared development branch at a time.

- main is the stable branch.
- development is the shared working branch.
- Do not create parallel feature branches unless the project owner changes this policy.
- Before work: inspect git status, current branch, recent commits and docs/HANDOFF.md.
- Pull the latest development only when the working tree is clean.
- After work: run tests, typecheck and build; inspect the diff; update docs/HANDOFF.md.
- Do not push, merge or deploy without explicit human approval.
- Never force-push, reset shared history or overwrite another developer's changes.

## Financial correctness
- Store money in integer minor units (paise for INR).
- Deterministic code calculates totals, budgets, dates, recurring payments and reconciliation.
- AI may extract, classify, explain and suggest; it must not invent amounts or confirm unsupported payments.
- Distinguish confirmed facts, estimates and items requiring review.
- Do not label an absent payment overdue when statement coverage is incomplete.
- Flag possible duplicates; do not silently delete legitimate repeated purchases.

## Security
- Enable and test RLS on every user-owned table.
- Keep Storage private with owner-scoped access.
- Never expose service-role keys, database passwords or provider secrets.
- Never request bank passwords, OTPs, UPI PINs or card CVVs.
- External AI processing of real financial documents requires informed user consent.
- Use synthetic financial records for development and public demos.

## Code quality
- Make small, task-scoped changes.
- Inspect existing code before adding dependencies or replacing architecture.
- Validate untrusted inputs with Zod.
- Handle loading, empty, error and success states.
- Keep shared API types in one canonical location.
- Preserve responsive layouts, keyboard accessibility and reduced-motion preferences.
