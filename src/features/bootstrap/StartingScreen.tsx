import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { PLANNED_ROUTES } from "../../app/route-manifest";

interface WorkflowStep {
  stage: string;
  label: string;
  amount: string;
  detail: string;
  tone: "neutral" | "amber" | "emerald";
}

const SYNTHETIC_WORKFLOW_EXAMPLE: readonly WorkflowStep[] = [
  {
    stage: "01",
    label: "Expected",
    amount: "₹999",
    detail: "Recurring internet commitment due on the 5th",
    tone: "neutral",
  },
  {
    stage: "02",
    label: "Billed",
    amount: "₹1,099",
    detail: "Monthly invoice extracted (+₹100 above expected)",
    tone: "amber",
  },
  {
    stage: "03",
    label: "Paid",
    amount: "₹1,099",
    detail: "Payment receipt recorded by user",
    tone: "neutral",
  },
  {
    stage: "04",
    label: "Reconciled",
    amount: "₹1,099",
    detail: "Matched with statement debit entry",
    tone: "emerald",
  },
  {
    stage: "05",
    label: "Action",
    amount: "+₹100/mo",
    detail: "Flag bill increase & update next-month plan",
    tone: "emerald",
  },
];

/** Branded Milestone 0 starting screen confirming styling, layout and routing. */
export function StartingScreen() {
  return (
    <div className="animate-fade-in space-y-10">
      <section aria-labelledby="hero-heading" className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="emerald">Foundation Ready</StatusBadge>
          <StatusBadge tone="amber">Synthetic Demo Preview</StatusBadge>
        </div>

        <div className="space-y-3">
          <h1
            id="hero-heading"
            className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl"
          >
            Understand your money.{" "}
            <span className="text-emerald-400">Plan it better.</span> Save smarter.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-300">
            FinPilot connects recurring commitments, bills, receipts, and statement
            evidence so you can spot changes early and plan next month with clarity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Inspect Route Skeleton
          </Link>
          <Link
            to="/reconciliation"
            className="inline-flex items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/80"
          >
            View Reconciliation Route
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="workflow-heading"
        className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6"
      >
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="workflow-heading"
              className="text-base font-semibold text-slate-100"
            >
              Core Workflow: Expected → Billed → Paid → Reconciled → Action
            </h2>
            <p className="text-sm text-slate-400">
              Synthetic placeholder example illustrating commitment-aware planning
            </p>
          </div>
          <span className="text-xs font-medium text-slate-400">
            Placeholder values only
          </span>
        </div>

        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SYNTHETIC_WORKFLOW_EXAMPLE.map((item) => (
            <li
              key={item.label}
              className="flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-elevated/80 p-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {item.stage}
                  </span>
                  <StatusBadge tone={item.tone}>{item.label}</StatusBadge>
                </div>
                <p className="text-xl font-semibold tracking-tight text-slate-50 tabular-nums">
                  {item.amount}
                </p>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                {item.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="routes-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="routes-heading"
              className="text-base font-semibold text-slate-100"
            >
              Application Route Skeleton
            </h2>
            <p className="text-sm text-slate-400">
              Minimal placeholder routes prepared for upcoming milestones after schema
              and contract sign-off.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PLANNED_ROUTES.map((route) => (
            <Link
              key={route.path}
              to={route.path}
              className="group rounded-xl border border-border-subtle bg-surface p-4 transition-colors hover:border-emerald-500/40 hover:bg-surface-elevated"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-100 group-hover:text-emerald-300">
                  {route.title}
                </span>
                <span className="rounded bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                  {route.milestone}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {route.summary}
              </p>
              <p className="mt-2 font-mono text-[11px] text-slate-500">
                {route.path}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
