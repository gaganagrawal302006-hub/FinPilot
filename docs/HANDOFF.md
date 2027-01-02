# FinPilot release handoff

Updated: 2027-01-02

## Current release

- Repository: `gaganagrawal302006-hub/FinPilot`
- Branch: `main`
- Final release commit: `0c89f7f067d39cce8d5ef4c88862bd80e0b65f80`
- Release PR: [#15 — Finalize FinPilot: Pip voice, loan tracking and release hardening](https://github.com/gaganagrawal302006-hub/FinPilot/pull/15)
- PR #15 is merged. The earlier separate voice PR #14 and conversation-polish PR #12 were closed as superseded by the consolidation.
- The release PR quality workflow passed: 207 tests, TypeScript, ESLint and Vite production build.
- The frontend has not been deployed by this release.

## Shipped product work

- Personal finance home, activity, bills, budgets, savings goals, insights, documents and Pip Money Guide.
- Natural-language expense/income capture, English/Hindi/Hinglish handling, multiple-entry parsing and targeted follow-ups.
- Hosted Pip model routing through the authenticated Supabase `money-coach` Edge Function, with deterministic finance calculations, write validation and fallback.
- Continuous voice conversation mode: browser microphone recording, automatic turn detection after roughly 1.8 seconds of silence, automatic submission, visible transcript, spoken reply and automatic listening continuation.
- CSV and selectable-text PDF statement parsing through local review before import.
- Confirmed commitment payment matching, recurring-payment candidates, budget suggestions, purchase and urgent-cash planning.
- Loans expense category with recipient, repayment-expectation metadata, optional expected repayment date, linked partial repayments and outstanding-balance calculation.

## Loan tracking data

- Migration: `20270102132030_loan_tracking_metadata` (applied to Supabase project `jmpegqihlrmcijppyrax`).
- Existing transaction rows were preserved.
- `public.transactions` remains RLS-enabled with its existing authenticated owner-only policy.
- The migration enforces same-user repayment references, valid loan metadata, and a maximum total repayment no greater than the original loan principal.
- A rollback-safe database check accepted a partial repayment and rejected an overpayment. Test rows were removed; a follow-up query found zero leftover test rows.

## Hosted Supabase function

- `money-coach` is active at version 10 with JWT verification enabled.
- Version 10 was deployed from `main` source at `supabase/functions/money-coach/index.ts`, replacing the previous retired HTTP 410 stub.
- The function expects `PIP_AI_API_KEY` and optional model/base URL selectors as Supabase Edge Function secrets. Secret values were not read or exposed during this release.
- Deployment status is verified, but a successful signed-in Groq answer and a real Whisper microphone transcription still require browser-level testing with the user's account.

## Deployment hold

- `vercel.json` currently has `git.deploymentEnabled: false`.
- This deliberately pauses all automatic Vercel Git deployments while the production quota resets.
- No final Vercel deployment has been triggered.
- At the approved final deployment window, change this to disable all branches except `main`, then trigger the single production build/deployment. Do not deploy feature branches or interim commits.

## Remaining pre-demo / pre-submission checks

1. Pull the current `main` branch locally, install from the lockfile, run tests/typecheck/lint/build and start Vite.
2. Sign in locally and verify transaction save, loan create, ₹500 partial repayment against a ₹4,000 loan, updated outstanding ₹3,500, and that returned principal is not counted as earned income.
3. Test signed-in Groq Pip answers and verify deterministic fallback when provider quota/network is unavailable.
4. Test actual microphone permission, Whisper transcription, transcript display, speech reply and stop/resume flow on the demo browser/device.
5. Test the app at mobile and desktop viewport sizes, including dark and light themes.
6. Keep synthetic finance data on public demo screens. Never display real account records during a public pitch.

## Known items

- The Supabase security advisor reports leaked-password protection is disabled; this is an existing Auth configuration warning, not caused by the loan migration.
- Groq quotas and rate limits are provider-controlled and can change. Do not describe the free tier as unlimited.
- No automatic bank connection/live sync is included.
- This repository documents the Problem Statement 2 feature coverage used during development. The official statement text/rubric itself is not checked into the repository, so final claim-by-claim judging alignment must be checked against the event's exact published brief.
