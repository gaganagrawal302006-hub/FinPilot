import { Link } from "react-router-dom";
import { ArrowRight, HelpCircle } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

interface HelpTopic {
  title: string;
  body: string;
  linkLabel?: string;
  linkTo?: string;
}

const HELP_TOPICS: readonly HelpTopic[] = [
  {
    title: "How to add an expense",
    body: "Tap the green Add expense button at the top of the screen (or the + button at the bottom on mobile). Enter the amount, choose a category, and save. You only need an amount, category, and date.",
    linkLabel: "Go to Transactions",
    linkTo: "/app/transactions",
  },
  {
    title: "How to record cash purchases",
    body: "Cash is already the default payment method when you tap Add expense. Whether it is a ₹20 tea, ₹35 snack, or ₹80 auto ride, you can log it in seconds—and it adds straight to your spending totals.",
  },
  {
    title: "Why receipts are optional",
    body: "Most everyday purchases in India—like street food, local vegetables, or auto fares—don't come with a bill. FinPilot never blocks you from saving an expense without a receipt or shop name.",
  },
  {
    title: "How statement import works",
    body: "In Documents, choose a bank statement CSV file from your device. FinPilot reads it inside your browser memory, highlights possible duplicates, and lets you review rows before adding them to your session.",
    linkLabel: "Open Documents",
    linkTo: "/app/documents",
  },
  {
    title: "What a commitment is",
    body: "A commitment is a recurring payment you expect—like rent, electricity, internet, mobile recharge, a streaming subscription, or a course fee. Commitments help you see what is coming up before it is billed.",
    linkLabel: "Open Commitments",
    linkTo: "/app/commitments",
  },
  {
    title: "How budgets work",
    body: "Set a monthly limit for categories like Groceries or Food and drinks. Every time you add an expense, Budget remaining updates immediately. Remember: Budget remaining means limit minus expenses, not your bank balance.",
    linkLabel: "Open Budgets",
    linkTo: "/app/budgets",
  },
  {
    title: "What payment matching means",
    body: "In Reconciliation, FinPilot compares Expected (what you thought a bill would cost) → Billed (what the invoice says) → Paid (what you recorded) → Reconciled (whether matching transaction evidence exists) → Action (what to check next).",
    linkLabel: "Open Reconciliation",
    linkTo: "/app/reconciliation",
  },
  {
    title: "Which features need extra setup",
    body: "Your account records are stored securely in Supabase. FinPilot's money guide runs locally in your browser and does not need a paid AI API key. Automatic bank connections and invoice scanning are not currently available.",
  },
];

export function HelpPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <section className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <HelpCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            FinPilot help centre
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Simple answers in everyday language—no finance or technical
            background needed.
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {HELP_TOPICS.map((topic) => (
          <Card key={topic.title} className="flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {topic.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {topic.body}
              </p>
            </div>
            {topic.linkTo && topic.linkLabel && (
              <Link
                to={topic.linkTo}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                {topic.linkLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </Card>
        ))}
      </div>

      <Card className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Ready to try adding an expense?
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Return to the overview or jump straight to your spending list.
          </p>
        </div>
        <Link to="/app/overview">
          <Button variant="primary" size="sm">
            Back to Overview
          </Button>
        </Link>
      </Card>
    </div>
  );
}
