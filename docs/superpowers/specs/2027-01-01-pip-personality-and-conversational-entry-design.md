# Pip personality, bilingual AI and conversational transaction entry

## Goal
Keep Pip recognisably the same FinPilot pig mascot while making its expressions/outfits respond to recorded financial progress. Let signed-in users speak or type naturally to ask money questions and record income/expenses, with English/Hindi language matching and useful clarification.

## Character direction
- Keep the existing SVG mascot as the only character: same pig face, proportions, silhouette, line weights, gradients, navy/teal/gold/blush palette and friendly visual style.
- Add expression and clothing as SVG layers on that same drawing. No stock imagery, generated portraits, separate cartoon styles or replacement mascot.
- Expressions: curious/neutral when evidence is insufficient, concerned when recorded cash-flow or budget pressure exists, happy for positive recorded progress, delighted when a savings goal is substantially complete and no pressure signal exists.
- Outfits: original classic look, respectful teal-and-gold saver/coach variation during budget pressure, confident business variation for strong savings-goal progress. No beggar/torn-clothing/shame-based presentation.
- Preserve the existing note-counting, coin-toss, ledger-review and celebration actions. Face/outfit state is independent so each can combine with each action.
- SVG/CSS-only, compact avatars, mobile layouts, reduced-motion, no new heavy animation dependency.

## Financial state rules
- Use only the current signed-in Money Agent snapshot. Public preview records must never be treated as a user's personal state.
- Unknown/insufficient records => curious expression and classic outfit.
- Pressure takes priority: negative recorded income-minus-expense when income is recorded, or a budget with no headroom after upcoming commitments => concerned expression and saver outfit.
- With no pressure and active savings goals at least 75% complete in aggregate => delighted expression and business outfit.
- Otherwise, a positive recorded surplus or saved amount => happy expression and classic outfit; insufficient evidence stays curious.
- Never describe recorded income minus expenses as a bank balance or infer financial distress from missing income data.

## Conversational understanding
- Treat Pip as an intent-aware assistant, not a keyword form. Understand whether the person is recording money in/out, asking for advice/analysis, correcting an earlier detail, cancelling, or giving a follow-up answer.
- Support normal English, Hindi in Devanagari, everyday Hinglish in Latin script, mixed-language phrases, common spelling mistakes and imperfect grammar.
- Reuse the existing free, optional on-device model for semantic intent interpretation when it is enabled. Ask it for bounded structured intent, not a free-form database command. If it is unavailable, use a deterministic, typo-tolerant local parser for common phrases and ask a clarification when confidence is insufficient.
- Model output is untrusted. Validate intent against an allow-list, validate all fields and amounts locally, and never accept model-invented amounts or dates. Numeric values must be present in what the user actually said or in the explicit pending draft.
- Do not send user transactions, questions or voice audio to a new hosted AI endpoint. Do not add a paid provider, API key, backend function or new dependency.
- For an expense or income, identify direction, amount, purpose/category, date, payment method, merchant and optional note where stated.
- Amount and purpose are the only required fields to create a transaction. If either is missing or ambiguous, retain a temporary in-memory draft and ask a simple follow-up. Merge the reply into that draft. Permit corrections and cancellation before save.
- No confirmation step is needed once all required facts are clear. Save automatically through existing `addTransaction` for an authenticated user.
- Default date to local today. Support explicit today/yesterday and clear dates. An unstated payment method becomes `other`; never guess cash/UPI/card.
- Notes, merchant and receipt are optional. Store a note when the user explicitly says one. Do not require a receipt for any entry.
- Conversational records are manual/user-entered entries with no receipt. Existing Supabase RLS and user ownership remain the only persistence/security path.
- On signed-out preview, never change fictional sample data; explain sign-in is required to save.
- Update shared transaction state and active month after a confirmed database write so dashboard/activity totals refresh. On persistence failure, say nothing was saved.

## Language and voice experience
- Detect the language of typed text, including Hindi script and common Roman-Hindi/Hinglish cues. Replies and spoken output should follow the user's message language; English input gets English, Hindi/Hinglish input gets Hindi.
- Add microphone input and spoken replies using browser speech capabilities. Support Hindi (hi-IN) and Indian English (en-IN), with an explicit voice-input language selector because recognition engines generally need a recognition locale.
- A voice turn should enter the same intent understanding, validation, clarification and save pipeline as typed chat. Speak follow-up questions and answers in the selected/detected language. Allow the user to stop speech/listening.
- Prefer browser-provided on-device recognition when its API and language pack are available. Otherwise, clearly disclose before microphone use that the browser may process audio through its speech service; FinPilot must not upload/store voice recordings itself.
- Speech synthesis uses the device's installed voice where available. If speech recognition or a requested language voice is unavailable, retain full text interaction and show a useful message; never block finance features.
- Voice must be opt-in through a direct user action. No background microphone access, recordings or persistent transcript storage. Clean up active recognition/synthesis when the assistant unmounts or the page is hidden.
- Keep a visible transcript so the user can correct recognition mistakes before it is saved. Voice follow-ups can be spoken and processed like normal messages.

## Non-goals
- No bank connection or bank-balance inference, paid/cloud AI inference, schema migration, hosted speech-to-text API, mandatory receipt or background transaction import.
- The existing Qwen 2.5 0.5B model is small and its public card does not specifically guarantee Hindi quality. It is an optional intent/explanation aid, not a source of truth. Deterministic Hindi responses and local validation must remain available.

## Acceptance criteria
1. Existing Pip character remains the same; expressions/outfits are drawn in its existing visual style/palette and all actions remain available.
2. Mood uses only signed-in snapshot data and safely handles unknown/pressure states.
3. English, Hindi and common Hinglish messages route to the correct task and match response language.
4. Common typos and grammar mistakes are understood by local model when enabled and typo-tolerant fallback where possible; ambiguous intent asks rather than guesses.
5. Complete income/expense messages save without opening the quick-entry form; amount/purpose follow-ups complete the draft.
6. Transaction numbers/dates are never invented by the model; corrections/cancellation work before save.
7. Signed-out preview never writes; signed-in saves use existing `addTransaction`, update dashboard/activity, and report errors honestly.
8. Mic input can capture en-IN and hi-IN, transcripts are editable before sending, and voice replies can be stopped/toggled.
9. Unsupported browsers still support text chat; voice processing disclosure is clear and no recordings are saved.
10. Notes, merchant, receipts and payment method remain optional; unspecified payment method is `other`.
11. Tests cover parser, language detection, follow-ups, model-output validation, mood precedence and failure/unknown cases.
12. Typecheck, lint, build and full test suite pass; no new dependency, paid API, schema change, production deployment or main-branch change.
13. Future intentions, advice questions, visible question-mark prompts and unrelated replies never save as completed transactions. Pending conversational context takes precedence over an uncertain model label.
