# Pip Personality and Conversational Entry Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Preserve the existing Pip mascot while adding finance-aware expressions/outfits and automatic, conversational income/expense recording for signed-in users.

**Architecture:** Derive a small visual state from the verified Money Agent snapshot and render expression/outfit layers within the current Pip SVG. Add a pure local parser for transaction statements and follow-ups; complete entries are persisted through the existing FinPilot context addTransaction method, while incomplete drafts remain in assistant memory only.

**Tech Stack:** React 19, TypeScript, existing SVG/CSS, Supabase persistence through the current provider, Node test runner with tsx.

**Spec:** docs/superpowers/specs/2027-01-01-pip-personality-and-conversational-entry-design.md

## Global constraints
- Work only on development; do not modify main, deploy, or alter production.
- Keep the original Pip SVG art, dimensions, colors and line style as the foundation. No external images or new dependencies.
- Do not add a new database table, migration, Edge Function, service-role key or hosted AI API.
- Do not treat incomeMinor minus spentMinor as bank balance.
- Do not save for the public preview or signed-out users.
- Keep notes, merchant, receipts and payment method optional; use other for an unstated payment method.
- Use TDD: add tests first, observe the expected failure, then implement. Run the full CI quality workflow before reporting completion.

## Planned file changes
- src/features/assistant/conversational-transactions.ts: pure parsing, category inference, date handling and incomplete-draft resolution.
- src/features/assistant/financial-mascot-state.ts: pure conservative state derivation from Money Agent facts.
- src/features/assistant/PipAssistantProvider.tsx: route transaction intent into authenticated persistence, ask follow-ups, refresh active month and expose derived state.
- src/features/assistant/PipAssistantContext.ts: expose financial visual state to every Pip instance.
- src/features/assistant/PipMascot.tsx: render expression and outfit layers inside the current mascot SVG.
- src/features/assistant/PipChatPanel.tsx, PipCompanion.tsx, AskFinPilotSection.tsx, SettingsPage.tsx: pass visual state through the shared assistant.
- src/styles/index.css: style the existing SVG layers and keep compact/reduced-motion behavior efficient.
- tests/conversationalTransactions.test.mjs, tests/financialMascotState.test.mjs: pure behavior tests.
- docs/HANDOFF.md: record the feature behavior and safety boundaries.

## Tasks

### Task 1 — Specify parser and mood behavior with failing tests
- [ ] Add conversation-parser tests for expense/income statements, rupees/paise and k-format amounts, category/method/date inference, missing amount/purpose follow-ups, Hindi-English phrases, cancellation and non-transaction questions.
- [ ] Add mood tests for unknown records, budget pressure, recorded negative cash flow, goal completion and priority when a savings goal is complete but a pressure signal exists.
- [ ] Commit tests/spec/plan before adding implementation.
- [ ] Run CI and confirm the new tests fail because the planned helpers are not implemented yet.

**Expected:** The new tests fail for the missing exports/modules; existing tests remain unchanged.

### Task 2 — Implement deterministic transaction parsing
- [ ] Implement the pure parser with bounded amount parsing, clear type detection, common expense/income category mapping, local date handling and follow-up draft merging.
- [ ] Return "not a transaction" for ordinary questions and ambiguous mixed intents.
- [ ] Require amount and purpose before creating a record; default date locally and payment method to other.
- [ ] Run the focused tests and full project quality commands through CI.

**Expected:** Parser tests pass and transaction records match the existing Transaction type with manual/user-entered provenance and no receipt.

### Task 3 — Implement finance-aware Pip visual state and consistent SVG layers
- [ ] Implement the pure mood/outfit derivation with conservative unknown and pressure precedence.
- [ ] Add facial expression and outfit overlay groups to the existing SVG without changing the base pig artwork.
- [ ] Expose the same visual state to the hero, chat avatar, settings avatar and floating companion.
- [ ] Keep the existing action animations; verify reduced-motion and compact avatars remain low-cost.
- [ ] Run focused and full checks through CI.

**Expected:** The same SVG character changes expression/outfit based on verified snapshot data and preserves its existing actions.

### Task 4 — Connect conversational capture to the real finance data flow
- [ ] Route parsed transaction statements and pending follow-ups before the question-answer path.
- [ ] Persist only complete entries for authenticated users using existing addTransaction; never write sample preview data.
- [ ] Update active month after saving so the dashboard and activity list show the entry immediately.
- [ ] Return an accurate success/failure message with amount, category, date and payment-method status.
- [ ] Add clear usage examples to the assistant UI and keep optional details optional.
- [ ] Run tests, typecheck, lint and production build through CI.

**Expected:** Signed-in entries appear through the existing data provider; signed-out preview is read-only.

### Task 5 — Final review, handoff and verification
- [ ] Review the complete diff against the spec, inspect SVG layering and transaction writes for regression/security issues.
- [ ] Update docs/HANDOFF.md.
- [ ] Run the complete quality workflow and inspect every job result.
- [ ] Confirm only development moved; main and production are unchanged.
- [ ] Record deferred minor issues and test evidence.

**Expected:** CI green; no schema changes, new dependencies, merges or deployments.

## Review focus
- Transaction parser must not treat ordinary finance questions as write commands.
- Pending details must not leak across signed-in accounts or persist in local storage.
- Only addTransaction may create records; preview/sample data must remain read-only.
- The mascot's source geometry, palette and line style must stay consistent across variants.
- Mood logic must not infer a bank balance or apply a stigmatizing low-income label.
