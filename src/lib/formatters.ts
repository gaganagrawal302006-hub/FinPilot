import type {
  CommitmentFrequency,
  CommitmentStatus,
  PaymentMethod,
  ReconciliationStatus,
  TransactionSource,
  VerificationStatus,
} from "../types/finance";

export interface FormatMoneyOptions {
  showDecimals?: boolean;
  compact?: boolean;
  signed?: boolean;
}

/**
 * Formats integer paise into Indian Rupee display (en-IN).
 * Example: 12500000 -> ₹1,25,000.00, 3500 -> ₹35
 */
export function formatMoney(
  amountMinor: number,
  options: FormatMoneyOptions = {}
): string {
  const { showDecimals = false, compact = false, signed = false } = options;
  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(Math.round(amountMinor));
  const majorValue = absMinor / 100;

  const hasFractionalPaise = absMinor % 100 !== 0;
  const fractionDigits = showDecimals || hasFractionalPaise ? 2 : 0;

  const formatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: compact ? 0 : fractionDigits,
    maximumFractionDigits: compact ? 1 : 2,
    notation: compact && majorValue >= 100000 ? "compact" : "standard",
  });

  const formatted = formatter.format(majorValue);
  if (isNegative) {
    return `-${formatted}`;
  }
  if (signed && absMinor > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

/**
 * Safely parses a user-entered INR string (e.g. "35", "1,250.50") into integer paise
 * without floating-point drift. Returns null if invalid or non-positive.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[\s,₹]/g, "").trim();
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const [rupeePart, paisePart = ""] = cleaned.split(".");
  const rupees = Number.parseInt(rupeePart ?? "0", 10);
  const paisePadded = (paisePart + "00").slice(0, 2);
  const paise = Number.parseInt(paisePadded, 10);
  const total = rupees * 100 + paise;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

export function formatPaiseForInput(amountMinor: number): string {
  const abs = Math.abs(Math.round(amountMinor));
  const rupees = Math.floor(abs / 100);
  const paise = abs % 100;
  return paise === 0 ? String(rupees) : `${rupees}.${String(paise).padStart(2, "0")}`;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank_transfer: "Bank transfer",
  other: "Other",
};

export const SOURCE_LABELS: Record<TransactionSource, string> = {
  manual: "Manual entry",
  statement: "Statement import",
  receipt: "Receipt supported",
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  user_entered: "User entered",
  statement_imported: "Statement imported",
  receipt_supported: "Receipt supported",
};

export const COMMITMENT_FREQUENCY_LABELS: Record<CommitmentFrequency, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Custom",
};

export const COMMITMENT_STATUS_LABELS: Record<CommitmentStatus, string> = {
  active: "Active",
  paused: "Paused",
  cancelled: "Cancelled",
};

export const RECONCILIATION_STATUS_LABELS: Record<ReconciliationStatus, string> = {
  matched: "Matched",
  amount_changed: "Amount changed",
  needs_review: "Needs review",
  evidence_missing: "Evidence missing",
  possible_duplicate: "Possible duplicate",
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
