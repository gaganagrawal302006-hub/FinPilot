# Current Development Handoff

## Current state

- Existing product-development branch: `gagan/frontend`.
- The Pip financial personality, bilingual conversation and voice implementation described below is on `development`.
- `main` remains unchanged. No production deployment was made.
- Public landing page and signed-in application have separate navigation.
- Primary app navigation is Home, Activity, Bills, Savings and AI money guide. Settings is available from the account menu.
- Home shows a large piggy-bank visual and a monthly remaining-money estimate calculated from recorded income minus recorded expenses.
- Dark and light themes use coordinated colors.
- No seeded finance records are created.

## Supabase backend

- Project: `FinPilot` (`jmpegqihlrmcijppyrax`), region `ap-south-1`.
- Finance tables: profiles, transactions, commitments, budgets and savings_goals. RLS is enabled on each.
- Private Storage bucket: `finpilot-receipts`, with user-folder policies.
- Applied migrations: `finpilot_core_user_data`, `finpilot_ai_usage_limits`, `finpilot_service_role_function_access`, `finpilot_ai_usage_service_policy`, `finpilot_remove_hosted_ai_usage`.
- The former `ai_usage_events` table was removed; the hosted AI function currently relies on provider-side free quota controls and a lightweight per-instance request limit.
- `money-coach` is being reinstated as an authenticated Qwen 3.8 Flash adapter. Store `QWEN_API_KEY` in Supabase Edge Function Secrets; never expose it in the browser or repository.

## Authentication and persistence

- Supabase email/password signup, sign-in, sign-out and password reset.
- Transactions, commitments, budgets and savings goals persist to Supabase.
- Optional receipt uploads use private Storage; if upload fails, the expense can still be saved without a receipt.
- CSV files are parsed in the browser; the original statement is not uploaded. Confirmed transaction rows are inserted into Supabase and the import UI waits for the database response before reporting success.
- CSV category suggestions include confidence levels and can be corrected in the review table. Unknown payment methods stay as `other` instead of being assumed to be bank transfers.
- The CSV import preview shows all parsed rows, possible duplicates are warnings by default (not silently skipped), and undo removes only the records created by that import after the database confirms deletion.
- No financial records are stored in localStorage.

## Hosted FinPilot Money Agent

- `src/lib/money-agent.ts` contains deterministic finance tools, verified facts and the fallback answer path.
- Signed-in Pip conversations use hosted Qwen 3.8 Flash through the authenticated `money-coach` Supabase Edge Function.
- The Edge Function authenticates the Supabase user, keeps `QWEN_API_KEY` server-side, limits request size and per-instance request rate, and returns safe fallback errors when Qwen is unavailable or quota-limited.
- The browser does not download a language model; no WebGPU, WASM inference worker or model cache is required.
- Qwen helps classify ambiguous completed-transaction wording and explain the deterministic Money Agent snapshot. It cannot calculate authoritative financial values, access Supabase or report a write as successful.
- The normal parser, amount/date validation, typed action handlers, Supabase RLS and verified calculations remain authoritative and continue when hosted AI is unavailable.
- Voice recognition and speech synthesis remain browser-managed; they are separate from hosted Qwen.
- Default Qwen setup: add `QWEN_API_KEY` in Supabase Project → Edge Functions → Secrets. Optionally set `QWEN_BASE_URL` to the Singapore workspace API host. To swap providers later, `PIP_AI_API_KEY`, `PIP_AI_BASE_URL` and `PIP_AI_MODEL` override the Qwen-specific values. Enable Alibaba Model Studio **Free Quota Only** to stop inference when the Qwen free quota is exhausted.

## Local setup

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Verify with:

```powershell
npm run typecheck
npm run lint
npm run build
```

## CSV import foundation (2027-01-01)

- Added automated CSV parser tests and a GitHub Actions quality workflow.
- The first test run confirmed four regressions in the previous parser: impossible dates were accepted, unknown payment types were assumed to be bank transfers, merchant/category confidence was unavailable, and reference-number variants were not flagged as possible duplicates.
- The CI install currently uses `npm install` because the checked-in npm lockfile was out of sync with `package.json`; this should be repaired before relying on `npm ci` in deployments.

## Finance intelligence and user experience (2027-01-01)

- The Bills screen shows possible recurring payments for the user to confirm before they become active bills or subscriptions.
- The Money Guide includes monthly observations and action items, historical expense forecasts, unusual-spending alerts, recurring-payment signals and savings-goal progress.
- Budget summaries include both spending already recorded and unpaid upcoming bills due in the selected month.
- Forecast estimates use up to six previous calendar months and need at least three months containing recorded expenses. They are estimates, not guarantees.
- The Insights screen uses everyday labels, icons, an original inline forecast illustration, subtle transitions and optional magnetic movement on primary buttons. Reduced-motion preferences are respected.

