export type TransactionType = "expense" | "income";

export type PaymentMethod =
  | "cash"
  | "upi"
  | "card"
  | "bank_transfer"
  | "other";

export type TransactionSource =
  | "manual"
  | "statement"
  | "receipt";

export type VerificationStatus =
  | "user_entered"
  | "statement_imported"
  | "receipt_supported";

export type LoanRepaymentExpectation = "unknown" | "expected" | "not_expected";

export type ExpenseCategory =
  | "Food and drinks"
  | "Groceries"
  | "Transport"
  | "Shopping"
  | "Household"
  | "Bills and utilities"
  | "Health"
  | "Education"
  | "Entertainment"
  | "Movies & events"
  | "Subscriptions"
  | "Personal care"
  | "Housing"
  | "Loans"
  | "Other";

export type IncomeCategory =
  | "Salary"
  | "Freelance"
  | "Allowance"
  | "Business"
  | "Refund"
  | "Gift"
  | "Loan repayments"
  | "Other income";

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Integer minor units (paise for INR). ₹35 = 3500. */
  amountMinor: number;
  currency: "INR";
  description: string;
  merchant?: string;
  category: string;
  /** ISO YYYY-MM-DD */
  date: string;
  paymentMethod: PaymentMethod;
  source: TransactionSource;
  verificationStatus: VerificationStatus;
  hasReceipt: boolean;
  receiptFileName?: string;
  receiptPath?: string;
  note?: string;
  possibleDuplicate?: boolean;
  /** Counterparty for a loan recorded in the Loans expense category. */
  loanRecipient?: string;
  /** Defaults to unknown; an expected repayment date is optional. */
  loanRepaymentExpectation?: LoanRepaymentExpectation;
  loanExpectedRepaymentDate?: string;
  /** Set only on a loan-repayment inflow to link it to the original loan expense. */
  relatedLoanTransactionId?: string;
}

export type CommitmentKind = "bill" | "subscription" | "other";
export type CommitmentFrequency = "weekly" | "monthly" | "quarterly" | "yearly" | "custom";
export type CommitmentStatus = "active" | "paused" | "cancelled";
export type AmountMode = "fixed" | "variable";

export interface CommitmentHistoryEntry {
  id: string;
  date: string;
  billedMinor: number;
  status: "paid" | "recorded" | "changed";
  /** Existing transaction confirmed as the payment evidence for this entry. */
  transactionId?: string;
  /** True when the linked payment differs from the expected commitment amount. */
  amountChanged?: boolean;
  note?: string;
}

export interface Commitment {
  id: string;
  name: string;
  kind: CommitmentKind;
  category: ExpenseCategory;
  expectedAmountMinor: number;
  amountMode: AmountMode;
  frequency: CommitmentFrequency;
  customFrequencyLabel?: string;
  nextDueDate: string;
  status: CommitmentStatus;
  merchant?: string;
  note?: string;
  history: CommitmentHistoryEntry[];
}

export type ReconciliationStatus =
  | "matched"
  | "amount_changed"
  | "needs_review"
  | "evidence_missing"
  | "possible_duplicate";

export interface ReconciliationItem {
  id: string;
  commitmentId?: string;
  title: string;
  category: string;
  monthKey: string;
  expectedMinor: number;
  billedMinor: number | null;
  paidMinor: number | null;
  matchedTransactionId?: string;
  status: ReconciliationStatus;
  whatChanged: string;
  whatYouCanDo: string;
  evidenceSummary: string;
  resolved?: boolean;
}

export interface Budget {
  id: string;
  category: string;
  limitMinor: number;
  monthKey: string;
}

export type GoalStatus = "active" | "archived";

export interface SavingsGoal {
  id: string;
  name: string;
  targetMinor: number;
  currentMinor: number;
  targetDate: string;
  status: GoalStatus;
  note?: string;
}

export interface DocumentAttachment {
  id: string;
  name: string;
  fileType: string;
  sizeBytes: number;
  kind: "statement" | "bill_or_receipt";
  selectedDate: string;
  category?: string;
  relatedTransactionId?: string;
  previewNote: string;
}

export interface SpendingInsight {
  id: string;
  title: string;
  whatHappened: string;
  whyItMatters: string;
  whatToDo: string;
  basis: string;
  tone: "info" | "warning" | "success";
  actionLabel?: string;
  actionRoute?: string;
}

export type ThemeMode = "dark" | "light";
export type DateFormatPreference = "dd_mmm_yyyy" | "dd_mm_yyyy" | "yyyy_mm_dd";

export interface AppPreferences {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  currency: "INR";
  locale: "en-IN";
  dateFormat: DateFormatPreference;
  notificationsBills: boolean;
  notificationsBudgets: boolean;
  showPipOnAppPages: boolean;
  pipDisplayName: string;
  onboardingCompleted: boolean;
  profileName: string;
  profileEmail: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  route: string;
  read: boolean;
  tone: "info" | "warning" | "success";
}


export interface FinancialPlanningProfile {
  availableBalanceMinor: number | null;
  balanceAsOfDate: string | null;
  minimumReserveMinor: number;
  salaryPaydayDay: number | null;
  expectedSalaryMinor: number | null;
}
