# FinPilot Ordered Build Plan

Complete and verify each milestone before starting the next.

## 0. Repository bootstrap
Inspect the starter repository; choose the package manager; scaffold React + TypeScript + Vite; add Tailwind CSS 4, lint/typecheck/build scripts, route skeleton and a lockfile. Verify install, typecheck and build.

## 1. Database design
Agree on profiles, documents, transactions, commitments, bills, reconciliation_results, budgets, savings_goals and insights. Define relationships, ownership, integer minor-unit money fields, indexes and status enums. Review migrations before applying.

## 2. Supabase security
Apply versioned migrations; enable RLS and owner policies; create private financial-documents Storage bucket and owner-only policies; test with two users; configure Auth redirects.

## 3. Contracts and app shell
Agree shared TypeScript types, API requests/responses and error formats. Build design tokens, responsive app shell, navigation, routes, loading/empty/error states and motion primitives.

## 4. Authentication
Email/password signup and login, session persistence, logout, email verification and password recovery. Add Google OAuth only when credentials and callbacks are ready.

## 5. Transactions
Manual quick-add, CSV import and review, categorization, search, filters, monthly totals and duplicate warnings.

## 6. Documents
Private upload, metadata, CSV and text-based PDF parsing, extraction drafts, confidence/warnings, review and idempotent confirmed import. OCR is later.

## 7. Commitments
Create/edit recurring commitments, candidate detection, user confirmation, due dates, amount mode and history.

## 8. Reconciliation
Match bills to commitments and transaction evidence. Compare merchant, amount, date, currency and billing period. Prevent reuse of one transaction across bills. Ambiguous matches require review.

## 9. Dashboard and monthly summary
Deterministic income/expense totals, categories, month comparison, upcoming obligations, alerts and explainable insights.

## 10. Budgets, goals and next-month plan
Category budgets, savings goal progress and next-month known commitments/estimates. Do not invent disposable income.

## 11. AI assistant and smart savings
Server-side provider adapter, allowlisted finance tools, validated outputs, fallback without API credentials and evidence-based suggestions.

## 12. Motion and responsive QA
Page transitions, chart reveals, count-up figures, upload stages, reconciliation timeline, micro-interactions, mobile layouts, accessibility and reduced-motion support.

## 13. Security, deployment and release verification
Two-user RLS/Storage tests, Edge Function authorization, API secret checks, production build, browser QA and a controlled release.

## Definition of done
Tests/typecheck/build pass; diff reviewed; no secrets or real financial records committed; docs/HANDOFF.md updated.