## PDF bill review (2027-01-01)

- PDF.js reads selectable text from uploaded bill PDFs in the browser; the document itself is not uploaded for extraction.
- The bill parser accepts clearly labelled payable amounts, validates invoice/due dates and ignores unlabelled currency values.
- Extracted details appear as a review draft. FinPilot creates a one-time bill only after the user clicks “Add this bill to Bills”.
- Scanned PDFs and images are not OCR-processed; users can enter bill details manually.

## Homepage Ask AI experience (2027-01-01)

- Added the original Pip pig mascot and an Ask AI section to the public landing page.
- Guest questions use explicitly labelled fictional sample records held in memory only. Signed-in users query their own records after the provider has finished loading.
- The homepage reuses the deterministic Money Agent tools and hosted Qwen for signed-in users; guest/sample data uses the deterministic fallback because the hosted function requires authentication.
- Only recent topic labels are stored locally to personalise follow-up suggestions. Question text and finance records are not stored for this feature.
- Voice interaction and English/Hindi spoken replies are planned but are not implemented yet.

## Pip mascot and cross-page companion (2027-01-01)

- Pip uses one shared Money Guide provider across the homepage and signed-in app pages; conversation state stays mounted as users move between finance routes. Hosted inference is stateless per request and requires no browser worker.
- The mascot's idle, note-counting, gold-coin toss, ledger-review and answer-celebration motions are driven by the selected deterministic Money Agent tool.
- A browser preference controls whether the floating Pip companion appears on other app pages. The homepage mascot remains visible when that preference is off.
- The companion opens the same assistant panel without navigating away. Hosted Qwen is called through the existing Supabase project; no finance schema migration or conversation-text persistence was added.
- Reduced-motion preferences disable continuous and action animations.

