export interface PlannedRouteMeta {
  path: string;
  title: string;
  milestone: string;
  summary: string;
}

/** Minimal route skeleton metadata aligned with FinPilot's planned feature modules. */
export const PLANNED_ROUTES: readonly PlannedRouteMeta[] = [
  {
    path: "/login",
    title: "Authentication",
    milestone: "Milestone 4",
    summary: "Email/password sign-in, verification, and session recovery.",
  },
  {
    path: "/dashboard",
    title: "Dashboard",
    milestone: "Milestone 9",
    summary: "Monthly totals, upcoming obligations, and explainable insights.",
  },
  {
    path: "/transactions",
    title: "Transactions",
    milestone: "Milestone 5",
    summary: "Manual quick-add, CSV import review, and duplicate warnings.",
  },
  {
    path: "/documents",
    title: "Financial Data Hub",
    milestone: "Milestone 6",
    summary: "Private statement/bill upload, extraction drafts, and review.",
  },
  {
    path: "/commitments",
    title: "Commitments",
    milestone: "Milestone 7",
    summary: "Recurring rent, utilities, subscriptions, EMIs, and due dates.",
  },
  {
    path: "/reconciliation",
    title: "Reconciliation",
    milestone: "Milestone 8",
    summary: "Expected -> Billed -> Paid -> Reconciled evidence matching.",
  },
  {
    path: "/smart-savings",
    title: "Smart Savings",
    milestone: "Milestone 11",
    summary: "Evidence-based savings opportunities and unusual spend alerts.",
  },
  {
    path: "/monthly-plan",
    title: "Monthly Plan",
    milestone: "Milestone 10",
    summary: "Category budgets, known commitments, and next-month estimates.",
  },
  {
    path: "/goals",
    title: "Savings Goals",
    milestone: "Milestone 10",
    summary: "Short-term targets and progress tracking.",
  },
  {
    path: "/assistant",
    title: "AI Assistant",
    milestone: "Milestone 11",
    summary: "Natural-language Q&A backed by deterministic financial data.",
  },
  {
    path: "/settings",
    title: "Settings",
    milestone: "Milestone 3–4",
    summary: "Account preferences, data export, and privacy controls.",
  },
];
