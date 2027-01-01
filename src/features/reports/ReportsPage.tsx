import { useMemo } from "react";
import { Printer } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { SpendingTrendChart } from "../../components/charts/SpendingTrendChart";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import {
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  calculateSpendingTrend,
  generateDeterministicInsights,
} from "../../lib/calculations";
import { formatDisplayDate, formatMonthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";

export function ReportsPage() {
  const {
    transactions,
    budgets,
    commitments,
    reconciliationItems,
    activeMonth,
    preferences,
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

  const breakdown = useMemo(
    () => calculateCategoryBreakdown(transactions, activeMonth),
    [transactions, activeMonth]
  );

  const trend = useMemo(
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
      ),
    [transactions, commitments, budgets, reconciliationItems, activeMonth]
  );

  const activeCommitments = useMemo(
    () => commitments.filter((c) => c.status === "active"),
    [commitments]
  );

  const attentionItems = useMemo(
    () => reconciliationItems.filter((r) => r.status !== "matched"),
    [reconciliationItems]
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Monthly report — {formatMonthLabel(activeMonth)}
            </h2>
            <StatusBadge tone="amber">Demo data</StatusBadge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            A calm summary of money received, money spent, cash vs digital
            habits, and upcoming bills.
          </p>
        </div>

        <Button
          variant="secondary"
          className="no-print"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" />
          Print report
        </Button>
      </section>

      {/* Top Totals */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print-break-inside-avoid">
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Money received
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--success)] tabular-nums">
            {formatMoney(summary.receivedMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Money spent
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(summary.spentMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Cash spending
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(summary.cashSpentMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Digital spending
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(summary.digitalSpentMinor)}
          </p>
        </Card>
      </section>

      {/* Breakdown + Trend */}
      <div className="grid gap-5 lg:grid-cols-12 print-break-inside-avoid">
        <Card className="lg:col-span-6">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Category breakdown
          </h3>
          {breakdown.length === 0 ? (
            <p className="py-6 text-xs text-[var(--text-muted)]">
              No expenses recorded for {formatMonthLabel(activeMonth)}.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {breakdown.map((item) => (
                <li key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      {item.category}
                    </span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {formatMoney(item.amountMinor)} ({item.sharePercent}%)
                    </span>
                  </div>
                  <ProgressBar value={item.sharePercent} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">
            Monthly spending trend
          </h3>
          <SpendingTrendChart points={trend} />
        </Card>
      </div>

      {/* Upcoming Commitments & Notable Changes */}
      <div className="grid gap-5 lg:grid-cols-2 print-break-inside-avoid">
        <Card>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Upcoming commitments
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Expected recurring obligations ({formatMoney(summary.upcomingBillsTotalMinor)})
          </p>
          {activeCommitments.length === 0 ? (
            <p className="py-6 text-xs text-[var(--text-muted)]">
              No active commitments.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {activeCommitments.map((c) => (
                <li key={c.id} className="flex justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      {c.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Due {formatDisplayDate(c.nextDueDate, preferences.dateFormat)}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(c.expectedAmountMinor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Notable changes & action items
          </h3>
          <div className="mt-3 space-y-3">
            {attentionItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-xs"
              >
                <p className="font-semibold text-[var(--text-primary)]">
                  {item.title}
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {item.whatChanged}
                </p>
                <p className="mt-1 font-medium text-[var(--primary)]">
                  Next step: {item.whatYouCanDo}
                </p>
              </div>
            ))}
            {insights.slice(0, 2).map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-xs"
              >
                <p className="font-semibold text-[var(--text-primary)]">
                  {ins.title}
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {ins.whatToDo}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
