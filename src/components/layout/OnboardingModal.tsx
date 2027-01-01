import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Compass, PlusCircle, Sparkles } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

const TOUR_STEPS = [
  {
    title: "1. Record any expense in seconds",
    description:
      "Bought a ₹20 tea or took an ₹80 auto? Tap Add expense anywhere. Cash entries need no receipt or shop name.",
  },
  {
    title: "2. Keep track of bills before they surprise you",
    description:
      "Commitments tracks recurring bills like rent, electricity, or internet—and Reconciliation shows when a bill amount changed.",
  },
  {
    title: "3. Simple budgets and honest demo mode",
    description:
      "You are exploring synthetic demo data right now. Everything runs locally in your browser with no bank login required.",
  },
];

export function OnboardingModal() {
  const {
    onboardingOpen,
    setOnboardingOpen,
    updatePreferences,
    preferences,
    openQuickAdd,
    resetDemoDataset,
  } = useFinPilot();
  const navigate = useNavigate();
  const [showTour, setShowTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const finishAndClose = () => {
    updatePreferences({ onboardingCompleted: true });
    setOnboardingOpen(false);
    setShowTour(false);
    setTourStep(0);
  };

  return (
    <Modal
      open={onboardingOpen}
      onClose={finishAndClose}
      title={showTour ? "Quick FinPilot tour" : "Welcome to FinPilot"}
      subtitle={
        showTour
          ? `Step ${tourStep + 1} of ${TOUR_STEPS.length}`
          : "Your everyday money, finally in one clear place."
      }
    >
      {!showTour ? (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            No bank login, salary setup, or accounting jargon required. Pick how
            you would like to begin:
          </p>

          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => {
                resetDemoDataset();
                finishAndClose();
                navigate("/app/overview");
              }}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-4 text-left transition-colors hover:border-[var(--primary)] cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Explore sample dashboard
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  See realistic Indian expenses, bills, budgets, and savings goals.
                </p>
              </div>
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
            </button>

            <button
              type="button"
              onClick={() => {
                finishAndClose();
                openQuickAdd("expense");
              }}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-4 text-left transition-colors hover:border-[var(--primary)] cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Add your first expense
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Try logging a ₹35 snack or ₹80 auto ride with no receipt.
                </p>
              </div>
              <PlusCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setTourStep(0);
                setShowTour(true);
              }}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-4 text-left transition-colors hover:border-[var(--primary)] cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Learn what FinPilot does
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  30-second overview of expenses, bills, and payment matching.
                </p>
              </div>
              <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[var(--info)]" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/50 px-3.5 py-2.5">
            <span className="text-xs text-[var(--text-secondary)]">
              Appearance: <strong className="text-[var(--text-primary)]">{preferences.theme === "dark" ? "Dark" : "Light"}</strong> · Currency: <strong className="text-[var(--text-primary)]">INR (₹)</strong>
            </span>
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  theme: preferences.theme === "dark" ? "light" : "dark",
                })
              }
              className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              Switch theme
            </button>
          </div>

          <div className="flex justify-end">
            <Button variant="ghost" onClick={finishAndClose}>
              Skip for now
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--primary)]">
              <CheckCircle2 className="h-4 w-4" />
              FinPilot Basics
            </div>
            <h3 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
              {TOUR_STEPS[tourStep]?.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {TOUR_STEPS[tourStep]?.description}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={finishAndClose}>
              Skip tour
            </Button>
            <div className="flex items-center gap-2">
              {tourStep > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                >
                  Back
                </Button>
              )}
              {tourStep < TOUR_STEPS.length - 1 ? (
                <Button
                  variant="primary"
                  onClick={() =>
                    setTourStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))
                  }
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button variant="primary" onClick={finishAndClose}>
                  Done, start exploring
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
