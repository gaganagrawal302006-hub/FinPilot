# Pip Bilingual AI, Personality and Conversational Entry Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Preserve Pip's original character while adding financial expressions/outfits, intent-aware English/Hindi/Hinglish chat, voice input/output and automatic transaction capture for signed-in users.

**Architecture:** Derive mood from the verified Money Agent snapshot and layer SVG changes onto the existing mascot. The same local conversation pipeline handles typed and speech transcripts; it uses an optional on-device model for bounded semantic classification, validates all candidate facts locally, asks follow-ups for missing essentials and persists only through the existing FinPilot context. Native browser speech recognition/synthesis provide voice features with capability and privacy fallbacks.

**Tech Stack:** React 19, TypeScript, existing SVG/CSS, existing Supabase context and optional Transformers.js worker, browser Web Speech API, Node test runner with tsx.

**Spec:** docs/superpowers/specs/2027-01-01-pip-personality-and-conversational-entry-design.md

## Global constraints
- Development branch only. Do not modify main, deploy or touch production.
- The original Pip SVG remains the sole character drawing; no external image, replacement art or new animation library.
- No new paid/hosted AI or speech API, schema migration, Edge Function, service-role key or dependency.
- Existing optional on-device model may interpret bounded intents but never writes data and is not a source of transaction facts.
- Do not treat recorded income minus spending as bank balance.
- Public preview stays read-only; only existing addTransaction can create private records.
- The amount and purpose are required; notes, merchant, receipt and payment method are optional. Unknown payment method is other.
- Voice begins only after explicit action; disclose browser speech processing and store no recording or transcript history.
- TDD for behavior changes; run focused and full checks before any completion claim.

## Planned file changes
- src/features/assistant/conversational-transactions.ts: local extraction, fuzzy phrase handling and pending transaction drafts.
- src/features/assistant/conversation-language.ts: English/Hindi/Hinglish detection, speech locale helpers and bounded model-result validation.
- src/features/assistant/financial-mascot-state.ts: conservative finance mood/outfit state.
- src/features/assistant/voice-conversation.ts (or focused hook plus helper): speech-recognition lifecycle, language selection, text-to-speech and page visibility cleanup.
- src/features/assistant/PipAssistantProvider.tsx: shared conversation pipeline, optional model interpretation, persistence, follow-ups, language and voice state.
- src/features/assistant/PipAssistantContext.ts: expose shared language/voice/mascot state.
- src/workers/money-agent.worker.ts: bounded JSON intent classification and same-language response prompt.
- src/lib/money-agent.ts: Hindi fallback explanations and language-aware prompt generation using verified facts.
- src/features/assistant/PipMascot.tsx: face/outfit layers over existing SVG.
- src/features/assistant/PipChatPanel.tsx: mic, language switch, spoken-reply control, visible transcript and follow-up.
- src/features/assistant/PipCompanion.tsx, src/features/landing/AskFinPilotSection.tsx, src/features/settings/SettingsPage.tsx: shared appearance/voice preferences as needed.
- src/styles/index.css: matching face/outfit styles, voice-state controls, reduced-motion and responsive layout.
- tests/conversationalTransactions.test.mjs, tests/financialMascotState.test.mjs, tests/conversationLanguage.test.mjs, tests/voiceConversation.test.mjs as required.
- docs/HANDOFF.md: update feature description, browser requirements and privacy behavior.

## Tasks

### Task 1 — Red tests for understanding and language
- [x] Add parser tests for clean English, misspellings, imperfect grammar, Devanagari Hindi, Hinglish, amount/purpose follow-ups, date, method, correction, cancellation and finance questions that must not create transactions.
- [x] Add language tests for Hindi/English/Hinglish detection and en-IN/hi-IN speech locales.
- [x] Add tests validating model JSON allow-lists and rejecting fabricated/unparseable amounts or unknown intents.
- [x] Extend mood tests for unknown, cash-flow pressure, budget pressure, goal progress and precedence.
- [x] Commit tests before production modules and confirm CI fails for missing behavior.

**Expected:** New behavior tests fail for missing implementations, not test harness errors.

