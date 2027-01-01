import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Scale,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatusBadge, type BadgeTone } from "../../components/ui/StatusBadge";
import {
  formatMoney,
  RECONCILIATION_STATUS_LABELS,
} from "../../lib/formatters";
import type { ReconciliationStatus } from "../../types/finance";

const WORKFLOW_GUIDE = [
  {
    step: "1. Expected",
    detail: "What you thought the bill would be.",
  },
  {
    step: "2. Billed",
    detail: "What the invoice says.",
  },
  {
    step: "3. Paid",
    detail: "What you recorded as paid.",
  },
  {
    step: "4. Reconciled",
    detail: "Whether matching transaction evidence is available.",
  },
  {
    step: "5. Action",
    detail: "What you may want to check next.",
  },
];

const STATUS_BADGE_TONE: Record<ReconciliationStatus, BadgeTone> = {
  matched: "emerald",
  amount_changed: "amber",
  needs_review: "info",
  evidence_missing: "neutral",
  possible_duplicate: "amber",
};

export function ReconciliationPage() {
  const {
    reconciliationItems,
    resolveReconciliationStatus,
    updateCommitment,
    updateReconciliationItem,
    commitments,
  } = useFinPilot();
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<"all" | ReconciliationStatus>(
    "all"
  );
  const [savingExpectedId, setSavingExpectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      reconciliationItems.filter((item) =>
        statusFilter === "all" ? true : item.status === statusFilter
      ),
    [reconciliationItems, statusFilter]
  );

  const handleAcceptNewExpected = async (
    itemId: string,
    commitmentId: string | undefined,
    billedMinor: number | null,
    title: string
  ) => {
    if (billedMinor === null || savingExpectedId) return;
    setSavingExpectedId(itemId);
    try {
      const hasSavedCommitment = Boolean(commitmentId && commitments.some((item) => item.id === commitmentId));
      if (commitmentId && hasSavedCommitment) {
        await updateCommitment(commitmentId, { expectedAmountMinor: billedMinor });
      }
      updateReconciliationItem(itemId, {
        expectedMinor: billedMinor,
        status: "matched",
        resolved: true,
        whatChanged: `Updated your expected amount to ${formatMoney(billedMinor)} to match the latest bill.`,
        whatYouCanDo: "Next month's plan now uses this updated amount.",
      });
      pushToast({
        tone: hasSavedCommitment ? "success" : "info",
        title: hasSavedCommitment ? "Expected amount updated" : "Review updated for this session",
        description: hasSavedCommitment
          ? `${title} was updated to ${formatMoney(billedMinor)} in your account.`
          : `${title} was marked as reviewed in this session. No saved bill was changed.`,
      });
    } catch (cause) {
      pushToast({
        tone: "error",
        title: "Expected amount not updated",
        description: cause instanceof Error ? cause.message : "Please try again.",
      });
    } finally {
      setSavingExpectedId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Plain-language Guidance */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Payment matching & bill checks
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Compare what you expected to pay against invoices and recorded
            payments. Missing evidence never marks a bill overdue automatically.
          </p>
        </div>

        <Card padding="sm" className="bg-[var(--surface-soft)]/70">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            How payment matching works
          </p>
          <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_GUIDE.map((g) => (
              <li
                key={g.step}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <p className="text-xs font-semibold text-[var(--primary)]">
                  {g.step}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {g.detail}
                </p>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: "All checks" },
            { id: "amount_changed", label: "Amount changed" },
            { id: "possible_duplicate", label: "Possible duplicate" },
            { id: "evidence_missing", label: "Evidence missing" },
            { id: "needs_review", label: "Needs review" },
            { id: "matched", label: "Matched" },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setStatusFilter(pill.id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === pill.id
                ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]"
                : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Reconciliation Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Scale className="h-5 w-5" />}
          title="No items in this filter"
          description="Try viewing all checks, or add recurring bills in Commitments to track them here."
          action={
            <Button variant="secondary" onClick={() => setStatusFilter("all")}>
              Show all checks
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const diff =
              item.billedMinor !== null
                ? item.billedMinor - item.expectedMinor
                : null;

            return (
              <Card
                key={item.id}
                className="space-y-4 border-[var(--border-strong)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <StatusBadge tone={STATUS_BADGE_TONE[item.status]}>
                        {RECONCILIATION_STATUS_LABELS[item.status]}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {item.category} · {item.evidenceSummary}
                    </p>
                  </div>

                  {item.matchedTransactionId && (
                    <Link
                      to={`/app/transactions/${item.matchedTransactionId}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                    >
                      View payment entry
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {/* Expected -> Billed -> Paid -> Reconciled strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Expected
                    </span>
                    <p className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(item.expectedMinor)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Billed (Invoice)
                    </span>
                    <p className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text-primary)]">
                      {item.billedMinor !== null
                        ? formatMoney(item.billedMinor)
                        : "Not billed yet"}
                    </p>
                    {diff !== null && diff !== 0 && (
                      <span className="text-[11px] font-medium text-[var(--warning)] tabular-nums">
                        {diff > 0
                          ? `+${formatMoney(diff)} more`
                          : `${formatMoney(diff)} less`}
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Paid (Recorded)
                    </span>
                    <p className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text-primary)]">
                      {item.paidMinor !== null
                        ? formatMoney(item.paidMinor)
                        : "Not recorded yet"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Evidence status
                    </span>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      {item.status === "matched" && (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                          Evidence matched
                        </>
                      )}
                      {item.status === "amount_changed" && (
                        <>
                          <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
                          Bill amount changed
                        </>
                      )}
                      {item.status === "evidence_missing" && (
                        <>
                          <FileCheck2 className="h-4 w-4 text-[var(--text-muted)]" />
                          Statement not matched yet
                        </>
                      )}
                      {item.status === "possible_duplicate" && (
                        <>
                          <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
                          Check repeated entry
                        </>
                      )}
                      {item.status === "needs_review" && (
                        <>
                          <HelpCircle className="h-4 w-4 text-[var(--info)]" />
                          Waiting for review
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* What changed / What you can do */}
                <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/50 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      What changed?
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.whatChanged}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      What can you do?
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.whatYouCanDo}
                    </p>
                  </div>
                </div>

                {/* Payment review actions */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {item.status === "amount_changed" &&
                    item.billedMinor !== null && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={savingExpectedId === item.id}
                        loadingLabel="Updating…"
                        disabled={Boolean(savingExpectedId)}
                        onClick={() => void handleAcceptNewExpected(
                          item.id,
                          item.commitmentId,
                          item.billedMinor,
                          item.title
                        )}
                      >
                        Update expected to {formatMoney(item.billedMinor)}
                      </Button>
                    )}

                  {item.status !== "matched" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        resolveReconciliationStatus(
                          item.id,
                          "matched",
                          "Reviewed and accepted."
                        );
                        pushToast({
                          tone: "info",
                          title: "Marked as reviewed for this session",
                          description: "This review marker is temporary and does not change a bank payment or a saved bill.",
                        });
                      }}
                    >
                      Mark as reviewed
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
