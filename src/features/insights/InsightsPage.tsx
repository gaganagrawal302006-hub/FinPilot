import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bot, Info, Send, Sparkles } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatusBadge } from "../../components/ui/StatusBadge";
import {
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  generateDeterministicInsights,
} from "../../lib/calculations";
import { formatMonthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";

interface AssistantMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
}

const SUGGESTED_QUESTIONS = [
  "Where did I spend the most?",
  "How much did I spend in cash?",
  "Which bills are coming up?",
  "What changed this month?",
  "Help me understand this bill.",
  "Show my grocery expenses.",
];

export function InsightsPage() {
  const {
    transactions,
    commitments,
    budgets,
    reconciliationItems,
    activeMonth,
  } = useFinPilot();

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

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: "msg-welcome",
      sender: "assistant",
      text: "Hello! I'm the FinPilot Assistant preview. Ask a question below and I'll reply using simple numbers from your current demo session. Live AI analysis will be connected later.",
    },
  ]);
  const [questionInput, setQuestionInput] = useState("");

  const buildDeterministicReply = (q: string): string => {
    const lower = q.toLowerCase();

    if (lower.includes("most") || lower.includes("top")) {
      const top = breakdown[0];
      if (!top) {
        return `No expenses are recorded for ${formatMonthLabel(
          activeMonth
        )} yet.`;
      }
      return `In ${formatMonthLabel(
        activeMonth
      )} (demo data), your highest category is ${top.category} at ${formatMoney(
        top.amountMinor
      )} (${top.sharePercent}% of total spending across ${top.count} ${
        top.count === 1 ? "entry" : "entries"
      }).`;
    }

    if (lower.includes("cash")) {
      return `In ${formatMonthLabel(
        activeMonth
      )}, you recorded ${formatMoney(
        summary.cashSpentMinor
      )} in cash expenses and ${formatMoney(
        summary.digitalSpentMinor
      )} in digital payments (UPI, card, or bank transfer).`;
    }

    if (lower.includes("bill") && (lower.includes("coming") || lower.includes("upcoming"))) {
      const active = commitments.filter((c) => c.status === "active");
      if (active.length === 0) {
        return "You have no active recurring bills right now.";
      }
      const list = active
        .slice(0, 4)
        .map((c) => `${c.name} (${formatMoney(c.expectedAmountMinor)})`)
        .join(", ");
      return `You have ${active.length} active commitments totaling ${formatMoney(
        summary.upcomingBillsTotalMinor
      )}: ${list}.`;
    }

    if (lower.includes("changed") || lower.includes("understand this bill")) {
      const changed = reconciliationItems.find(
        (r) => r.status === "amount_changed"
      );
      if (changed && changed.billedMinor !== null) {
        return `${changed.title} was billed at ${formatMoney(
          changed.billedMinor
        )} instead of your expected ${formatMoney(
          changed.expectedMinor
        )}. ${changed.whatYouCanDo}`;
      }
      return `For ${formatMonthLabel(
        activeMonth
      )}, total spending is ${formatMoney(
        summary.spentMinor
      )}. Check Reconciliation for item-by-item bill comparisons.`;
    }

    if (lower.includes("grocer")) {
      const g = breakdown.find((c) => c.category === "Groceries");
      if (!g) {
        return `No grocery expenses are recorded in ${formatMonthLabel(
          activeMonth
        )} yet.`;
      }
      return `You recorded ${formatMoney(g.amountMinor)} across ${
        g.count
      } grocery ${g.count === 1 ? "entry" : "entries"} in ${formatMonthLabel(
        activeMonth
      )}.`;
    }

    return `Preview answer from your ${formatMonthLabel(
      activeMonth
    )} demo numbers: Total spent is ${formatMoney(
      summary.spentMinor
    )}, money received is ${formatMoney(
      summary.receivedMinor
    )}, and ${summary.upcomingBillsCount} upcoming commitments total ${formatMoney(
      summary.upcomingBillsTotalMinor
    )}. Live AI analysis will be connected later.`;
  };

  const askQuestion = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = buildDeterministicReply(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: trimmed },
      { id: `a-${Date.now() + 1}`, sender: "assistant", text: reply },
    ]);
    setQuestionInput("");
  };

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Spending insights & Assistant preview
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Plain-language observations calculated directly from your{" "}
          <strong className="text-[var(--text-primary)]">
            {formatMonthLabel(activeMonth)}
          </strong>{" "}
          demo records.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Section 1: Spending Insights */}
        <div className="space-y-4 lg:col-span-7">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Spending observations
          </h3>

          {insights.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="Not enough records for insights yet"
              description="Add a few expenses or bills for this month and FinPilot will highlight patterns and changes here."
            />
          ) : (
            <div className="space-y-3.5">
              {insights.map((ins) => (
                <Card key={ins.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      {ins.title}
                    </h4>
                    <StatusBadge
                      tone={
                        ins.tone === "warning"
                          ? "amber"
                          : ins.tone === "success"
                          ? "emerald"
                          : "info"
                      }
                    >
                      Demo observation
                    </StatusBadge>
                  </div>

                  <div className="space-y-2 text-xs leading-relaxed">
                    <p className="text-[var(--text-primary)]">
                      <strong className="text-[var(--text-secondary)]">
                        What happened:
                      </strong>{" "}
                      {ins.whatHappened}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong>Why it matters:</strong> {ins.whyItMatters}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--primary)]">
                        What you can do:
                      </strong>{" "}
                      {ins.whatToDo}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-muted)]">
                    <span>Basis: {ins.basis}</span>
                    {ins.actionRoute && ins.actionLabel && (
                      <Link
                        to={ins.actionRoute}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                      >
                        {ins.actionLabel}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Section 2: Assistant Preview */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Assistant preview
            </h3>
            <StatusBadge tone="amber">Preview only</StatusBadge>
          </div>

          <Card padding="none" className="flex flex-col overflow-hidden">
            <div className="flex items-start gap-2 border-b border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--info)]" />
              <span>
                FinPilot Assistant is a preview. Live AI analysis will be
                connected later.
              </span>
            </div>

            <div className="max-h-[340px] flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${
                    m.sender === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.sender === "user"
                        ? "bg-[var(--primary)] text-[var(--primary-contrast)] font-medium"
                        : "border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)]"
                    }`}
                  >
                    {m.sender === "assistant" && (
                      <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)]">
                        <Bot className="h-3 w-3" />
                        Preview reply
                      </span>
                    )}
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Suggested Prompts */}
            <div className="border-t border-[var(--border)] bg-[var(--surface-soft)]/50 px-3.5 py-2.5">
              <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">
                Try asking:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askQuestion(q)}
                    className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askQuestion(questionInput);
              }}
              className="flex items-center gap-2 border-t border-[var(--border)] p-3"
            >
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask about your spending or bills..."
                aria-label="Ask FinPilot Assistant preview"
                className="h-9 flex-1 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                aria-label="Send question"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
