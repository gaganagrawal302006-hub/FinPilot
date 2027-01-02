import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Menu,
  Moon,
  PiggyBank,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { BrandMark } from "../../components/ui/BrandMark";
import { QuickEntryModal } from "../../components/transactions/QuickEntryModal";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { AskFinPilotSection } from "./AskFinPilotSection";

const FEATURE_CARDS = [
  {
    icon: ReceiptText,
    title: "Everyday money tracking",
    description: "Record cash, UPI and card expenses, plus money you receive. No receipt or shop name required.",
  },
  {
    icon: CalendarClock,
    title: "Bills in one place",
    description: "Keep rent, electricity, mobile, internet and subscriptions together so you know what is due.",
  },
  {
    icon: PiggyBank,
    title: "Savings goals",
    description: "Track what you are putting aside for a laptop, emergency savings, a course or a trip.",
  },
  {
    icon: Sparkles,
    title: "A helpful money guide",
    description: "Understand which spending areas are rising, what may be due soon and what you could do next.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Add money in and out",
    detail: "Record everyday expenses and income in a few seconds—even small cash purchases.",
  },
  {
    step: "02",
    title: "Keep bills and goals together",
    detail: "Add regular payments and the things you want to save for.",
  },
  {
    step: "03",
    title: "See what to do next",
    detail: "FinPilot explains spending changes and helps you plan the month ahead in simple words.",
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
  const { user, preferences, toggleTheme, openQuickAdd } = useFinPilot();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="relative isolate min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <div className="fp-landing-currency-decor" aria-hidden="true">
        <div className="fp-landing-money-note fp-landing-money-note--one"><span>₹100</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--two"><span>₹500</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--three"><span>₹200</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--four"><span>₹50</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--five"><span>₹200</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--six"><span>₹500</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--seven"><span>₹100</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--eight"><span>₹20</span><span className="fp-landing-money-seal">✦</span></div>
        <div className="fp-landing-money-note fp-landing-money-note--nine"></div>
        <div className="fp-landing-money-note fp-landing-money-note--ten"></div>
        <div className="fp-landing-money-note fp-landing-money-note--eleven"></div>
        <div className="fp-landing-money-note fp-landing-money-note--twelve"></div>
        <div className="fp-landing-money-note fp-landing-money-note--thirteen"></div>
        <div className="fp-landing-money-note fp-landing-money-note--fourteen"></div>
        <div className="fp-landing-money-note fp-landing-money-note--fifteen"></div>
        <div className="fp-landing-money-note fp-landing-money-note--sixteen"></div>
        <div className="fp-landing-coin-pile fp-landing-coin-pile--one"><span>₹</span><span>₹</span><span>₹</span><span>₹</span></div>
        <div className="fp-landing-coin-pile fp-landing-coin-pile--two"><span>₹</span><span>₹</span><span>₹</span></div>
        <div className="fp-landing-coin-pile fp-landing-coin-pile--three"><span>₹</span><span>₹</span><span>₹</span><span>₹</span></div>
        <div className="fp-landing-coin-pile fp-landing-coin-pile--four"><span>₹</span><span>₹</span><span>₹</span></div>
        <div className="fp-landing-currency-stamp"><span>₹</span><small>FINPILOT</small></div>
      </div>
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
            <a href="#home" className="transition-colors hover:text-[var(--text-primary)]">Home</a>
            <a href="#ask-ai" className="transition-colors hover:text-[var(--text-primary)]">Ask AI</a>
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
              to="/preview"
              className="rounded-[10px] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              Explore demo
            </Link>
            {user ? (
              <Link
                to="/app/overview"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-hover)]"
              >
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[10px] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-hover)]"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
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
              <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1 text-[var(--text-secondary)]">Home</a>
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
                to="/preview"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-[var(--text-secondary)]"
              >
                Explore demo
              </Link>
              {user ? (
                <Link
                  to="/app/overview"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1 font-semibold text-[var(--primary)]"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1 text-[var(--text-secondary)]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="mt-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-[11px] bg-[var(--primary)] px-4 font-semibold text-[var(--primary-contrast)]"
                  >
                    Get started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section id="home" className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-18 lg:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="emerald">Simple everyday budgeting</StatusBadge>
                
              </div>

              <h1 className="max-w-2xl text-[clamp(3.4rem,7.2vw,5.6rem)] font-semibold leading-[0.96] tracking-[-0.065em] text-[var(--text-primary)]">
                <span className="block text-[0.46em] font-semibold leading-tight tracking-[-0.035em] text-[var(--text-secondary)]">Welcome to</span>
                <span className="block bg-gradient-to-r from-[var(--primary)] via-[var(--text-primary)] to-[var(--accent-gold)] bg-clip-text pb-2 text-transparent">FinPilot<span className="text-[var(--accent-gold)]">.</span></span>
              </h1>

              <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Your money, in focus.
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                Track everyday spending, stay ahead of bills and make clearer plans for what comes next—without connecting your bank account.
              </p>

              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)]">
                From monthly bills to the ₹20 tea you bought on the way home.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? "/app/overview" : "/signup"}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-contrast)] shadow-sm transition-colors hover:bg-[var(--primary-hover)]"
                >
                  {user ? "Open dashboard" : "Start with FinPilot"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  See how it works
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1" aria-label="Quick money actions">
                <span className="w-full text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Quick actions</span>
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openQuickAdd("income")}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)] px-3.5 text-sm font-semibold text-[var(--success)] transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--success)]/40"
                    >
                      <ArrowDownLeft className="h-4 w-4" />
                      Add money received
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuickAdd("expense")}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 text-sm font-semibold text-[var(--danger)] transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)]/40"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                      Add expense
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/signup"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)] px-3.5 text-sm font-semibold text-[var(--success)] transition-colors hover:brightness-95"
                    >
                      <ArrowDownLeft className="h-4 w-4" />
                      Add money received
                    </Link>
                    <Link
                      to="/signup"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 text-sm font-semibold text-[var(--danger)] transition-colors hover:brightness-95"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                      Add expense
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-[28px] border border-[var(--hero-border)] bg-[image:var(--hero-bg)] p-8 text-center lg:col-span-6">
              <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[var(--hero-glow)] blur-2xl"/>
              <div className="absolute -bottom-16 -left-10 h-64 w-64 rounded-full bg-[var(--hero-glow)] blur-2xl"/>
              <div className="fp-hero-currency-stage relative grid h-56 w-56 place-items-center rounded-full bg-[var(--hero-glow)]">
                <BrandMark size={136}/>
                <span className="fp-hero-note fp-hero-note-one" aria-hidden="true">₹100</span>
                <span className="fp-hero-note fp-hero-note-two" aria-hidden="true">₹500</span>
                <span className="fp-hero-coin fp-hero-coin-one" aria-hidden="true">₹5</span>
                <span className="fp-hero-coin fp-hero-coin-two" aria-hidden="true">₹10</span>
              </div>
              <h2 className="relative mt-5 text-xl font-semibold text-[var(--hero-text)]">A clearer picture of your money</h2>
              <p className="relative mt-2 max-w-sm text-sm leading-relaxed text-[var(--hero-muted)]">Track what comes in, what goes out and what you want to save—without connecting your bank account.</p>
            </div>
          </div>
        </section>

        <AskFinPilotSection />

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
              className="fp-landing-cash-card grid items-center gap-8 border-[var(--border-strong)] bg-[var(--surface)] lg:grid-cols-12"
            >
              <div className="fp-landing-note-border" aria-hidden="true">
                <span>₹</span><span>₹</span><span>₹</span><span>₹</span><span>₹</span><span>₹</span><span>₹</span>
              </div>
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
                <Link to="/preview" className="block pt-1">
                  <Button variant="primary" className="w-full">
                    Start tracking your everyday spending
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
                  Your financial records are saved to your private FinPilot account.
                  Access is protected by account-level database permissions.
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
      <footer className="relative z-10 border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BrandMark size={24} />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                FinPilot
              </span>
              
            </div>
            <p className="mt-2 max-w-md text-xs text-[var(--text-secondary)]">
              Understand your money. Plan it better. Save smarter. Everyday
              budgeting and commitment tracking—not investment advice.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-medium text-[var(--text-secondary)]">
            <Link to="/signup" className="hover:text-[var(--text-primary)]">
              Get started
            </Link>
            <Link to="/signup" className="hover:text-[var(--text-primary)]">
              Add expense
            </Link>
            <Link to="/preview" className="hover:text-[var(--text-primary)]">
              Explore demo
            </Link>
            <Link to="/login" className="hover:text-[var(--text-primary)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
      {user ? <QuickEntryModal /> : null}
    </div>
  );
}
