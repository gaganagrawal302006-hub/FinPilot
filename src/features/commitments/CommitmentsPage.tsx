import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  History,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  XCircle,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Drawer } from "../../components/ui/Drawer";
import { Field, SelectField, TextareaField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatDisplayDate, getTodayIsoDate } from "../../lib/dates";
import {
  COMMITMENT_FREQUENCY_LABELS,
  COMMITMENT_STATUS_LABELS,
  formatMoney,
  formatPaiseForInput,
  parseRupeesToPaise,
} from "../../lib/formatters";
import { commitmentSchema, EXPENSE_CATEGORIES } from "../../lib/validation";
import { detectRecurringPayments } from "../../lib/financial-intelligence";
import { buildCommitmentPaymentEntry, getCommitmentPaymentCandidates } from "./payment-reconciliation";
import type {
  AmountMode,
  Commitment,
  CommitmentFrequency,
  CommitmentKind,
  ExpenseCategory,
} from "../../types/finance";

type TabFilter = "all" | CommitmentKind;

export function CommitmentsPage() {
  const {
    transactions,
    commitments,
    addCommitment,
    updateCommitment,
    setCommitmentStatus,
    preferences,
    activeMonth,
  } = useFinPilot();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<TabFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Commitment | null>(null);
  const [historyItem, setHistoryItem] = useState<Commitment | null>(null);
  const [matchingItem, setMatchingItem] = useState<Commitment | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState("");
  const [isMatchingPayment, setIsMatchingPayment] = useState(false);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(() => new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [savingSuggestionKey, setSavingSuggestionKey] = useState<string | null>(null);
  const [savingStatusId, setSavingStatusId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CommitmentKind>("bill");
  const [category, setCategory] = useState<ExpenseCategory>("Bills and utilities");
  const [amountText, setAmountText] = useState("");
  const [amountMode, setAmountMode] = useState<AmountMode>("fixed");
  const [frequency, setFrequency] = useState<CommitmentFrequency>("monthly");
  const [customFreq, setCustomFreq] = useState("");
  const [nextDueDate, setNextDueDate] = useState(getTodayIsoDate());
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return commitments.filter((c) => (tab === "all" ? true : c.kind === tab));
  }, [commitments, tab]);

  const activeMonthlyTotal = useMemo(
    () =>
      commitments
        .filter((c) => c.status === "active")
        .reduce((sum, c) => sum + c.expectedAmountMinor, 0),
    [commitments]
  );

  const paymentCandidates = useMemo(
    () => matchingItem
      ? getCommitmentPaymentCandidates(matchingItem, commitments, transactions, activeMonth)
      : [],
    [matchingItem, commitments, transactions, activeMonth],
  );

  const openPaymentMatch = (item: Commitment) => {
    const candidates = getCommitmentPaymentCandidates(item, commitments, transactions, activeMonth);
    if (candidates.length === 0) {
      pushToast({
        tone: "info",
        title: "No likely payment to match",
        description: "Add or import the payment as an expense first. FinPilot will not create a duplicate transaction.",
      });
      return;
    }
    setSelectedPaymentId(candidates[0]?.transaction.id ?? "");
    setMatchingItem(item);
  };

  const confirmPaymentMatch = async () => {
    if (!matchingItem || !selectedPaymentId || isMatchingPayment) return;
    const latestCommitment = commitments.find((item) => item.id === matchingItem.id);
    const transaction = transactions.find((item) => item.id === selectedPaymentId);
    if (!latestCommitment || !transaction) {
      pushToast({ tone: "error", title: "Payment match is no longer available", description: "Refresh the page and choose the transaction again." });
      return;
    }
    const alreadyLinked = commitments.some((item) =>
      (item.history ?? []).some((entry) => entry.transactionId === transaction.id),
    );
    const alreadyPaidThisMonth = (latestCommitment.history ?? []).some(
      (entry) => entry.status === "paid" && entry.date.slice(0, 7) === activeMonth,
    );
    const stillAvailableCandidate = getCommitmentPaymentCandidates(
      latestCommitment, commitments, transactions, activeMonth,
    ).some((candidate) => candidate.transaction.id === transaction.id);
    if (alreadyLinked || alreadyPaidThisMonth || !stillAvailableCandidate) {
      pushToast({ tone: "warning", title: "Payment already matched", description: "A transaction can be linked to only one commitment, and a commitment can have one matched payment per month." });
      setMatchingItem(null);
      return;
    }

    const entry = buildCommitmentPaymentEntry(latestCommitment, transaction, crypto.randomUUID());
    if (!entry) {
      pushToast({ tone: "error", title: "This transaction cannot be matched", description: "Choose a valid expense transaction." });
      return;
    }
    const paymentLabel = transaction.merchant?.trim() || transaction.description;
    const nextHistory = [...(latestCommitment.history ?? []), {
      ...entry,
      note: `Matched to existing expense: ${paymentLabel} · ${formatMoney(transaction.amountMinor)}.`,
    }].sort((a, b) => b.date.localeCompare(a.date));

    setIsMatchingPayment(true);
    try {
      await updateCommitment(latestCommitment.id, { history: nextHistory });
      setHistoryItem((current) => current?.id === latestCommitment.id ? { ...current, history: nextHistory } : current);
      setMatchingItem(null);
      pushToast({
        tone: "success",
        title: "Payment matched",
        description: entry.amountChanged
          ? `Linked ${formatMoney(transaction.amountMinor)} to ${latestCommitment.name}; expected ${formatMoney(latestCommitment.expectedAmountMinor)}.`
          : `Linked the existing ${formatMoney(transaction.amountMinor)} expense to ${latestCommitment.name}. No duplicate transaction was created.`,
      });
    } catch (cause) {
      pushToast({ tone: "error", title: "Payment was not matched", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsMatchingPayment(false);
    }
  };

  const recurringSuggestions = useMemo(() => {
    return detectRecurringPayments(transactions).filter((candidate) => {
      if (dismissedSuggestions.has(candidate.key)) return false;
      if (!EXPENSE_CATEGORIES.includes(candidate.category as ExpenseCategory)) return false;
      const candidateName = candidate.merchant.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      return !commitments.some((item) => {
        if (item.status === "cancelled") return false;
        return [item.name, item.merchant ?? ""].some((label) => {
          const existingName = label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          return existingName.length >= 4
            && (existingName === candidateName
              || existingName.includes(candidateName)
              || candidateName.includes(existingName));
        });
      });
    });
  }, [transactions, commitments, dismissedSuggestions]);

  const addDetectedSuggestion = async (candidate: ReturnType<typeof detectRecurringPayments>[number]) => {
    const validCategory = EXPENSE_CATEGORIES.find((item) => item === candidate.category);
    if (!validCategory || savingSuggestionKey) return;
    setSavingSuggestionKey(candidate.key);
    try {
      await addCommitment({
        name: candidate.merchant,
        kind: candidate.suggestedKind,
        category: validCategory,
        expectedAmountMinor: candidate.expectedAmountMinor,
        amountMode: candidate.amountMode,
        frequency: candidate.frequency,
        nextDueDate: candidate.nextExpectedDate,
        status: "active",
        merchant: candidate.merchant,
        note: `Suggested from ${candidate.occurrences} matching payments in your transaction history. You confirmed this recurring commitment.`,
      });
      setDismissedSuggestions((previous) => new Set(previous).add(candidate.key));
      pushToast({
        tone: "success",
        title: "Recurring commitment added",
        description: `${candidate.merchant} is now in your upcoming commitments. Check its due date and expected amount.`,
      });
    } catch (cause) {
      pushToast({
        tone: "error",
        title: "Could not add this commitment",
        description: cause instanceof Error ? cause.message : "Please try again.",
      });
    } finally {
      setSavingSuggestionKey(null);
    }
  };

  const dismissDetectedSuggestion = (key: string) => {
    setDismissedSuggestions((previous) => new Set(previous).add(key));
    pushToast({ tone: "info", title: "Suggestion hidden", description: "You can still add this bill manually later." });
  };

  const handleCommitmentStatus = async (item: Commitment, status: Commitment["status"]) => {
    if (savingStatusId) return;
    setSavingStatusId(item.id);
    try {
      await setCommitmentStatus(item.id, status);
      pushToast({
        tone: status === "cancelled" ? "warning" : "success",
        title: status === "paused" ? `${item.name} paused` : status === "active" ? `${item.name} resumed` : `${item.name} cancelled`,
      });
    } catch (cause) {
      pushToast({ tone: "error", title: "Bill not updated", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setSavingStatusId(null);
    }
  };

  const openAddForm = () => {
    setEditingItem(null);
    setName("");
    setKind("bill");
    setCategory("Bills and utilities");
    setAmountText("");
    setAmountMode("fixed");
    setFrequency("monthly");
    setCustomFreq("");
    setNextDueDate(getTodayIsoDate());
    setMerchant("");
    setNote("");
    setErrors({});
    setFormOpen(true);
  };

  const openEditForm = (item: Commitment) => {
    setEditingItem(item);
    setName(item.name);
    setKind(item.kind);
    setCategory(item.category);
    setAmountText(formatPaiseForInput(item.expectedAmountMinor));
    setAmountMode(item.amountMode);
    setFrequency(item.frequency);
    setCustomFreq(item.customFrequencyLabel ?? "");
    setNextDueDate(item.nextDueDate);
    setMerchant(item.merchant ?? "");
    setNote(item.note ?? "");
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrors({});
    const parsed = commitmentSchema.safeParse({
      name, kind, category, amountText, amountMode, frequency,
      customFrequencyLabel: frequency === "custom" ? customFreq : undefined,
      nextDueDate, merchant: merchant || undefined, note: note || undefined,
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
    const minor = parseRupeesToPaise(parsed.data.amountText);
    if (minor === null) { setErrors({ amountText: "Enter a valid positive amount." }); return; }

    setIsSaving(true);
    try {
      if (editingItem) {
        await updateCommitment(editingItem.id, {
          name: parsed.data.name,
          kind: parsed.data.kind,
          category: parsed.data.category,
          expectedAmountMinor: minor,
          amountMode: parsed.data.amountMode,
          frequency: parsed.data.frequency,
          customFrequencyLabel: parsed.data.customFrequencyLabel,
          nextDueDate: parsed.data.nextDueDate,
          merchant: parsed.data.merchant,
          note: parsed.data.note,
        });
        pushToast({ tone: "success", title: "Commitment updated", description: `${parsed.data.name} (${formatMoney(minor)}) saved.` });
      } else {
        await addCommitment({
          name: parsed.data.name,
          kind: parsed.data.kind,
          category: parsed.data.category,
          expectedAmountMinor: minor,
          amountMode: parsed.data.amountMode,
          frequency: parsed.data.frequency,
          customFrequencyLabel: parsed.data.customFrequencyLabel,
          nextDueDate: parsed.data.nextDueDate,
          status: "active",
          merchant: parsed.data.merchant,
          note: parsed.data.note,
        });
        pushToast({ tone: "success", title: "Commitment added", description: `${parsed.data.name} added to your upcoming bills.` });
      }
      setFormOpen(false);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "FinPilot could not save this bill.";
      setErrors((current) => ({ ...current, form: message }));
      pushToast({ tone: "error", title: "Bill not saved", description: message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Bills & recurring commitments
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Keep track of rent, electricity, internet, mobile recharges,
            subscriptions, EMIs, and fees. These are expected commitments, not
            paid transactions until you pay them.
          </p>
        </div>
        <Button variant="primary" onClick={openAddForm}>
          <Plus className="h-4 w-4" />
          Add commitment
        </Button>
      </section>

      {/* Summary + Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Commitment categories"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {(
            [
              { id: "all", label: "All" },
              { id: "bill", label: "Bills" },
              { id: "subscription", label: "Subscriptions" },
              { id: "other", label: "Other recurring" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? "bg-[var(--primary-soft)] text-[var(--primary)] font-semibold"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Active expected total:{" "}
          <strong className="text-sm text-[var(--text-primary)] tabular-nums">
            {formatMoney(activeMonthlyTotal)}
          </strong>
        </p>
      </div>

      {recurringSuggestions.length > 0 && (
        <Card className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Possible recurring payments found</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              FinPilot found similar payments in your history. These are suggestions, not confirmed subscriptions. Review each one before adding it.
            </p>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recurringSuggestions.slice(0, 5).map((candidate) => (
              <div key={candidate.key} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{candidate.merchant}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {candidate.category} · {COMMITMENT_FREQUENCY_LABELS[candidate.frequency]} · {candidate.occurrences} matching payments
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Around {formatMoney(candidate.expectedAmountMinor)} · next expected {formatDisplayDate(candidate.nextExpectedDate, preferences.dateFormat)} · {candidate.confidence} confidence
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => dismissDetectedSuggestion(candidate.key)}>
                    Not now
                  </Button>
                  <Button size="sm" variant="primary" loading={savingSuggestionKey === candidate.key} loadingLabel="Adding…" disabled={Boolean(savingSuggestionKey)} onClick={() => void addDetectedSuggestion(candidate)}>
                    Add {candidate.suggestedKind === "subscription" ? "subscription" : "commitment"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="No recurring commitments here"
          description="Add bills like rent, electricity, internet, or course fees so FinPilot can remind you what is coming up."
          action={
            <Button variant="primary" onClick={openAddForm}>
              <Plus className="h-4 w-4" />
              Add your first commitment
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const paymentMatchedThisMonth = (item.history ?? []).some(
              (entry) => entry.status === "paid" && entry.date.slice(0, 7) === activeMonth,
            );
            const freqText =
              item.frequency === "custom" && item.customFrequencyLabel
                ? item.customFrequencyLabel
                : COMMITMENT_FREQUENCY_LABELS[item.frequency];
            return (
              <Card key={item.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {item.category}
                        {item.merchant ? ` · ${item.merchant}` : ""}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        item.status === "active"
                          ? "emerald"
                          : item.status === "paused"
                          ? "amber"
                          : "red"
                      }
                    >
                      {COMMITMENT_STATUS_LABELS[item.status]}
                    </StatusBadge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                    <div>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Expected ({item.amountMode})
                      </span>
                      <p className="mt-0.5 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatMoney(item.expectedAmountMinor)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Next due date
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
                        {formatDisplayDate(
                          item.nextDueDate,
                          preferences.dateFormat
                        )}
                      </p>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {freqText}
                      </span>
                    </div>
                  </div>

                  {item.note && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {item.note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditForm(item)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>

                  {item.status !== "cancelled" && (
                    paymentMatchedThisMonth
                      ? <StatusBadge tone="emerald"><CheckCircle2 className="mr-1 inline h-3 w-3"/>Paid in {activeMonth}</StatusBadge>
                      : <Button variant="secondary" size="sm" onClick={() => openPaymentMatch(item)}>
                          <CheckCircle2 className="h-3.5 w-3.5"/> Match payment
                        </Button>
                  )}

                  {item.status === "active" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={savingStatusId === item.id}
                      loadingLabel="Updating…"
                      disabled={Boolean(savingStatusId)}
                      onClick={() => void handleCommitmentStatus(item, "paused")}
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      Pause
                    </Button>
                  )}

                  {item.status === "paused" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={savingStatusId === item.id}
                      loadingLabel="Updating…"
                      disabled={Boolean(savingStatusId)}
                      onClick={() => void handleCommitmentStatus(item, "active")}
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Resume
                    </Button>
                  )}

                  {item.status !== "cancelled" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={savingStatusId === item.id}
                      loadingLabel="Updating…"
                      disabled={Boolean(savingStatusId)}
                      onClick={() => void handleCommitmentStatus(item, "cancelled")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                    onClick={() => setHistoryItem(item)}
                  >
                    <History className="h-3.5 w-3.5" />
                    History
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingItem ? "Edit commitment" : "Add recurring commitment"}
        subtitle="Add the basics now. You can leave the extra details for later."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errors.form && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{errors.form}</p>}
          <Field
            label="Name"
            placeholder="e.g., Home broadband internet, Rent, Mobile recharge"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Type"
              value={kind}
              onChange={(e) => {
                const nextKind = e.target.value as CommitmentKind;
                setKind(nextKind);
                setCategory(nextKind === "subscription" ? "Subscriptions" : nextKind === "other" ? "Other" : "Bills and utilities");
              }}
            >
              <option value="bill">Bill</option>
              <option value="subscription">Subscription</option>
              <option value="other">Other recurring payment</option>
            </SelectField>

            <Field
              label="Expected amount (₹)"
              inputMode="decimal"
              placeholder="999"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              error={errors.amountText}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as CommitmentFrequency)}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
              <option value="custom">Custom</option>
            </SelectField>

            <Field
              label="Next due date"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              error={errors.nextDueDate}
            />
          </div>

          {frequency === "custom" && (
            <Field
              label="Custom schedule"
              placeholder="e.g., Every 28 days"
              value={customFreq}
              onChange={(e) => setCustomFreq(e.target.value)}
            />
          )}

          <details className="group rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3.5 py-3">
            <summary className="cursor-pointer list-none text-sm font-semibold text-[var(--text-secondary)]">
              Optional details <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">(you can skip these)</span>
            </summary>
            <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
              <SelectField
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </SelectField>

              <SelectField
                label="Amount pattern"
                value={amountMode}
                onChange={(e) => setAmountMode(e.target.value as AmountMode)}
              >
                <option value="fixed">Usually the same</option>
                <option value="variable">Changes each time</option>
              </SelectField>

              <Field
                label="Provider (optional)"
                placeholder="e.g., ACT Fibernet"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
              />

              <TextareaField
                label="Note (optional)"
                placeholder="Anything you want to remember"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </details>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="ghost" disabled={isSaving} onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving} loadingLabel="Saving…">
              {editingItem ? "Save changes" : "Add commitment"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Match an existing expense to a bill; this never creates a second transaction. */}
      <Modal
        open={Boolean(matchingItem)}
        onClose={() => { if (!isMatchingPayment) setMatchingItem(null); }}
        title="Match a bill payment"
        subtitle={matchingItem ? "Choose the expense that paid " + matchingItem.name + "." : "Choose an existing expense."}
      >
        {matchingItem && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-xs">
              <p className="text-[var(--text-secondary)]">Expected amount</p>
              <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">{formatMoney(matchingItem.expectedAmountMinor)}</p>
              <p className="mt-1 text-[var(--text-muted)]">Showing unlinked expenses from {activeMonth}. Suggested matches are ranked by name, category and amount.</p>
            </div>
            <SelectField
              label="Existing expense"
              value={selectedPaymentId}
              onChange={(event) => setSelectedPaymentId(event.target.value)}
            >
              <option value="">Choose an expense</option>
              {paymentCandidates.map(({ transaction, reasons }) => (
                <option key={transaction.id} value={transaction.id}>
                  {formatDisplayDate(transaction.date, preferences.dateFormat)} · {transaction.merchant || transaction.description} · {formatMoney(transaction.amountMinor)} · {reasons.length ? reasons.join(", ") : "manual review"}
                </option>
              ))}
            </SelectField>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">This links the selected record to the bill's history. FinPilot does not create another expense or assume a match without your confirmation.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" disabled={isMatchingPayment} onClick={() => setMatchingItem(null)}>Cancel</Button>
              <Button variant="primary" loading={isMatchingPayment} loadingLabel="Matching…" disabled={!selectedPaymentId || isMatchingPayment} onClick={() => void confirmPaymentMatch()}>Confirm match</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* History Drawer */}
      <Drawer
        open={Boolean(historyItem)}
        onClose={() => setHistoryItem(null)}
        title={historyItem ? `${historyItem.name} history` : "Billing history"}
        subtitle="Your past bills and payment notes"
      >
        {historyItem && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5 text-xs">
              <p className="text-[var(--text-secondary)]">
                Current expected amount:{" "}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {formatMoney(historyItem.expectedAmountMinor)}
                </strong>{" "}
                ({historyItem.amountMode})
              </p>
            </div>

            {historyItem.history.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                No past billing entries recorded for this commitment yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {historyItem.history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {formatDisplayDate(entry.date, preferences.dateFormat)}
                      </p>
                      {entry.note && (
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatMoney(entry.billedMinor)}
                      </p>
                      <StatusBadge
                        tone={entry.status === "changed" || entry.amountChanged ? "amber" : "emerald"}
                        className="mt-1"
                      >
                        {entry.status === "changed"
                          ? "Amount changed"
                          : entry.status === "paid"
                          ? entry.amountChanged ? "Paid · amount differs" : "Paid"
                          : "Recorded"}
                      </StatusBadge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
