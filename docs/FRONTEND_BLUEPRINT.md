# FinPilot Frontend Blueprint

## 1. Product & UX Philosophy

FinPilot (**Understand your money. Plan it better. Save smarter.**) is an everyday personal finance decision-support application designed so anyone—students, employees, homemakers, freelancers, or cash-first spenders—can use it without financial or technical jargon.

- **Core workflow:** `Expected → Billed → Paid → Reconciled → Action`.
- **Plain language:** Primary UI uses everyday phrases (`Money spent`, `Money received`, `Budget remaining`, `Bills coming up`, `Needs review`, `Payment not matched yet`) instead of accounting terminology.
- **No-receipt manual entry:** Cash and everyday purchases (e.g., ₹20 tea, ₹35 street snacks, ₹80 auto ride) can be recorded in seconds with only an amount, category, and date. Receipts, merchant names, notes, and reference IDs are never required.
- **Progressive disclosure:** Lists and cards surface essential numbers first; full details, notes, and optional fields open in drawers, bottom sheets, or collapsible panels.

---

## 2. Design System, Typography & Colors

Theme tokens live in `src/styles/tokens.css` and are toggled via `data-theme="dark"` and `data-theme="light"` on `<html>`.

- **Dark theme:** `#0B1220` background, `#111B2E` surface, `#162338` raised surface, `#20C997` emerald primary, `#F4F7FB` primary text, `#A8B5C7` secondary text, `#35C58B` success, `#F0B44D` warning, `#EF7078` danger, `#76A9FA` info.
- **Light theme:** `#F4F7FA` background, `#FFFFFF` surface, `#119B72` emerald primary, `#152033` primary text, `#536174` secondary text.
- **Typography:** Clean sans-serif stack (`Inter, ui-sans-serif, system-ui, ...`), tabular numerals (`.tabular-nums`) on every financial amount and date/KPI counter.
- **Spacing & Radii:** 8px spacing scale, `16px` cards, `18–22px` dialogs/sheets, `10–12px` inputs/buttons, maximum content width `1440px`.
- **Icons:** `lucide-react` consistently across navigation, cards, and actions (no emoji used as primary UI icons).

---

## 3. Application Routes

Defined in `src/app/routes.tsx`:

- `/` — Public landing page (`LandingPage`)
- `/login`, `/signup`, `/forgot-password` — Authentication preview screens (`AuthScreens`)
- `/app` — Redirects to `/app/overview`
- `/app/overview` — Main dashboard (`DashboardPage`)
- `/app/transactions` & `/app/transactions/:id` — Transactions list, filters, fast entry, and detail drawer (`TransactionsPage`)
- `/app/commitments` — Recurring bills, subscriptions, and payment schedules (`CommitmentsPage`)
- `/app/reconciliation` — `Expected → Billed → Paid → Reconciled → Action` checks (`ReconciliationPage`)
- `/app/budgets` — Category monthly budgets and live progress (`BudgetsPage`)
- `/app/goals` — Savings goals tracker (`GoalsPage`)
- `/app/documents` — 3-step CSV statement import wizard & local bill/receipt preview (`DocumentsPage`)
- `/app/insights` — Deterministic spending observations & Assistant preview (`InsightsPage`)
- `/app/reports` — Monthly report with browser print-friendly layout (`ReportsPage`)
- `/app/settings` — Appearance, INR/date formatting, notifications, privacy & demo resets (`SettingsPage`)
- `/app/help` — Plain-English knowledge centre (`HelpPage`)
- `*` — Polished 404 screen (`NotFoundScreen`)

---

## 4. Shared Components & Feature Architecture

