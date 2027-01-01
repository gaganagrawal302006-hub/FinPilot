import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Menu,
  Moon,
  PiggyBank,
  ReceiptText,
  Scale,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { StatusBadge } from "../../components/ui/StatusBadge";

const FEATURE_CARDS = [
  {
    icon: ReceiptText,
    title: "Everyday expense tracking",
    description:
      "Log a ₹20 tea or ₹420 grocery trip in seconds—cash or digital, with or without a receipt.",
  },
  {
    icon: CalendarClock,
    title: "Bills and subscriptions",
    description:
      "Keep rent, electricity, internet, mobile packs, and subscriptions in one calm calendar view.",
  },
  {
    icon: Scale,
    title: "Payment matching",
    description:
      "Compare what you expected, what you were billed, and what you paid so bill changes stand out.",
  },
  {
    icon: Wallet,
    title: "Simple monthly budgets",
    description:
      "Set practical category limits and see how much room is left—without confusing accounting jargon.",
  },
  {
    icon: PiggyBank,
    title: "Savings goals",
    description:
      "Track progress toward a laptop, emergency buffer, or trip. FinPilot helps you plan—it is not a bank wallet.",
  },
  {
    icon: Sparkles,
    title: "Spending insights",
    description:
      "Spot higher bills, rising categories, and cash spending patterns with plain-language explanations.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Record spending",
    detail: "Add cash or UPI expenses in seconds, or preview a CSV statement.",
  },
  {
    step: "02",
    title: "Add recurring commitments",
    detail: "List monthly bills like rent, broadband, or mobile recharge once.",
  },
  {
    step: "03",
    title: "Review bills",
    detail: "Notice when an invoice is higher or lower than you expected.",
  },
  {
    step: "04",
    title: "Check payment evidence",
    detail: "See what is user-entered, receipt-supported, or matched to a statement.",
  },
  {
    step: "05",
    title: "Understand what to do next",
    detail: "Adjust next month's budget or update your expected bill amount.",
  },
];

const CASH_EXAMPLES = [
  "Tea from a stall",
  "Local groceries",
  "Street food",
  "Auto-rickshaw fare",
  "Household shopping",
];

