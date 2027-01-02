import { useState } from "react";
import { ChevronDown, ChevronUp, Paperclip, ReceiptText, Sparkles } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { getTodayIsoDate } from "../../lib/dates";
import { formatMoney, parseRupeesToPaise } from "../../lib/formatters";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  incomeEntrySchema,
  manualExpenseSchema,
} from "../../lib/validation";
import type { PaymentMethod, TransactionType } from "../../types/finance";
import { useToast } from "../feedback/ToastContext";
import { Button } from "../ui/Button";
import { ProgressBar } from "../ui/ProgressBar";
import { Field, SelectField, TextareaField } from "../ui/Field";
import { Modal } from "../ui/Modal";

const QUICK_PRESETS: Array<{ label: string; category: string }> = [
  { label: "Food", category: "Food and drinks" },
  { label: "Transport", category: "Transport" },
  { label: "Groceries", category: "Groceries" },
  { label: "Other", category: "Other" },
];

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "other", label: "Other" },
];

export function QuickEntryModal() {
  const { quickAdd, closeQuickAdd } = useFinPilot();
  if (!quickAdd.open) return null;

  return (
    <QuickEntryDialogContent
      key={`${quickAdd.defaultTab}-${quickAdd.presetCategory ?? "default"}`}
      defaultTab={quickAdd.defaultTab}
      presetCategory={quickAdd.presetCategory}
      onClose={closeQuickAdd}
    />
  );
}