### Task 2 — Deterministic conversation and bounded model interpretation
- [x] Implement typo-tolerant local parsing and pending draft merging for common English/Hindi/Hinglish transaction phrases.
- [x] Add same-language detection and localized follow-up/cancellation/confirmation messages.
- [x] Add a structured worker intent action with a strict output allow-list. Ignore model-supplied numbers/dates unless independently present in the text or pending draft.
- [x] Use the worker for semantic intent when already enabled; keep a conservative local fallback if it is not.
- [x] Keep ordinary finance questions routed to insight tools, not transaction capture.
- [x] Run focused and full checks.

**Expected:** Common messages with misspellings still route correctly; uncertain meanings ask rather than create incorrect records.

### Task 3 — Localized Money Guide answers
- [x] Update the on-device answer prompt to respond in the user's detected language.
- [x] Add deterministic Hindi fallback explanations based only on the verified snapshot for every Money Agent tool.
- [x] Keep numeric facts and safety wording unchanged across languages, including the "not a bank balance" distinction.
- [x] Run money-agent and language tests.

**Expected:** English inputs receive English answers; Hindi/Hinglish inputs receive Hindi answers even when the optional model is disabled.

### Task 4 — Finance-aware Pip appearance
- [x] Implement the pure conservative mood/outfit derivation.
- [x] Layer expressions/outfits on the current SVG without modifying the mascot's core face, proportions or style.
- [x] Pass one shared mood to hero/chat/settings/companion avatars; keep face/outfit independent of the action animation.
- [x] Preserve mobile sizing and reduced-motion support.
- [x] Run state tests and full checks.

**Expected:** One recognisable Pip character changes mood and outfit from verified finance facts and still performs all existing actions.

### Task 5 — Voice conversation UI
- [x] Add explicit microphone activation, Hindi/English recognition locale switch, live transcript editing and stop controls.
- [x] Add spoken-reply control; voice-initiated turns may enable speaking by default and users can stop it at any time.
- [x] Prefer on-device speech recognition where supported; show an explanation when browser/provider recognition may be online.
- [x] Fall back gracefully to text-only when recognition is unsupported; choose matching installed Hindi/English system voices when available.
- [x] Stop recognition and synthesis on unmount/page hide; avoid background recording and never persist audio.
- [x] Run focused voice helper tests and all project checks.

**Expected:** Typed and voice messages share the exact same intent, clarification and save flow; voice failure never blocks text or records.

### Task 6 — Persistence integration, review and handoff
- [x] Save complete transactions only through addTransaction, only for authenticated users.
- [x] Refresh activeMonth after DB success; confirm visible activity/dashboard updates and honest failure handling.
- [x] Ensure no pending transaction state survives account change or enters localStorage.
- [x] Update Pip welcome/examples and docs/HANDOFF.md.
- [x] Review the entire development diff, run CI tests/typecheck/lint/build and inspect workflow results.
- [x] Confirm main and production are unchanged; record any deferred minor items.

**Expected:** CI green; no hosted API, new dependency, schema change, merge or production deployment.

## Review focus
- Model output is untrusted; transaction amounts/dates cannot be invented.
- Ambiguous requests and questions cannot be mistaken for write instructions.
- Pending drafts are in-memory only and are cleared on sign-out/account change. Pending context takes precedence over uncertain model labels; visible questions and question marks do not complete a draft.
- Voice input does not create background recording or claim all speech recognition is private/offline.
- Hindi/Hinglish matching does not make English prompts return Hindi.
- Pip art remains one existing illustration with unchanged base geometry and color identity.

## Verification record

- GitHub Actions run 53175784813 on commit 718d82e2eb7fcaf2537221bcaa06ed5306f44ac2: 77/77 tests passed; TypeScript, ESLint and Vite production build all passed.
- No dependencies, lockfiles, Supabase migrations, hosted endpoints or secrets were added.
- The implementation is committed to development only. main remains unchanged and no deployment was made.
- Manual verification still required in a real signed-in browser/device: Supabase insert and dashboard refresh, English/Hindi speech recognition and speech synthesis, microphone denial, hidden-tab cleanup, and responsive/reduced-motion visual QA.
- The final review was performed by the implementer; no separate reviewer tool was available.
