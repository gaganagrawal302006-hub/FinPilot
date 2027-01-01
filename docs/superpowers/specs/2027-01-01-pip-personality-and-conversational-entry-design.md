# Pip personality and conversational transaction entry

## Goal
Keep Pip recognisably the same FinPilot pig mascot while making its expressions and outfit respond to recorded financial progress. Let signed-in users record income and expenses by telling Pip naturally, without opening the manual transaction form.

## Character direction
- Keep the existing SVG mascot as the only character: same pig face, proportions, silhouette, line weights, gradients, navy/teal/gold/blush palette and friendly visual style.
- Add expression and clothing as SVG layers on that same drawing. Do not swap in stock imagery, generated portraits, separate cartoon styles or a different mascot.
- Expressions: curious/neutral when there is not enough evidence, concerned when recorded cash-flow or budget pressure exists, happy for positive recorded progress, and delighted when a savings goal is substantially complete with no pressure signal.
- Outfits: original classic look, a respectful teal-and-gold saver/coach variation during budget pressure, and a confident business variation for strong savings-goal progress. No beggar, torn-clothing or shame-based presentation.
- Preserve the existing money-counting, coin-toss, ledger-review and celebration actions. Face/outfit are independent visual state so they can combine with an action.
- Keep the SVG/CSS-only approach, low-motion compact avatars, mobile layout and reduced-motion support. No animation framework or new dependency.

## Financial state rules
- Use only the current signed-in Money Agent snapshot. Public preview data must never be treated as a user's personal state.
- Unknown/insufficient records => curious expression and original outfit.
- Pressure takes priority: a negative recorded income-minus-expense result when income is recorded, or a budget with no remaining headroom after upcoming commitments => concerned expression and saver outfit.
- If there is no pressure and a valid active savings-goal total is at least 75% complete => delighted expression and business outfit.
- Otherwise, a positive recorded cash-flow result or saved amount => happy expression and original outfit; insufficient evidence stays curious.
- Never call recorded income minus expenses a bank balance, and never infer that missing income data means the user is out of money.

## Conversational entry
- Recognise clear natural-language statements that the user spent/paid money or received/earned money. Support common English and everyday Indian wording (for example, "I spent ₹45 on tea via UPI", "salary of ₹20,000 came yesterday", and "₹60 auto ka kharcha cash").
- Extract amount, direction, date, description/purpose, a likely category, payment method and optional merchant/note when stated.
- If amount or purpose is missing, keep a temporary in-memory draft and ask a direct follow-up with examples. Merge the user's reply into that draft.
- Once amount and purpose are known, save automatically for an authenticated user through the existing FinPilot addTransaction path. Do not require a second confirmation or any manual form.
- Default an unstated date to the user's local current date. Represent an unstated payment method as "Other"; never guess cash, UPI or card.
- Notes, merchants and receipts remain optional. A note explicitly included in the user's message is stored; missing optional details do not block saving.
- Store conversational entries as manual/user-entered records with no receipt. Keep the existing RLS/account ownership protections; add no service role, endpoint or database schema.
- In preview or when signed out, explain that sign-in is required before saving and never change sample records.
- On save, confirm the exact amount, description, category, date and payment-method status. Update the app's shared transaction state and active month so dashboards and activity refresh immediately.
- If persistence fails, clearly say nothing was saved and show the error; never claim success.

## Non-goals
- No bank account connection, bank-balance inference, paid AI API, hosted AI inference, receipt requirement, schema migration or background transaction import.
- The optional on-device language model remains for explanations only; structured writes use a bounded local parser and verified app data.

## Acceptance criteria
1. Existing Pip artwork remains the same character; expression/outfit differences are visibly drawn in the existing art style and palette.
2. Face/outfit changes are derived from current user's data and can coexist with existing mascot actions.
3. Missing or sparse records never trigger a false "out of money" state.
4. Clear income/expense statements save without opening the quick-entry modal.
5. Missing amount/purpose causes a follow-up; the reply completes the pending draft.
6. Signed-out users cannot save and preview data is unchanged.
7. Saved entries use existing persistence and ownership, appear in the in-memory transaction list, and refresh dashboard totals.
8. Notes/merchant/payment method/receipt are not made mandatory; unknown payment method is not falsely guessed.
9. Tests cover parsing, follow-ups, dates, categories, intent false positives, state precedence and safe unknown handling.
10. Typecheck, lint, production build and full test suite pass; main and production remain untouched.
