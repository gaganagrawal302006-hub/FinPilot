# FinPilot Product Blueprint

## Product
FinPilot — Understand your money. Plan it better. Save smarter.

An AI-powered personal finance decision-support app for everyday spending, recurring commitments, bills, budgets and short-term savings goals.

## Problem
Financial information is scattered across bank statements, receipts, bills and manual records. Transaction visibility alone does not explain upcoming obligations, bill changes, payment evidence, unusual spending or practical actions.

## Core differentiator: commitment-aware planning
Connect four types of evidence:
1. Expected — what a commitment should cost and when it is due.
2. Billed — what the actual invoice says.
3. Paid — what receipt/payment evidence shows.
4. Reconciled — whether a matching transaction exists in the available statement.

Then explain differences and their next-month impact.

Example: expected internet bill ₹999, invoice ₹1,099, matching bank debit ₹1,099. FinPilot flags a ₹100 increase, shows supporting records and updates the next-month estimate.

A cancellation notice followed by a debit may be flagged as a possible post-cancellation debit, never automatically labelled fraud.

## Main modules
- Financial data hub: CSV/PDF statements, bills, receipts and supporting evidence.
- Transactions: categorize income and expenses; quick manual entry.
- Commitments: rent, utilities, mobile, internet, subscriptions, EMIs, insurance and recurring dues.
- Reconciliation: compare expected, billed and paid evidence with bank transactions.
- Smart savings: evidence-based opportunities, unusual spending and bill changes.
- Monthly plan: upcoming obligations, variable-spend estimates and budget suggestions.
- Goals: targets and progress; this is not a wallet.
- AI assistant: natural-language questions answered from authenticated, calculated data.
- Monthly report: totals, observations and action items.

## Document workflow
Upload multiple files -> identify type -> extract fields -> validate -> show confidence and warnings -> user reviews -> confirmed import -> reconciliation and insights refresh.

Start with CSV and text-based PDFs. Add image OCR after the core workflow works.

## UX principles
- Premium, calm fintech aesthetic.
- Deep navy/charcoal, emerald accent, amber attention states and restrained red errors.
- Clear typography, consistent spacing and readable money values.
- Responsive desktop and mobile layouts.
- Cinematic but purposeful transitions.
- Every insight follows What happened -> Why it matters -> What you can do.

## Trust and safety
- Everyday budgeting only; no investment advice.
- No bank credentials, OTPs, UPI PINs or CVVs.
- No unsupported live-price claims.
- No AI-invented totals or confirmed matches.
- Income is optional; do not infer disposable income without sufficient data.
- Distinguish confirmed amounts from estimates.
