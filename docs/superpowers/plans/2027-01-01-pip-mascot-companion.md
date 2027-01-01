# Pip Mascot and Companion Implementation Plan

> **For agentic workers:** Execute this plan inline, task by task. Keep all changes on the development branch; never merge or deploy as part of this plan.

**Goal:** Make Pip animate in response to Money Guide questions and provide the same assistant as a configurable floating companion across signed-in finance pages.

**Architecture:** A shared assistant provider owns one conversation and one optional on-device worker. The homepage and floating drawer reuse the same chat UI and an SVG mascot whose motion is driven by Money Agent tool states.

**Tech Stack:** React 19, TypeScript, existing CSS tokens, existing Money Agent and Web Worker. No new dependencies or database migrations.

**Spec:** docs/superpowers/specs/2027-01-01-pip-mascot-companion-design.md

## Global Constraints
- Keep the AI inference architecture on-device / deterministic; do not add hosted AI API keys.
- User money data remains in the existing signed-in FinPilot provider and under its current RLS model.
- Do not persist assistant message text or finance records for this feature.
- Preserve mobile layout, keyboard access and reduced-motion support.
- Persist showPipOnAppPages through the existing UI preference storage.

## Review Focus
- A guest must never see another signed-in user's conversation or private records.
- A user with showPipOnAppPages=false must not see the floating companion, but must still see the homepage mascot.
- Navigating between /app/* routes must not reset the active conversation or create duplicate workers.
- Reduced-motion users must not receive continuous or attention-grabbing animations.
- Tool actions must never make financial calculations appear randomized.

---

### Task 1: Mascot behavior rules

**Files:**
- Create: src/features/assistant/mascot-behavior.ts
- Test: tests/pipMascotBehavior.test.mjs

**Interfaces:**
- getMascotActionForTool(tool: MoneyAgentTool): MascotAction
- shouldShowPipCompanion(pathname: string, authenticated: boolean, enabled: boolean): boolean

- [x] Write behavior tests first and verify they fail against a stub implementation.
- [ ] Implement the explicit action map and route visibility predicate.
- [ ] Run npx tsx --test tests/pipMascotBehavior.test.mjs; expected all four tests pass.

### Task 2: Shared assistant state

**Files:**
- Create: src/features/assistant/PipAssistantContext.ts
- Create: src/features/assistant/PipAssistantProvider.tsx
- Create: src/features/assistant/pip-sample-data.ts
- Modify: src/app/routes.tsx
- Modify: src/features/landing/AskFinPilotSection.tsx

**Interfaces:**
- One context owns messages, question, loading, current action, action key, model status/progress, suggestions, ask and startLocalModel.
- The context builds fictional records only for guests and private snapshots only after signed-in data is ready.

- [ ] Move the existing Money Guide state and sample-record helpers into the shared provider.
- [ ] Reset messages when the authenticated user identity changes; preserve the context across /app/* route changes.
- [ ] Keep the homepage hero connected to this provider.

### Task 3: Shared mascot and chat presentation

**Files:**
- Create: src/features/assistant/PipMascot.tsx
- Create: src/features/assistant/PipChatPanel.tsx
- Modify: src/features/landing/AskFinPilotSection.tsx
- Modify: src/styles/index.css

- [ ] Render one full mascot and one compact logo variant from the same character artwork.
- [ ] Add state-driven idle, thinking, counting-notes, coin-toss, ledger-review and celebration animations.
- [ ] Reuse the same chat panel on the homepage and in the floating drawer.
- [ ] Disable motion under prefers-reduced-motion: reduce.

### Task 4: Cross-page companion and setting

**Files:**
- Create: src/features/assistant/PipCompanion.tsx
- Modify: src/types/finance.ts
- Modify: src/app/providers/FinPilotProvider.tsx
- Modify: src/features/settings/SettingsPage.tsx
- Modify: src/app/routes.tsx

- [ ] Add showPipOnAppPages defaulting to true and persist it with browser preferences.
- [ ] Show Pip only on signed-in /app/* pages when enabled.
- [ ] Keep the floating panel and conversation state mounted across finance route transitions.
- [ ] Provide an accessible open/close control and avoid covering mobile navigation.

### Task 5: Documentation and verification

**Files:**
- Modify: docs/HANDOFF.md
- Modify: .github/workflows/quality.yml

- [ ] Document the shared assistant, action map, preference and limitations.
- [ ] Run all tests, TypeScript, lint and production build.
- [ ] Trigger quality checks on pushes to development.
- [ ] Inspect the final diff and ensure main and production deployments are untouched.
