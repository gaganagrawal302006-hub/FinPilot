import { z } from "zod";
import { parseRupeesToPaise } from "./formatters";

export const EXPENSE_CATEGORIES = [
  "Food and drinks",
  "Groceries",
  "Transport",
  "Shopping",
  "Household",
  "Bills and utilities",
  "Health",
  "Education",
  "Entertainment",
  "Movies & events",
  "Subscriptions",
  "Personal care",
  "Housing",
  "Loans",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Allowance",
  "Business",
  "Refund",
  "Gift",
  "Loan repayments",
  "Other income",
] as const;

export const PAYMENT_METHOD_ENUM = z.enum([
  "cash",
  "upi",
  "card",
  "bank_transfer",
  "other",
]);

export const manualExpenseSchema = z.object({
  amountText: z
    .string()
    .trim()
    .min(1, "Please enter an amount.")
    .refine((val) => parseRupeesToPaise(val) !== null, {
      message: "Enter a valid positive amount (for example 35 or 120.50).",
    }),
  category: z.string().trim().min(1, "Please choose a category."),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a valid date."),
  paymentMethod: PAYMENT_METHOD_ENUM,
  description: z.string().trim().max(120, "Keep description under 120 characters.").optional(),
  merchant: z.string().trim().max(80, "Keep merchant name under 80 characters.").optional(),
  note: z.string().trim().max(240, "Keep note under 240 characters.").optional(),
  loanRecipient: z.string().trim().min(2, "Enter who received the loan.").max(80).optional(),
  loanRepaymentExpectation: z.enum(["unknown", "expected", "not_expected"]).optional(),
  loanExpectedRepaymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid expected repayment date.").optional().or(z.literal("")),
}).superRefine((value, context) => {
  if (value.category === "Loans" && !value.loanRecipient?.trim()) {
    context.addIssue({ code: "custom", path: ["loanRecipient"], message: "Enter who received the loan." });
  }
});

export const incomeEntrySchema = z.object({
  amountText: z
    .string()
    .trim()
    .min(1, "Please enter an amount.")
    .refine((val) => parseRupeesToPaise(val) !== null, {
      message: "Enter a valid positive amount.",
    }),
  category: z.string().trim().min(1, "Please choose a source or category."),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a valid date."),
  paymentMethod: PAYMENT_METHOD_ENUM,
  description: z.string().trim().max(120, "Keep description under 120 characters.").optional(),
  note: z.string().trim().max(240, "Keep note under 240 characters.").optional(),
});

export const commitmentSchema = z.object({
  name: z.string().trim().min(2, "Enter a name for this commitment.").max(80),
  kind: z.enum(["bill", "subscription", "other"]),
  category: z.enum(EXPENSE_CATEGORIES),
  amountText: z
    .string()
    .trim()
    .min(1, "Enter an expected amount.")
    .refine((val) => parseRupeesToPaise(val) !== null, {
      message: "Enter a valid positive amount.",
    }),
  amountMode: z.enum(["fixed", "variable"]),
  frequency: z.enum(["weekly", "monthly", "quarterly", "yearly", "custom"]),
  customFrequencyLabel: z.string().trim().max(40).optional(),
  nextDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid due date."),
  merchant: z.string().trim().max(80).optional(),
  note: z.string().trim().max(240).optional(),
});

export const budgetSchema = z.object({
  category: z.string().trim().min(1, "Choose a category."),
  amountText: z
    .string()
    .trim()
    .min(1, "Enter a monthly limit.")
    .refine((val) => parseRupeesToPaise(val) !== null, {
      message: "Enter a valid positive limit.",
    }),
});

export const goalSchema = z.object({
  name: z.string().trim().min(2, "Give your goal a short name.").max(80),
  targetText: z
    .string()
    .trim()
    .min(1, "Enter a target amount.")
    .refine((val) => parseRupeesToPaise(val) !== null, {
      message: "Enter a valid positive target amount.",
    }),
  currentText: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val || val === "0" || val === "0.00") return true;
        return parseRupeesToPaise(val) !== null;
      },
      { message: "Enter 0 or a valid positive saved amount." }
    ),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a target date."),
  note: z.string().trim().max(200).optional(),
});