```text
src/
  app/
    App.tsx
    routes.tsx
    providers/
      FinPilotContext.ts
      FinPilotProvider.tsx
  components/
    charts/
      SpendingTrendChart.tsx
    feedback/
      EmptyState.tsx
      ToastContext.ts
      ToastProvider.tsx
    layout/
      AppShell.tsx
      OnboardingModal.tsx
      nav-config.ts
    transactions/
      QuickEntryModal.tsx
    ui/
      BrandMark.tsx
      Button.tsx
      Card.tsx
      Drawer.tsx
      Field.tsx
      Modal.tsx
      ProgressBar.tsx
      StatusBadge.tsx
      Tooltip.tsx
  data/demo/
    demoData.ts
  features/
    auth/ AuthScreens.tsx
    bootstrap/ NotFoundScreen.tsx
    budgets/ BudgetsPage.tsx
    commitments/ CommitmentsPage.tsx
    dashboard/ DashboardPage.tsx
    documents/ DocumentsPage.tsx
    goals/ GoalsPage.tsx
    help/ HelpPage.tsx
    insights/ InsightsPage.tsx
    landing/ LandingPage.tsx
    reconciliation/ ReconciliationPage.tsx
    reports/ ReportsPage.tsx
    settings/ SettingsPage.tsx
    transactions/ TransactionsPage.tsx
  lib/
    calculations.ts
    csvParser.ts
    dates.ts
    formatters.ts
    validation.ts
  shared/contracts/
    index.ts
  styles/
    tokens.css
    index.css
  types/
    finance.ts
```

---

## 5. Manual Expense Flow & Financial Correctness

- **Integer minor units:** Every monetary value (`amountMinor`, `limitMinor`, `expectedAmountMinor`, `targetMinor`, `currentMinor`) is stored and calculated in integer paise (`₹35` = `3500`). Input strings are parsed into paise without floating-point arithmetic (`parseRupeesToPaise`).
- **Indian formatting:** Displayed via `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })`.
- **Fast manual expense entry (`QuickEntryModal`):** Reachable from the desktop topbar, mobile bottom center `+` button, dashboard, and transactions page. Defaults to `Expense`, `Cash`, and `Today`, with one-tap shortcuts (`Food`, `Transport`, `Groceries`, `Other`) and prominent helper text: *"No receipt? No problem. You can save this expense without one."*
- **Income separation:** `Add money received` is a dedicated tab/flow so income never mixes into expense totals.
- **Validation:** All untrusted inputs (expenses, income, commitments, budgets, goals) are validated with Zod schemas in `src/lib/validation.ts`.

---

## 6. Animation & Responsive Behavior

- **Motion rules (`src/styles/index.css`):** Subtle page enter (`190ms`), modal scale/fade (`200ms`), drawer/bottom-sheet slide (`230ms`), chart bar reveal (`420ms`), and `150ms` button/card micro-interactions. `@media (prefers-reduced-motion: reduce)` disables animations and transitions.
- **Responsive layout:**
  - Desktop (`>= 1024px`): Collapsible sidebar (`248px` / `76px` with hover tooltips), topbar with search/month selector/notifications/theme toggle/profile/Add expense, right-side detail drawer, and tabular lists.
  - Mobile (`< 1024px`): Compact header, 5-item sticky bottom navigation (`Home`, `Transactions`, `Add`, `Bills`, `More`), card-based transaction rows, and bottom-sheet drawers respecting safe areas (`360px`–`414px` overflow-free).

---

## 7. Mock Data, Limitations & Future Backend Integration

- **In-memory demo state:** All transactions, commitments, budgets, goals, reconciliation records, and selected document previews live strictly in React memory (`FinPilotProvider`). Non-sensitive UI preferences (`theme`, `sidebarCollapsed`, `dateFormat`, `onboardingCompleted`) use `localStorage`.
- **CSV & document preview limitations:**
  - `.csv` files are parsed locally in browser memory (`src/lib/csvParser.ts`) with automatic column detection, manual fallback mapping, duplicate flagging, and friendly malformed-file errors. Uploaded files are never written to `localStorage` or sent to a server.
  - `.pdf` and receipt files support local selection and metadata preview only; server storage, PDF extraction, and OCR are not connected yet.
- **Features awaiting backend integration:**
  - Supabase Auth (`/login`, `/signup`, `/forgot-password`) and persistent user-scoped Postgres tables with RLS.
  - Private Supabase Storage uploads and Edge Functions for PDF/OCR extraction.
  - Server-side AI assistant (`InsightsPage` currently displays deterministic demo replies and an explicit preview notice).
