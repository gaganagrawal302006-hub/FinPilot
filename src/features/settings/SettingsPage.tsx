import { Moon, RotateCcw, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SelectField } from "../../components/ui/Field";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { EXPENSE_CATEGORIES } from "../../lib/validation";
import type { DateFormatPreference } from "../../types/finance";

export function SettingsPage() {
  const {
    preferences,
    updatePreferences,
    resetDemoDataset,
    clearForFreshStart,
  } = useFinPilot();
  const { pushToast } = useToast();

  return (
    <div className="space-y-6 max-w-4xl">
      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Settings & preferences
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Customize how FinPilot looks and formats dates. Financial demo records
          remain in browser memory only.
        </p>
      </section>

      {/* Profile Preview */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Profile preview
          </h3>
          <StatusBadge tone="amber">Demo profile</StatusBadge>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
            <span className="text-xs text-[var(--text-muted)]">Display name</span>
            <p className="mt-0.5 font-medium text-[var(--text-primary)]">
              {preferences.profileName}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
            <span className="text-xs text-[var(--text-muted)]">Account sync</span>
            <p className="mt-0.5 font-medium text-[var(--text-primary)]">
              Not connected (local browser session)
            </p>
          </div>
        </div>
      </Card>

      {/* Appearance & Formatting */}
      <Card className="space-y-4">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Appearance, currency & dates
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Theme
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Switch between calm dark and light mode.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={preferences.theme === "dark" ? "primary" : "secondary"}
              size="sm"
              onClick={() => updatePreferences({ theme: "dark" })}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </Button>
            <Button
              variant={preferences.theme === "light" ? "primary" : "secondary"}
              size="sm"
              onClick={() => updatePreferences({ theme: "light" })}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Currency & number formatting
            </span>
            <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
              INR (₹) — Indian numbering (en-IN)
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
              Example: ₹1,25,000.00
            </p>
          </div>

          <SelectField
            label="Date format"
            value={preferences.dateFormat}
            onChange={(e) =>
              updatePreferences({
                dateFormat: e.target.value as DateFormatPreference,
              })
            }
          >
            <option value="dd_mmm_yyyy">01 Jan 2027 (Recommended)</option>
            <option value="dd_mm_yyyy">01/01/2027 (DD/MM/YYYY)</option>
            <option value="yyyy_mm_dd">2027-01-01 (YYYY-MM-DD)</option>
          </SelectField>
        </div>
      </Card>

      {/* Expense Categories */}
      <Card className="space-y-3">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Everyday expense categories
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Categories available when logging expenses or setting monthly budgets:
        </p>
        <div className="flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((cat) => (
            <span
              key={cat}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              {cat}
            </span>
          ))}
        </div>
      </Card>

      {/* Notifications */}
      <Card className="space-y-3">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Notifications (Demo preview)
        </h3>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Upcoming bill & price-change alerts
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Highlight when an invoice is higher than expected.
            </p>
          </div>
          <input
            type="checkbox"
            checked={preferences.notificationsBills}
            onChange={(e) =>
              updatePreferences({ notificationsBills: e.target.checked })
            }
            className="h-4 w-4 accent-[var(--primary)]"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Budget threshold reminders
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Friendly nudge when a category reaches 80% of its monthly limit.
            </p>
          </div>
          <input
            type="checkbox"
            checked={preferences.notificationsBudgets}
            onChange={(e) =>
              updatePreferences({ notificationsBudgets: e.target.checked })
            }
            className="h-4 w-4 accent-[var(--primary)]"
          />
        </label>
      </Card>

      {/* Privacy & Demo Data Controls */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Privacy & demo session controls
          </h3>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          FinPilot never asks for bank passwords, OTPs, UPI PINs, or card CVVs.
          In this frontend milestone, financial records stay in browser memory
          only and are never stored in localStorage or uploaded to a server.
        </p>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              resetDemoDataset();
              pushToast({
                tone: "success",
                title: "Sample demo data restored",
              });
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample demo data
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              clearForFreshStart();
              pushToast({
                tone: "info",
                title: "Cleared demo entries",
                description:
                  "You can now test empty states or add your own expenses from scratch.",
              });
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear to empty state
          </Button>
        </div>
      </Card>

      {/* About */}
      <Card className="space-y-1.5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          About FinPilot
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Understand your money. Plan it better. Save smarter. Built for
          everyday budgeting and commitment clarity—not investment advice.
        </p>
      </Card>
    </div>
  );
}
