# FinPilot UI Style and Motion

## Visual direction
Premium, calm fintech. Use deep navy/charcoal, blue-charcoal surfaces, emerald primary accent, amber attention states, muted red errors and readable Geist/Inter typography.

Prioritize hierarchy, whitespace, clear financial numbers, consistent borders and responsive composition. Avoid generic templates, excessive blur, gradients and decorative clutter.

## Timing guidance
- Micro-interactions: 120–180 ms.
- Page transitions: 180–240 ms.
- Charts and number reveals: 450–700 ms.

## Required motion moments
- Landing page: subtle ambient glow, headline reveal and a records-to-insights transformation.
- Navigation: short fade/slide transition.
- Dashboard: subtle staggered card entrance and one-time number count-up.
- Charts: reveal on first appearance, not every render.
- Upload: progress from uploading to reading, understanding and review.
- Reconciliation: animate Expected -> Billed -> Paid -> Matched only when supported by real status.
- Goals: smooth progress fill and restrained milestone feedback.
- Modals, toasts, tabs and buttons: consistent micro-interactions.

Respect prefers-reduced-motion, preserve keyboard focus, avoid layout shifts and expensive continuous animations. Never animate uncertain financial evidence as confirmed.
