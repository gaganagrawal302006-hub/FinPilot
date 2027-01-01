import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Info,
  Plus,
  PiggyBank,
  ReceiptText,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { SpendingTrendChart } from "../../components/charts/SpendingTrendChart";
import { EmptyState } from "../../components/feedback/EmptyState";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Tooltip } from "../../components/ui/Tooltip";
import {
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  calculateSpendingTrend,
  generateDeterministicInsights,
} from "../../lib/calculations";
import {
  formatDisplayDate,
  formatMonthLabel,
  getGreeting,
} from "../../lib/dates";
import {
  formatMoney,
  PAYMENT_METHOD_LABELS,
  SOURCE_LABELS,
} from "../../lib/formatters";

export function DashboardPage() {
  const {
    transactions,
    goals,
    budgets,
    commitments,
    reconciliationItems,
    activeMonth,
    openQuickAdd,
    preferences,
    resetDemoDataset,
  } = useFinPilot();

  const summary = useMemo(
    () =>
      calculateMonthlySummary(
        transactions,
        budgets,
        commitments,
        activeMonth
      ),
    [transactions, budgets, commitments, activeMonth]
  );

  const categoryBreakdown = useMemo(
    () => calculateCategoryBreakdown(transactions, activeMonth),
    [transactions, activeMonth]
  );

  const trendPoints = useMemo(
    () => calculateSpendingTrend(transactions, activeMonth, 4),
    [transactions, activeMonth]
  );

  const insights = useMemo(
    () =>
      generateDeterministicInsights(
        transactions,
        commitments,
        budgets,
        reconciliationItems,
        activeMonth
      ).slice(0, 2),
    [transactions, commitments, budgets, reconciliationItems, activeMonth]
  );

  const recentActivity = useMemo(
    () =>
      [...transactions]
        .filter((tx) => tx.date.startsWith(activeMonth))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [transactions, activeMonth]
  );

  const upcomingCommitments = useMemo(
    () =>
      commitments
        .filter((c) => c.status === "active")
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
        .slice(0, 4),
    [commitments]
  );

  const hasAnyData = transactions.length > 0 || commitments.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-[28px]">
            {getGreeting()}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Here&apos;s a simple look at your money for{" "}
            <span className="font-medium text-[var(--text-primary)]">
              {formatMonthLabel(activeMonth)}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => openQuickAdd("income")}
          >
            Add money received
          </Button>
          <Button
            variant="primary"
            onClick={() => openQuickAdd("expense")}
          >
            <Plus className="h-4 w-4" />
            Add expense
          </Button>
        </div>
      </section>

      {!hasAnyData ? (
        <EmptyState
          icon={<ReceiptText className="h-5 w-5" />}
          title="Your money overview is ready"
          description="Add your first expense to see where your money is going. You can record cash, UPI or card payments—even without a receipt."
          action={
            <Button variant="primary" onClick={() => openQuickAdd("expense")}>
              <Plus className="h-4 w-4" />
              Add your first expense
            </Button>
          }
        />
      ) : (
        <>
          {/* 4 Main Summary Cards */}
          <section
            aria-label="Monthly summary"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {/* Money spent */}
            <Card>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Money spent
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--danger-soft)] text-[var(--danger)]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[30px]">
                {formatMoney(summary.spentMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
                Cash {formatMoney(summary.cashSpentMinor)} · Digital{" "}
                {formatMoney(summary.digitalSpentMinor)}
              </p>
            </Card>

            {/* Money received */}
            <Card>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Money received
                  <Tooltip text="Adding income is optional. Your expenses and budgets still work without it." />
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)]">
                  <ArrowDownRight className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[30px]">
                {formatMoney(summary.receivedMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {summary.incomeCount > 0
                  ? `${summary.incomeCount} ${
                      summary.incomeCount === 1 ? "entry" : "entries"
                    } recorded (optional)`
                  : "Optional — add income anytime"}
              </p>
            </Card>

            {/* Budget remaining */}
            <Card>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Budget remaining
                  <Tooltip text="Calculated as your set category budgets minus expenses this month. This is not your bank balance." />
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-[30px] ${
                  summary.budgetRemainingMinor < 0
                    ? "text-[var(--danger)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {summary.hasBudgets
                  ? formatMoney(summary.budgetRemainingMinor)
                  : "No limit set"}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {summary.hasBudgets
                  ? `Estimate from ${formatMoney(
                      summary.budgetTotalMinor
                    )} budget · Not bank balance`
                  : "Set category budgets to track room left"}
              </p>
            </Card>

            {/* Bills coming up */}
            <Card>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Bills coming up
                  <Tooltip text="Estimated total of your active recurring commitments, not yet marked paid." />
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--warning-soft)] text-[var(--warning)]">
                  <CalendarClock className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[30px]">
                {formatMoney(summary.upcomingBillsTotalMinor)}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {summary.upcomingBillsCount} active{" "}
                {summary.upcomingBillsCount === 1
                  ? "commitment"
                  : "commitments"}{" "}
                (estimate)
              </p>
            </Card>
          </section>

          {/* Helpful Observation(s) */}
          {insights.length > 0 && (
            <section aria-label="Helpful insights" className="grid gap-4 lg:grid-cols-2">
              {insights.map((insight) => (
                <Card
                  key={insight.id}
                  padding="md"
                  className="flex flex-col justify-between gap-3 border-[var(--border-strong)]"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        insight.tone === "warning"
                          ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                          : insight.tone === "success"
                          ? "bg-[var(--success-soft)] text-[var(--success)]"
                          : "bg-[var(--info-soft)] text-[var(--info)]"
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {insight.title}
                        </h3>
                        
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {insight.whatHappened} {insight.whatToDo}
                      </p>
                    </div>
                  </div>
                  {insight.actionRoute && insight.actionLabel && (
                    <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {insight.basis}
                      </span>
                      <Link
                        to={insight.actionRoute}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                      >
                        {insight.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </Card>
              ))}
            </section>
          )}

          {/* Chart + Category Breakdown */}
          <section className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Spending trend
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    A look at how your spending has changed
                  </p>
                </div>
                <Link
                  to="/app/reports"
                  className="text-xs font-medium text-[var(--primary)] hover:underline"
                >
                  View report
                </Link>
              </div>
              <SpendingTrendChart points={trendPoints} />
            </Card>

            <Card className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Where your money goes
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Where your money went in {formatMonthLabel(activeMonth)}
                  </p>
                </div>
                <Link
                  to="/app/budgets"
                  className="text-xs font-medium text-[var(--primary)] hover:underline"
                >
                  Budgets
                </Link>
              </div>

              {categoryBreakdown.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No expenses recorded for this month yet.
                </p>
              ) : (
                <ul className="space-y-3.5">
                  {categoryBreakdown.slice(0, 6).map((cat) => (
                    <li key={cat.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {cat.category}
                        </span>
                        <span className="shrink-0 text-[var(--text-secondary)] tabular-nums">
                          <strong className="text-[var(--text-primary)]">
                            {formatMoney(cat.amountMinor)}
                          </strong>{" "}
                          ({cat.sharePercent}%)
                        </span>
                      </div>
                      <ProgressBar
                        value={cat.sharePercent}
                        tone="primary"
                        label={`${cat.category} share`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          {/* Savings at a glance */}
          <section aria-label="Savings progress">
            <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <PiggyBank className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">Your savings</h3>
                  <p className="text-xs text-[var(--text-secondary)]">Small steps add up. Keep an eye on what you're putting aside.</p>
                </div>
              </div>
              {goals.filter((goal) => goal.status === "active").length > 0 ? (
                <div className="min-w-0 flex-1 sm:max-w-md">
                  {(() => {
                    const goal = goals.find((item) => item.status === "active");
                    if (!goal) return null;
                    const progress = goal.targetMinor > 0 ? Math.min(100, Math.round((goal.currentMinor * 100) / goal.targetMinor)) : 0;
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="truncate font-semibold text-[var(--text-primary)]">{goal.name}</span>
                          <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">{progress}%</span>
                        </div>
                        <ProgressBar value={goal.currentMinor} max={goal.targetMinor} tone="primary" label={goal.name + " savings progress"} />
                        <p className="text-xs text-[var(--text-muted)]">{formatMoney(Math.max(0, goal.targetMinor - goal.currentMinor))} left to reach {formatMoney(goal.targetMinor)}</p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">Create a savings goal to see your progress here.</p>
              )}
              <Link to="/app/goals" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--primary)] hover:underline">
                View savings <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </section>

          {/* Recent Activity + Upcoming Bills */}
          <section className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Recent activity
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Latest expenses and income in {formatMonthLabel(activeMonth)}
                  </p>
                </div>
                <Link
                  to="/app/transactions"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                >
                  See all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentActivity.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    No activity in {formatMonthLabel(activeMonth)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Add a quick cash or digital expense—no receipt required.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => openQuickAdd("expense")}
                  >
                    Add expense
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {recentActivity.map((tx) => (
                    <li key={tx.id}>
                      <Link
                        to={`/app/transactions/${tx.id}`}
                        className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[var(--surface-hover)]/50 -mx-2 px-2 rounded-xl"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {tx.description}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                            <span>{tx.category}</span>
                            <span>·</span>
                            <span>
                              {formatDisplayDate(tx.date, preferences.dateFormat)}
                            </span>
                            <span>·</span>
                            <span>{PAYMENT_METHOD_LABELS[tx.paymentMethod]}</span>
                            <span>·</span>
                            <span>{SOURCE_LABELS[tx.source]}</span>
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-semibold tabular-nums ${
                            tx.type === "income"
                              ? "text-[var(--success)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {tx.type === "income" ? "+" : ""}
                          {formatMoney(tx.amountMinor)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Upcoming bills
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Expected commitments (not yet marked paid)
                  </p>
                </div>
                <Link
                  to="/app/commitments"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                >
                  Manage
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {upcomingCommitments.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No active upcoming bills.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {upcomingCommitments.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/70 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {c.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          Due{" "}
                          {formatDisplayDate(
                            c.nextDueDate,
                            preferences.dateFormat
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatMoney(c.expectedAmountMinor)}
                        </p>
                        <StatusBadge
                          tone={c.amountMode === "variable" ? "amber" : "neutral"}
                          className="mt-1"
                        >
                          {c.amountMode === "variable" ? "Estimated" : "Expected"}
                        </StatusBadge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5 text-[11px] text-[var(--text-secondary)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--info)]" />
                <span>
                  Want to compare expected bills against invoices?{" "}
                  <Link
                    to="/app/reconciliation"
                    className="font-semibold text-[var(--primary)] hover:underline"
                  >
                    Open Reconciliation
                  </Link>
                </span>
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
