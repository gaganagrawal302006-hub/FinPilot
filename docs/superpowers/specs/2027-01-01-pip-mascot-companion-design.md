# Pip Mascot and Cross-Page Companion — Design

## Intent
Make Pip a recognizable, expressive FinPilot assistant. On the public homepage the large mascot reacts to the same financial question the Money Guide is answering. Signed-in users can open that same assistant from finance pages without losing the conversation.

## Goals
- Use one consistent pig mascot mark for the homepage and the compact companion.
- Animate idle breathing, blinking and floating; react to questions with counting notes, a gold-coin toss, ledger-review motion and a brief answer celebration.
- Drive actions from the existing Money Agent tool selection and its loading/answer lifecycle, not random animation.
- Keep one assistant conversation and one optional local-model worker across app-page navigation.
- Add a default-on setting to hide the floating companion on app pages while keeping the homepage mascot visible.
- Respect reduced-motion preferences and keyboard/touch access.

## Non-goals
- No new hosted AI provider, paid API or finance-data transmission.
- No database schema changes or storing finance conversation text.
- No voice input/output in this milestone.
- Animations must not imply that forecasts or financial calculations are random; the coin is a decorative reaction for savings questions only.

## Approaches
1. **CSS/SVG state-driven animation (chosen):** animate the existing vector mascot and overlays using explicit states from the Money Agent. It works with the app's current React/CSS stack, is small, and can react immediately to questions.
2. Lottie/Rive character animation: richer motion but adds authoring/runtime complexity and a new dependency for a small number of states.
3. GIF/video loops: easy to preview but cannot change individual actions responsively or support an interactive compact mascot without multiple large assets.

## Architecture
A shared PipAssistantProvider owns the user's/sandbox snapshot, conversation, suggestions and optional local-model worker. The homepage hero and the cross-page companion consume the same context. A reusable PipMascot presents the full character or compact logo, while PipChatPanel is shared between the hero and the floating drawer.

## Interaction rules
- Idle: gentle body float, breathing and occasional blink.
- Spending, bills, budgets, monthly overview and forecasts: Pip counts notes while the deterministic tool/local explanation runs.
- Savings goals: Pip flips/tosses a gold coin as a decorative progress reaction.
- Recurring payments and unusual spending: Pip inspects a ledger.
- Answer received: a short celebratory nod, then return to idle.
- The floating companion appears only for authenticated /app/* pages when the setting is enabled. The homepage mascot is unaffected by that setting.

## Persistence and privacy
showPipOnAppPages is stored with existing browser UI preferences. Chat text remains in memory for the current app session. Only the existing recent-topic labels may be stored to personalise suggestions. Signed-in data continues to come from the existing RLS-protected FinPilot provider.

## Accessibility
Honor prefers-reduced-motion; use semantic buttons, a labelled dialog/drawer, visible close action and descriptive mascot alternative text. Keep the companion out of the way of the mobile bottom navigation.
