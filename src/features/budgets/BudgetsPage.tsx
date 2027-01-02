import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field, SelectField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import {
  calculateBudgetUsage,
  calculateMonthlySummary,
} from "../../lib/calculations";
import { formatMonthLabel } from "../../lib/dates";
import { buildMoneyAgentSnapshot } from "../../lib/money-agent";
import {
  formatMoney,
  formatPaiseForInput,
  parseRupeesToPaise,
} from "../../lib/formatters";
import { budgetSchema, EXPENSE_CATEGORIES } from "../../lib/validation";
import type { Budget } from "../../types/finance";

export function BudgetsPage() {
  const {
    budgets,
    transactions,
    commitments,
    goals,
    activeMonth,
    upsertBudget,
    removeBudget,
  } = useFinPilot();
  const { pushToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [category, setCategory] = useState<string>("Food and drinks");
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [removingBudgetId, setRemovingBudgetId] = useState<string | null>(null);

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

  const usages = useMemo(
    () => calculateBudgetUsage(budgets, transactions, activeMonth),
    [budgets, transactions, activeMonth]
  );

  const approachingCount = usages.filter(
    (u) => u.status === "approaching" || u.status === "over"
  ).length;

  const moneySnapshot = useMemo(
    () => buildMoneyAgentSnapshot(transactions, commitments, budgets, goals, activeMonth),
    [transactions, commitments, budgets, goals, activeMonth],
  );
  const committedBudgetTotalMinor = moneySnapshot.budgets.reduce(
    (sum, item) => sum + item.committedMinor,
    0,
  );
  const committedBudgetRemainingMinor = moneySnapshot.budgets.reduce(
    (sum, item) => sum + item.remainingAfterCommitmentsMinor,
    0,
  );

  const openAdd = () => {
    setEditingBudget(null);
    const usedCats = new Set(usages.map((u) => u.budget.category));
    const firstUnused =
      EXPENSE_CATEGORIES.find((c) => !usedCats.has(c)) ?? "Other";
    setCategory(firstUnused);
    setAmountText("");
    setError("");
    setModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditingBudget(b);
    setCategory(b.category);
    setAmountText(formatPaiseForInput(b.limitMinor));
    setError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setError("");
    const parsed = budgetSchema.safeParse({ category, amountText });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your budget limit."); return; }
    const minor = parseRupeesToPaise(parsed.data.amountText);
    if (minor === null) { setError("Enter a valid positive amount."); return; }

    setIsSaving(true);
    try {
      await upsertBudget(parsed.data.category, minor, activeMonth);
      setModalOpen(false);
      pushToast({
        tone: "success",
        title: editingBudget ? "Budget updated" : "Budget added",
        description: `${parsed.data.category} limit set to ${formatMoney(minor)} for ${formatMonthLabel(activeMonth)}.`,
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "FinPilot could not save this budget.";
      setError(message);
      pushToast({ tone: "error", title: "Budget not saved", description: message });
    } finally {
      setIsSaving(false);
    }
  };

  const applyBudgetSuggestion = (suggestion: typeof moneySnapshot.budgetSuggestions[number]) => {
    setEditingBudget(null);
    setCategory(suggestion.category);
    setAmountText(formatPaiseForInput(suggestion.suggestedLimitMinor));
    setError("");
    setModalOpen(true);
  };

  const handleRemove = async (budget: Budget) => {
    if (removingBudgetId) return;
    setRemovingBudgetId(budget.id);
    try {
      await removeBudget(budget.id);
      pushToast({ tone: "success", title: `${budget.category} budget removed` });
    } catch (cause) {
      pushToast({ tone: "error", title: "Budget not removed", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setRemovingBudgetId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Simple monthly budgets
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Set limits for categories you care about in{" "}
            <strong className="text-[var(--text-primary)]">
              {formatMonthLabel(activeMonth)}
            </strong>
            . Adding an expense updates these bars right away.
          </p>
        </div>

        <Button variant="primary" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add budget
        </Button>
      </section>

      {/* Top Monthly Budget Summary */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Total monthly budget
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(summary.budgetTotalMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Amount spent
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(summary.spentMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Remaining budget
          </span>
          <p
            className={`mt-1 text-xl font-semibold tabular-nums ${
              summary.budgetRemainingMinor < 0
                ? "text-[var(--danger)]"
                : "text-[var(--success)]"
            }`}
          >
            {summary.hasBudgets
              ? formatMoney(summary.budgetRemainingMinor)
              : "No budgets set"}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Spent + upcoming commitments
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(committedBudgetTotalMinor)}
          </p>
          <p className={`mt-1 text-[10px] ${committedBudgetRemainingMinor < 0 ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}`}>
            {formatMoney(Math.abs(committedBudgetRemainingMinor))} {committedBudgetRemainingMinor < 0 ? "over" : "remaining"} across set budgets
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Categories to watch
          </span>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {approachingCount}
          </p>
        </Card>
      </section>

      {moneySnapshot.budgetSuggestions.length > 0 && (
        <Card className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Suggested starting limits</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              Pip uses three complete months when available. With only 7–28 days of records, it can show an early 30-day estimate instead. Short histories may include one-off purchases, so review limits against income, bills and savings before saving.
            </p>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {moneySnapshot.budgetSuggestions.map((suggestion) => (
              <div key={suggestion.category} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{suggestion.category}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Estimated monthly spend: {formatMoney(suggestion.averageMonthlySpendMinor)} · {suggestion.basis === "three_month_history" ? "3 complete months" : suggestion.observedDays + " recorded days · early estimate"}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    Suggested starting limit: {formatMoney(suggestion.suggestedLimitMinor)}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => applyBudgetSuggestion(suggestion)}>
                  Use suggestion
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {usages.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title={`No budgets set for ${formatMonthLabel(activeMonth)}`}
          description="You can add a limit now. Pip can suggest an early starting estimate after 7 days of recorded expenses, or a steadier estimate with three complete months."
          action={
            <Button variant="primary" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add your first budget
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {usages.map(({ budget, spentMinor }) => {
            const committed = moneySnapshot.budgets.find((item) => item.category === budget.category);
            const upcomingCommitmentsMinor = committed?.upcomingCommitmentsMinor ?? 0;
            const committedMinor = committed?.committedMinor ?? spentMinor;
            const remainingAfterCommitmentsMinor = committed?.remainingAfterCommitmentsMinor ?? budget.limitMinor - spentMinor;
            const committedPercent = budget.limitMinor > 0
              ? Math.round((committedMinor * 100) / budget.limitMinor)
              : 0;
            const status = remainingAfterCommitmentsMinor < 0
              ? "over"
              : committedPercent >= 80
                ? "approaching"
                : "on_track";
            const barTone =
              status === "over"
                ? "danger"
                : status === "approaching"
                ? "warning"
                : "primary";

            return (
              <Card key={budget.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {budget.category}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {status === "over"
                        ? `Over by ${formatMoney(Math.abs(remainingAfterCommitmentsMinor))} after commitments`
                        : status === "approaching"
                        ? `You're close to your ${budget.category.toLowerCase()} budget after commitments.`
                        : `${formatMoney(remainingAfterCommitmentsMinor)} left after commitments`}
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      status === "over"
                        ? "red"
                        : status === "approaching"
                        ? "amber"
                        : "emerald"
                    }
                  >
                    {status === "over"
                      ? "Over limit"
                      : status === "approaching"
                      ? "Close to limit"
                      : "On track"}
                  </StatusBadge>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      Spent:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {formatMoney(spentMinor)}
                      </strong>
                    </span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      Limit:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {formatMoney(budget.limitMinor)}
                      </strong>{" "}
                      ({committedPercent}% committed)
                    </span>
                  </div>
                  <ProgressBar
                    value={committedMinor}
                    max={budget.limitMinor}
                    tone={barTone}
                    label={`${budget.category} committed budget progress`}
                  />
                  {upcomingCommitmentsMinor > 0 && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Includes {formatMoney(upcomingCommitmentsMinor)} in unpaid upcoming commitments.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(budget)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={removingBudgetId === budget.id}
                    loadingLabel="Removing…"
                    disabled={Boolean(removingBudgetId)}
                    onClick={() => void handleRemove(budget)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBudget ? "Edit category budget" : "Add category budget"}
        subtitle={`Applies to ${formatMonthLabel(activeMonth)} in your FinPilot account.`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <SelectField
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={Boolean(editingBudget)}
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </SelectField>

          <Field
            label="Monthly limit (₹)"
            inputMode="decimal"
            placeholder="2000"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            error={error}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" disabled={isSaving} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving} loadingLabel="Saving limit…">
              {editingBudget ? "Save limit" : "Add budget"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