function QuickEntryDialogContent({
  defaultTab,
  presetCategory,
  onClose,
}: {
  defaultTab: TransactionType;
  presetCategory?: string;
  onClose: () => void;
}) {
  const { addTransaction, setActiveMonth, uploadReceipt } = useFinPilot();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<TransactionType>(defaultTab);
  const [amountText, setAmountText] = useState("");
  const [category, setCategory] = useState<string>(
    defaultTab === "expense" ? presetCategory ?? "Food and drinks" : "Salary"
  );
  const [date, setDate] = useState<string>(() => getTodayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    defaultTab === "expense" ? "cash" : "upi"
  );
  const [description, setDescription] = useState("");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [loanRecipient, setLoanRecipient] = useState("");
  const [loanRepaymentExpectation, setLoanRepaymentExpectation] = useState<"unknown" | "expected" | "not_expected">("unknown");
  const [loanExpectedRepaymentDate, setLoanExpectedRepaymentDate] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [receiptUploadProgress, setReceiptUploadProgress] = useState<number | null>(null);
  const [saveStage, setSaveStage] = useState<"uploading" | "saving" | null>(null);
  const [showOptional, setShowOptional] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleTabChange = (nextTab: TransactionType) => {
    setTab(nextTab);
    setErrors({});
    if (nextTab === "expense") {
      setCategory("Food and drinks");
      setPaymentMethod("cash");
    } else {
      setCategory("Salary");
      setPaymentMethod("upi");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrors({});
    try {

    if (tab === "expense") {
      const parsed = manualExpenseSchema.safeParse({
        amountText,
        category,
        date,
        paymentMethod,
        description: description || undefined,
        merchant: merchant || undefined,
        note: note || undefined,
        ...(category === "Loans" ? { loanRecipient, loanRepaymentExpectation, loanExpectedRepaymentDate } : {}),
      });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "form");
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
        setErrors(nextErrors);
        return;
      }

      const amountMinor = parseRupeesToPaise(parsed.data.amountText);
      if (amountMinor === null) {
        setErrors({ amountText: "Enter a valid positive amount." });
        return;
      }

      const fallbackDescription =
        parsed.data.description ||
        parsed.data.merchant ||
        `${parsed.data.category} (${
          PAYMENT_OPTIONS.find((p) => p.value === parsed.data.paymentMethod)
            ?.label ?? "Cash"
        })`;

      let receiptPath: string | undefined;
      let receiptFailed = false;
      if (receiptFile) {
        setSaveStage("uploading");
        setReceiptUploadProgress(0);
        try {
          receiptPath = await uploadReceipt(receiptFile, setReceiptUploadProgress);
        } catch (error) {
          receiptFailed = true;
          pushToast({
            tone: "warning",
            title: "Receipt upload failed",
            description: `${error instanceof Error ? error.message : "The receipt could not be uploaded."} Your expense can still be saved without it.`,
          });
        }
      }
      const hasReceipt = Boolean(receiptPath);
      setSaveStage("saving");
      await addTransaction({
        type: "expense",
        amountMinor,
        currency: "INR",
        description: fallbackDescription,
        merchant: parsed.data.merchant,
        category: parsed.data.category,
        date: parsed.data.date,
        paymentMethod: parsed.data.paymentMethod,
        source: hasReceipt ? "receipt" : "manual",
        verificationStatus: hasReceipt ? "receipt_supported" : "user_entered",
        hasReceipt,
        receiptFileName: receiptPath ? receiptFile?.name : undefined,
        receiptPath,
        note: parsed.data.note,
        ...(parsed.data.category === "Loans" ? {
          loanRecipient: parsed.data.loanRecipient,
          loanRepaymentExpectation: parsed.data.loanRepaymentExpectation ?? "unknown",
          ...(parsed.data.loanRepaymentExpectation === "expected" && parsed.data.loanExpectedRepaymentDate
            ? { loanExpectedRepaymentDate: parsed.data.loanExpectedRepaymentDate }
            : {}),
        } : {}),
      });


      setActiveMonth(parsed.data.date.slice(0, 7));
      onClose();
      pushToast({
        tone: "success",
        title: `Expense saved: ${formatMoney(amountMinor)}`,
        description: receiptFailed
          ? `${fallbackDescription} saved without the optional receipt.`
          : hasReceipt
            ? `${fallbackDescription} and its receipt were saved to your account.`
            : `${fallbackDescription} added to ${parsed.data.category} (Manual entry).`,
      });
      return;
    }

    const parsedIncome = incomeEntrySchema.safeParse({
      amountText,
      category,
      date,
      paymentMethod,
      description: description || undefined,
      note: note || undefined,
    });
    if (!parsedIncome.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsedIncome.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    const amountMinor = parseRupeesToPaise(parsedIncome.data.amountText);
    if (amountMinor === null) {
      setErrors({ amountText: "Enter a valid positive amount." });
      return;
    }

    const fallbackDescription =
      parsedIncome.data.description || `${parsedIncome.data.category} received`;

    setSaveStage("saving");
    await addTransaction({
      type: "income",
      amountMinor,
      currency: "INR",
      description: fallbackDescription,
      category: parsedIncome.data.category,
      date: parsedIncome.data.date,
      paymentMethod: parsedIncome.data.paymentMethod,
      source: "manual",
      verificationStatus: "user_entered",
      hasReceipt: false,
      note: parsedIncome.data.note,
    });

    setActiveMonth(parsedIncome.data.date.slice(0, 7));
    onClose();
    pushToast({
      tone: "success",
      title: `Money received saved: ${formatMoney(amountMinor)}`,
      description: `${fallbackDescription} recorded separately from expenses.`,
    });
    } catch (error) {
      const message = error instanceof Error ? error.message : "FinPilot could not save this entry. Please try again.";
      setErrors((current) => ({ ...current, form: message }));
      pushToast({ tone: "error", title: "Entry not saved", description: message });
    } finally {
      setIsSaving(false);
      setSaveStage(null);
      setReceiptUploadProgress(null);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={tab === "expense" ? "Add expense" : "Add money received"}
      subtitle={
        tab === "expense"
          ? "Record cash or digital spending in a few seconds."
          : "Record salary, freelance pay, allowance, or refunds."
      }
    >
      <div
        role="tablist"
        aria-label="Entry type"
        className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "expense"}
          onClick={() => handleTabChange("expense")}
          className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "expense"
              ? "bg-[var(--surface-raised)] text-[var(--text-primary)] shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          Money out (Expense)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "income"}
          onClick={() => handleTabChange("income")}
          className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "income"
              ? "bg-[var(--surface-raised)] text-[var(--text-primary)] shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          Money in (Received)
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {tab === "expense" && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
            <ReceiptText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span>
              <strong>No receipt? No problem.</strong> You can save this expense
              without one.
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-4">
          <label
            htmlFor="quick-entry-amount"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Amount (₹ INR)
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-2xl font-semibold text-[var(--text-muted)]">
              ₹
            </span>
            <input
              id="quick-entry-amount"
              type="text"
              inputMode="decimal"
              autoFocus
              placeholder={tab === "expense" ? "35" : "5000"}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              aria-invalid={Boolean(errors.amountText)}
              className="w-full bg-transparent text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums placeholder:text-[var(--text-muted)]/50 focus:outline-none"
            />
          </div>
          {errors.form && (
            <p role="alert" className="mb-2 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{errors.form}</p>
          )}
          {receiptUploadProgress !== null && saveStage === "uploading" && (
            <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--text-primary)]">Uploading your receipt</span>
                <span className="tabular-nums text-[var(--text-secondary)]">{receiptUploadProgress}%</span>
              </div>
              <ProgressBar value={receiptUploadProgress} label="Receipt upload progress"/>
            </div>
          )}
          {saveStage === "saving" && (
            <p role="status" className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]"/>
              Saving this entry to your account…
            </p>
          )}
          {errors.amountText && (
            <p role="alert" className="mt-1.5 text-xs text-[var(--danger)]">
              {errors.amountText}
            </p>
          )}
        </div>

        {tab === "expense" && (
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
              Quick category shortcuts
            </span>
            <div className="flex flex-wrap gap-2">
              {QUICK_PRESETS.map((preset) => {
                const active = category === preset.category;
                return (
                  <button
                    key={preset.category}
                    type="button"
                    onClick={() => setCategory(preset.category)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]"
                        : "border-[var(--border-strong)] bg-[var(--surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label={tab === "expense" ? "Category" : "Source / category"}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            error={errors.category}
          >
            {(tab === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              )
            )}
          </SelectField>

          <SelectField
            label="Payment method"
            value={paymentMethod}
            onChange={(e) =>
              setPaymentMethod(e.target.value as PaymentMethod)
            }
            error={errors.paymentMethod}
          >
            {PAYMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectField>
        </div>

        {tab === "expense" && category === "Loans" && (
          <section className="space-y-3 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)]/40 p-3.5">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Loan details</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Track who received the money and any repayment expectation.</p>
            </div>
            <Field label="Given to" placeholder="Person's name (e.g. Aman)" value={loanRecipient} onChange={(e) => setLoanRecipient(e.target.value)} error={errors.loanRecipient} />
            <SelectField label="Repayment expectation" value={loanRepaymentExpectation} onChange={(e) => setLoanRepaymentExpectation(e.target.value as "unknown" | "expected" | "not_expected")}>
              <option value="unknown">Not sure (default)</option>
              <option value="expected">Expecting repayment</option>
              <option value="not_expected">No repayment expected</option>
            </SelectField>
            {loanRepaymentExpectation === "expected" && <Field label="Expected repayment date" type="date" optional value={loanExpectedRepaymentDate} onChange={(e) => setLoanExpectedRepaymentDate(e.target.value)} /> }
          </section>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={errors.date}
          />
          <Field
            label="Short label"
            optional
            placeholder={
              tab === "expense" ? "e.g., Tea, Auto ride" : "e.g., Stipend"
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={errors.description}
          />
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/60">
          <button
            type="button"
            onClick={() => setShowOptional((v) => !v)}
            aria-expanded={showOptional}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span>
              Add optional details (merchant, note{tab === "expense" ? ", receipt" : ""})
            </span>
            {showOptional ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showOptional && (
            <div className="space-y-3 border-t border-[var(--border)] p-3.5">
              {tab === "expense" && (
                <Field
                  label="Merchant or shop name"
                  optional
                  placeholder="Leave blank if unknown"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  error={errors.merchant}
                />
              )}

              <TextareaField
                label="Note"
                optional
                placeholder="Any extra reminder for yourself"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                error={errors.note}
              />

              {tab === "expense" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Receipt or bill file
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Optional · Stored privately with this expense
                    </span>
                  </div>
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)]">
                    <span className="flex items-center gap-2 truncate">
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                      {receiptFile ? receiptFile.name : "Choose a photo or PDF (optional)"}
                    </span>
                    {receiptFile && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.preventDefault();
                          setReceiptFile(null);
                        }}
                        className="text-[11px] font-medium text-[var(--danger)] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                      className="sr-only"
                      onChange={(e) =>
                        setReceiptFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSaving && saveStage === "saving"}
            loadingLabel="Saving…"
            disabled={isSaving}
          >
            {isSaving && saveStage === "uploading" ? "Uploading receipt…" : tab === "expense" ? "Save expense" : "Save money received"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