- GitHub Actions quality run [53169639628](https://github.com/gaganagrawal302006-hub/FinPilot/actions/runs/53169639628) on development commit 65098c5 passed: 34 tests, TypeScript, ESLint and Vite production build.
- Source and CI checks are complete for Pip; desktop/mobile browser visual QA has not yet been performed. No production deployment or merge to main was made.

## Remaining verification

- Run typecheck, ESLint and production build on the local Windows checkout.
- Complete signup, email verification, sign-in, password reset and sign-out.
- Verify that two separate accounts cannot read each other's rows.
- Add and refresh a ₹35 cash expense and an ₹80 auto-rickshaw expense without receipts.
- Verify optional receipt upload and CSV import.
- Add the Qwen API key to Supabase Edge Function Secrets and deploy the updated `money-coach` function.
- Test signed-in hosted Qwen answers, intent classification, timeout/quota failures and deterministic fallback; guest preview must remain read-only and use synthetic data.
- Test English/Hindi voice recognition, transcript editing, local speech-pack availability and the browser speech-service disclosure fallback, Hindi text-to-speech voice, microphone denial and stop controls.
- Complete mobile and dark-theme browser QA before merging or deploying.

## Known limitations

- Hosted Qwen requires an active internet connection and a valid server-side provider key. Free quota, rate limits and expiry apply; deterministic answers remain available if it fails.
- No automatic bank connections or live statement sync.
- Text-based bill PDFs are read locally and displayed as review drafts; a one-time bill is saved only after user confirmation. Image-only PDFs and photos are not read automatically, and original files remain temporary browser previews.
- PDF bank-statement transaction extraction is not implemented; CSV statement import is supported.
- Payment reconciliation is not yet a persistent end-to-end workflow.

## Pip finance-aware personality and bilingual voice (2027-01-01)

- Pip keeps the existing inline SVG character and adds only face-expression and outfit layers using its original blush, navy, teal and gold palette. The same mascot is shown on the homepage, in the assistant and in the signed-in companion.
- Pip's expression/outfit follows the signed-in user's recorded income, spending, budget headroom after upcoming commitments and savings-goal progress. Sparse or missing records keep Pip neutral; recorded income minus expenses is never represented as an actual bank balance.
- Signed-in users can report an expense or income in everyday English, Hindi or Hinglish. The local parser handles common typos, grammar variation, categories, dates and payment methods; if amount or purpose is missing, Pip asks a follow-up. Ambiguous multiple amounts are not saved until clarified.
- Once required details are clear, Pip saves using the existing authenticated \`addTransaction\` path and changes the active month so shared dashboard and activity data refresh. No schema migration, service-role key or hosted AI inference endpoint was introduced. Preview/sample records stay read-only.
- Hosted Qwen classifies ambiguous conversation intent (question, income or expense) and may explain answers; it cannot provide transaction amounts/dates or write to the database. Numeric transaction facts must come from the user's words or an explicit pending draft and pass local validation. When hosted AI is unavailable, deterministic transaction parsing and verified finance answers remain available.
- Voice input supports an English/Hindi locale switch and leaves the transcript in the text field for review before sending. Spoken replies use the device's installed en-IN/hi-IN voice when available. Recognition capability is checked before microphone activation; where on-device speech recognition is unavailable, the UI discloses that the browser may use its speech service. FinPilot does not record or store microphone audio and text chat remains available when voice is unsupported.
- Recognition and speech are stopped when the tab is hidden or assistant unmounts. Voice starts only after explicit user action; speech replies can be turned off or stopped.
- Future plans, advice questions and comparisons do not save as completed transactions, even if the optional model misclassifies them; local completed-transaction checks take priority.
- No paid AI or speech provider, new dependency, database migration or production deployment was added.

## January 2027 account, Pip and document updates

- The signed-in Settings page supports editing the display name through Supabase Auth user metadata, uploading a private avatar to the existing finpilot-receipts bucket, signing out, clearing finance records while retaining the account, and permanent account deletion after typing DELETE.
- delete-account is deployed to the existing FinPilot Supabase project with JWT verification enabled. It verifies the caller's user token, enumerates and removes only that user's objects in the private receipt bucket, then deletes that Auth user with the Admin API. No service-role/secret key is exposed to the browser.
- Pip can accept image receipts and payment screenshots directly in its chat. Tesseract.js OCR runs in a browser worker; extracted amount/date/merchant/counterparty can be reviewed and edited before a receipt purchase is confirmed. A payment proof remains unclassified and is never auto-saved as a purchase.
- Person-to-person outflows recorded in Pip are explicitly marked as needing purpose confirmation. Pip can match a later shortfall question against recent UPI/person-to-person outflows and asks whether the original payment was a loan, purchase/payment, gift or own-account transfer. The follow-up annotation changes only the note; original amount/date are preserved.
- Dashboard has a quick manual expense action and a red upload/debit-details action that opens Documents & Statement Import.
- No finance schema migration was added. Existing transaction records are not rewritten. main is not modified.
- Cost notes: no new paid API or subscription was introduced. OCR engine/language data are downloaded from public CDNs and use the user's browser bandwidth/storage. Supabase account deletion uses the existing project's Edge Functions and Storage quotas. Verify actual free-tier quota usage in the Supabase Dashboard before public demos.
- Verification status must be checked from the current Vercel deployment. Do not treat code commits alone as a successful build or production release.

## January 2, 2027 — forward-looking purchase and savings planning

- Pip recognises future-purchase intent in English and Hinglish (for example, thinking about buying a PS5 or `mai soch rha hu PS5 lene ka`). It asks for the price if missing and does not save a future purchase as a completed expense.
- A signed-in user's private `profiles` row stores a manual available-balance snapshot, its as-of date, a minimum cash reserve, salary payday day and optional expected salary amount. This is not a bank sync. Keep the current balance updated in Settings → Money planning.
- The purchase planner simulates the next 60 days using current available funds, active commitments, possible recurring payments detected from transactions, a salary date/amount supplied in settings or supported by repeated salary history, and an estimated day-to-day spending baseline when enough recent history exists. Bills and possible recurring payments are shown by date; inferred dates/amounts are labelled estimates.
- Savings suggestions use the previous three complete months to propose optional reductions in flexible categories, including subscriptions, and an illustrative monthly cap. The assistant must not recommend cutting essential spending as a requirement.
- A savings-goal balance is reported separately and is never automatically added to spendable account cash. When the available-balance snapshot is missing or stale, Pip asks the user to enter/update it rather than treating income minus expense as bank balance.
- When Pip has asked for a product price, a bare amount is interpreted as price. After the price is known and Pip asks for spendable funds, a bare amount is interpreted as today's available balance and saved with today's date. The follow-up state records whether Pip is waiting for the price or the balance.
- `tests/purchasePlanner.test.mjs` covers PS5/Hinglish intent, price parsing, a subscription due before payday, salary inferred from repeated monthly salary records, and the requirement for an explicit available-balance snapshot.
- The work remains on `development`; do not merge into `main` or deploy production until GitHub quality checks and Vercel build status are verified.


## January 2, 2027 — zero-wait Pip, bilingual voice and expressive mascot

- At the time of this earlier implementation snapshot, Pip used deterministic TypeScript finance tools and an optional local Qwen model. This was superseded later on January 2, 2027 by the hosted Qwen migration documented under Current state and Hosted FinPilot Money Agent.
- Completed transaction statements such as "Bought a TV for 10k" should save the amount already stated and confirm the recorded item/amount, with only an optional follow-up for extra detail. Generic product names are retained instead of being dropped by purpose extraction.
- A savings-planning request first checks for recent unclassified person-to-person UPI outflows. When a likely counterparty is found, Pip asks whether it was money lent, money owed, a purchase/payment, gift or own-account transfer before relying on it in planning. Classification only annotates the existing record; it does not change the amount/date or treat lent funds as available cash.
- Hindi and Roman-Hindi amount phrases such as "char hazaar", "4 hazaar", "four thousand" and "चार हजार" are normalized locally. No third-party translation or speech endpoint is called.
- The voice-language selector controls transcript script and Pip's spoken response: English mode displays recognised Hindi in Roman Hinglish where the browser returns Devanagari; Hindi mode preserves Devanagari and maps common Roman-Hindi words into Hindi script. Offline recognition uses the browser's on-device language pack only. If the browser does not support or cannot prepare the pack, Pip shows an error and leaves text entry available; it never silently falls back to remote audio processing.
- Browser-managed English/Hindi speech packs may need a one-time install on the first explicit voice action. This is separate from hosted Qwen and has no model-token quota. Browser support and installed TTS voices vary by device.
- The large homepage Pip, chat avatar and floating companion share the same action-driven facial expressions. SVG gradient IDs are unique per instance; expression changes and motion use CSS/SVG only, without a video, canvas, animation library or external asset.
- Validation to complete: unit tests for generic product purchases, Hindi number amounts, transcript-script conversions, finance clarification, typecheck, lint and production build. Browser/device QA is still required for actual microphone, language-pack install, Hindi/English pronunciation and small-screen mascot animation.

## January 2, 2027 — urgent cash planning and improved Pip speech

- Pip recognises urgent cash needs such as "I need 5k urgently" and common Roman-Hindi/Hinglish variants. If the amount or deadline is missing, it asks for that detail instead of inventing one.
- Before planning, Pip checks for a recent unclassified person-to-person UPI outflow and asks whether it was a purchase/payment, money lent, money borrowed, gift or own-account transfer. Ambiguous loan direction is clarified against the saved transaction direction. Any confirmed annotation preserves the original amount and date.
- A repayment promise is treated as possible future money, never cash already available. A repayment is counted only after the user records the money actually received.
- The urgent-cash planner uses the user's available-balance snapshot, minimum reserve, recorded bills/commitments, salary planning inputs, recent flexible-spending patterns and active savings goals. When the available-balance snapshot is missing or stale, Pip says so rather than substituting income minus expenses.
- Pip lists active savings goals and asks which, if any, the user wants to consider delaying. Goal tracker balances are not treated as liquid cash, and Pip does not move money or change savings-goal balances.
- Speech synthesis now uses faster, sentence-sized utterances, waits briefly for browser voices to load, selects a matching English/Hindi voice where available, and changes speech rate/pitch plus mascot action for supportive, thoughtful and urgent replies. The browser speech engine still controls the actual voice quality and expressiveness; no paid or hosted speech API is used.
- Regression tests cover urgent English/Hinglish wording, deadline detection, loan-direction clarification, earmarked goal balances, faster delivery, speech cleanup and chunking.
- This work is contained in PR #11 on `feature/ps2-final-completion`. Do not merge or deploy until all GitHub quality checks and manual browser/device QA are complete.


## January 2, 2027 — persistent bill-payment matching

- Added a user-confirmed workflow on Bills & recurring commitments to match an existing expense to a commitment for the selected month.
- Match suggestions are ranked by merchant/name, category and amount similarity; possible duplicates and already-linked expenses are excluded. No payment is auto-confirmed.
- The match is persisted in the existing commitments.history JSONB field with transaction ID, payment date, actual amount and amount-difference flag. No migration or table change is required.
- Budget commitment calculations now prefer a confirmed paid-history entry over the legacy text/amount heuristic, preventing a confirmed bill from remaining counted as upcoming.
- A selected transaction is linked, never copied; the workflow cannot create a duplicate expense.
- Validation: GitHub Actions quality workflow to run on this branch update. Browser interaction and Supabase persistence still require manual verification before release.


## January 2, 2027 — evidence-based budget starting limits

- Added optional budget suggestions to Pip's budget response, monthly review and the Budgets page.
- Suggestions are based on category spending recorded in each of the three preceding complete calendar months, exclude possible duplicates and current-month budgets, and round up to a ₹100 increment.
- The user must choose "Use suggestion" and save the prefilled form; no spending limit is created automatically.
- The UI and assistant explain that recorded spending history is not a full affordability assessment. Users should review income, bills and savings needs before adopting a limit.
- The fixed/variable bill reconciliation flag now reports an amount difference only for fixed commitments; fluctuations in variable bills are not labelled unexpected.
