import { useMemo, useState } from "react";
import { Archive, Info, Pencil, PiggyBank, Plus, RotateCcw } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field, TextareaField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatDisplayDate, getTodayIsoDate } from "../../lib/dates";
import {
  formatMoney,
  formatPaiseForInput,
  parseRupeesToPaise,
} from "../../lib/formatters";
import { goalSchema } from "../../lib/validation";
import type { SavingsGoal } from "../../types/finance";

export function GoalsPage() {
  const { goals, addGoal, updateGoal, preferences } = useFinPilot();
  const { pushToast } = useToast();

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);

  const [name, setName] = useState("");
  const [targetText, setTargetText] = useState("");
  const [currentText, setCurrentText] = useState("0");
  const [targetDate, setTargetDate] = useState(getTodayIsoDate());
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [pendingGoalActionId, setPendingGoalActionId] = useState<string | null>(null);

  const visibleGoals = useMemo(
    () =>
      goals.filter((g) =>
        showArchived ? g.status === "archived" : g.status === "active"
      ),
    [goals, showArchived]
  );

  const openCreate = () => {
    setEditingGoal(null);
    setName("");
    setTargetText("");
    setCurrentText("0");
    setTargetDate(getTodayIsoDate());
    setNote("");
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (g: SavingsGoal) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetText(formatPaiseForInput(g.targetMinor));
    setCurrentText(
      g.currentMinor === 0 ? "0" : formatPaiseForInput(g.currentMinor)
    );
    setTargetDate(g.targetDate);
    setNote(g.note ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrors({});
    const parsed = goalSchema.safeParse({
      name, targetText, currentText, targetDate, note: note || undefined,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    const targetMinor = parseRupeesToPaise(parsed.data.targetText);
    const currentMinor = parsed.data.currentText === "0" || parsed.data.currentText === "0.00"
      ? 0
      : parseRupeesToPaise(parsed.data.currentText);
    if (targetMinor === null || currentMinor === null) {
      setErrors({ targetText: "Check the amounts you entered." });
      return;
    }

    setIsSaving(true);
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          name: parsed.data.name, targetMinor, currentMinor,
          targetDate: parsed.data.targetDate, note: parsed.data.note,
        });
        pushToast({ tone: "success", title: "Savings goal updated", description: `${parsed.data.name} updated in your savings tracker.` });
      } else {
        await addGoal({
          name: parsed.data.name, targetMinor, currentMinor,
          targetDate: parsed.data.targetDate, status: "active", note: parsed.data.note,
        });
        pushToast({ tone: "success", title: "Savings goal created", description: `${parsed.data.name} (${formatMoney(targetMinor)}) added.` });
      }
      setModalOpen(false);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "FinPilot could not save this savings goal.";
      setErrors((current) => ({ ...current, form: message }));
      pushToast({ tone: "error", title: "Savings goal not saved", description: message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickProgress = async (goal: SavingsGoal, addMinor: number) => {
    if (pendingGoalActionId) return;
    setPendingGoalActionId(goal.id);
    try {
      await updateGoal(goal.id, { currentMinor: goal.currentMinor + addMinor });
      pushToast({
        tone: "success",
        title: `Goal progress updated (+${formatMoney(addMinor)})`,
        description: "Savings progress updated. No money was moved in any bank account.",
      });
    } catch (cause) {
      pushToast({ tone: "error", title: "Goal progress not updated", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setPendingGoalActionId(null);
    }
  };

  const handleGoalStatus = async (goal: SavingsGoal, nextStatus: SavingsGoal["status"]) => {
    if (pendingGoalActionId) return;
    setPendingGoalActionId(goal.id);
    try {
      await updateGoal(goal.id, { status: nextStatus });
      pushToast({ tone: "success", title: nextStatus === "archived" ? `${goal.name} archived` : `${goal.name} restored` });
    } catch (cause) {
      pushToast({ tone: "error", title: "Goal not updated", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setPendingGoalActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Savings goals
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track targets like a laptop, emergency buffer, course fee, or travel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived ? "View active goals" : "View archived"}
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New goal
          </Button>
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--info)]/30 bg-[var(--info-soft)] px-4 py-3 text-xs text-[var(--text-primary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info)]" />
        <span>
          <strong>Tracker only, not a wallet:</strong> FinPilot helps you track
          what you have set aside. Updating progress here never transfers real
          money from a bank account.
        </span>
      </div>

      {visibleGoals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-5 w-5" />}
          title={showArchived ? "No archived goals" : "No active savings goals"}
          description={
            showArchived
              ? "Goals you archive later will appear here."
              : "Create a goal for a laptop, emergency savings, trip, or course fee."
          }
          action={
            !showArchived ? (
              <Button variant="primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Create your first goal
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleGoals.map((g) => {
            const remaining = Math.max(0, g.targetMinor - g.currentMinor);
            const pct =
              g.targetMinor > 0
                ? Math.min(100, Math.round((g.currentMinor * 100) / g.targetMinor))
                : 0;
            const reached = g.currentMinor >= g.targetMinor;

            return (
              <Card key={g.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {g.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Target date:{" "}
                        {formatDisplayDate(g.targetDate, preferences.dateFormat)}
                      </p>
                    </div>
                    <StatusBadge tone={reached ? "emerald" : "info"}>
                      {reached ? "Target reached" : `${pct}%`}
                    </StatusBadge>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)] tabular-nums">
                        Recorded:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {formatMoney(g.currentMinor)}
                        </strong>
                      </span>
                      <span className="text-[var(--text-secondary)] tabular-nums">
                        Goal:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {formatMoney(g.targetMinor)}
                        </strong>
                      </span>
                    </div>
                    <ProgressBar
                      value={g.currentMinor}
                      max={g.targetMinor}
                      tone={reached ? "success" : "primary"}
                      label={`${g.name} savings progress`}
                    />
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {reached
                        ? "Goal reached"
                        : `${formatMoney(remaining)} remaining`}
                    </p>
                  </div>

                  {g.note && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {g.note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
                  {g.status === "active" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={pendingGoalActionId === g.id}
                      loadingLabel="Updating…"
                      disabled={Boolean(pendingGoalActionId)}
                      onClick={() => void handleQuickProgress(g, 50000)}
                    >
                      + ₹500
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => openEdit(g)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                    loading={pendingGoalActionId === g.id}
                    loadingLabel="Updating…"
                    disabled={Boolean(pendingGoalActionId)}
                    onClick={() => void handleGoalStatus(g, g.status === "active" ? "archived" : "active")}
                  >
                    {g.status === "active" ? (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </>
                    )}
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
        title={editingGoal ? "Edit savings goal" : "Create savings goal"}
        subtitle="Keep track of what you're putting aside. FinPilot does not move or hold your money."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errors.form && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{errors.form}</p>}
          <Field
            label="Goal name"
            placeholder="e.g., Laptop, Emergency savings, Travel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Target amount (₹)"
              inputMode="decimal"
              placeholder="25000"
              value={targetText}
              onChange={(e) => setTargetText(e.target.value)}
              error={errors.targetText}
            />
            <Field
              label="Saved so far (₹)"
              inputMode="decimal"
              placeholder="0"
              value={currentText}
              onChange={(e) => setCurrentText(e.target.value)}
              error={errors.currentText}
            />
          </div>
          <Field
            label="Target date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            error={errors.targetDate}
          />
          <TextareaField
            label="Note"
            optional
            placeholder="Why this goal matters to you"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" disabled={isSaving} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving} loadingLabel="Saving goal…">
              {editingGoal ? "Save goal" : "Create goal"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