export function LandingPage() {
  const { preferences, toggleTheme } = useFinPilot();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              FinPilot
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-6 text-sm font-medium text-[var(--text-secondary)] md:flex"
          >
            <a
              href="#features"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              How it works
            </a>
            <a
              href="#privacy"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Privacy
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {preferences.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              to="/login"
              className="rounded-[10px] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              to="/app/overview"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-hover)]"
            >
              Explore demo
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] cursor-pointer"
            >
              {preferences.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-[var(--text-secondary)]"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-[var(--text-secondary)]"
              >
                How it works
              </a>
              <a
                href="#privacy"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-[var(--text-secondary)]"
              >
                Privacy
              </a>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-[var(--text-secondary)]"
              >
                Sign in
              </Link>
              <Link
                to="/app/overview"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-[11px] bg-[var(--primary)] px-4 font-semibold text-[var(--primary-contrast)]"
              >
                Explore demo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-18 lg:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="emerald">Simple everyday budgeting</StatusBadge>
                <StatusBadge tone="amber">Interactive Demo Preview</StatusBadge>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Know what you owe. See what you spend.{" "}
                <span className="text-[var(--primary)]">
                  Decide what to do next.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                FinPilot brings everyday expenses, recurring bills and payment
                evidence into one simple financial picture.
              </p>

              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)]">
                From monthly bills to the ₹20 tea you bought on the way home.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/app/overview"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-contrast)] shadow-sm transition-colors hover:bg-[var(--primary-hover)]"
                >
                  Explore demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  See how it works
                </a>
              </div>
            </div>

            {/* Live Component Preview Card */}
            <div className="lg:col-span-6">
              <Card
                padding="lg"
                className="relative overflow-hidden border-[var(--border-strong)] bg-[var(--surface-raised)] shadow-[var(--shadow-lg)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Sample monthly snapshot
                    </p>
                    <p className="text-base font-semibold text-[var(--text-primary)]">
                      Expected → Billed → Paid → Reconciled
                    </p>
                  </div>
                  <StatusBadge tone="amber">Demo preview</StatusBadge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Spent this month
                    </p>
                    <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹12,862
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Includes ₹135 in cash entries
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Left in budget
                    </p>
                    <p className="mt-1 text-xl font-semibold text-[var(--success)] tabular-nums">
                      ₹3,338
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Budget limit minus expenses
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Home broadband internet
                    </span>
                    <StatusBadge tone="amber">₹100 higher than expected</StatusBadge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        Expected
                      </span>
                      <span className="font-semibold tabular-nums">₹999</span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        Billed
                      </span>
                      <span className="font-semibold tabular-nums">₹1,099</span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        Paid
                      </span>
                      <span className="font-semibold tabular-nums">₹1,099</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">
                      Groceries budget
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹1,060 / ₹2,000
                    </span>
                  </div>
                  <ProgressBar value={53} tone="primary" label="Groceries sample progress" />
                  <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
                    <span>Tea stall · ₹20 · Cash (Manual entry)</span>
                    <span>Auto ride · ₹80 · Cash</span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className="border-t border-[var(--border)] bg-[var(--surface)]/40 py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Built for everyday life, not accounting software
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Whether you are a student tracking pocket money, a household
                manager, an employee, or a freelancer—everything uses clear,
                ordinary language.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURE_CARDS.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card key={feat.title} interactive padding="lg">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {feat.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Differentiator: Cash & small purchases */}
        <section className="border-t border-[var(--border)] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Card
              padding="lg"
              className="grid items-center gap-8 border-[var(--border-strong)] bg-[var(--surface)] lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
                  <Coins className="h-3.5 w-3.5" />
                  Cash and offline friendly
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Every little expense counts.
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Bank statements miss cash purchases. FinPilot lets you record
                  everyday offline spending in a couple of taps—with{" "}
                  <strong className="text-[var(--text-primary)]">
                    no receipt, shop name, or reference ID required
                  </strong>
                  .
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {CASH_EXAMPLES.map((ex) => (
                    <span
                      key={ex}
                      className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {ex}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-5 lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Quick manual entry
                </p>
                <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Tea stall
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Cash · Manual entry · No receipt
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">₹20</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Street snacks
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Cash · Manual entry · No receipt
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">₹35</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Auto-rickshaw ride
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Cash · Manual entry · No receipt
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">₹80</span>
                </div>
                <Link to="/app/transactions" className="block pt-1">
                  <Button variant="primary" className="w-full">
                    Try recording an expense in the demo
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="border-t border-[var(--border)] bg-[var(--surface)]/40 py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              How FinPilot works
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              Five simple steps from everyday spending to calm decisions.
            </p>

            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
                >
                  <span className="text-xs font-semibold text-[var(--primary)] tabular-nums">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Trust and Privacy */}
        <section id="privacy" className="border-t border-[var(--border)] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--success)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Honest & transparent
                </div>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Built on trust and clarity
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  FinPilot is currently in its frontend demo milestone using
                  synthetic sample records in browser memory.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {[
                  "No bank password, OTP, UPI PIN, or card CVV will ever be requested.",
                  "Receipts are completely optional for everyday manual expenses.",
                  "Estimates and user-entered entries are clearly distinguished from matched evidence.",
                  "Real document storage and AI extraction will only connect after secure backend integration.",
                ].map((point) => (
                  <div
                    key={point}
                    className="flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BrandMark size={24} />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                FinPilot
              </span>
              <StatusBadge tone="amber">Frontend Demo</StatusBadge>
            </div>
            <p className="mt-2 max-w-md text-xs text-[var(--text-secondary)]">
              Understand your money. Plan it better. Save smarter. Everyday
              budgeting and commitment tracking—not investment advice.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-medium text-[var(--text-secondary)]">
            <Link to="/app/overview" className="hover:text-[var(--text-primary)]">
              Explore demo
            </Link>
            <Link to="/app/transactions" className="hover:text-[var(--text-primary)]">
              Add expense
            </Link>
            <Link to="/app/help" className="hover:text-[var(--text-primary)]">
              Help centre
            </Link>
            <Link to="/login" className="hover:text-[var(--text-primary)]">
              Sign in preview
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
