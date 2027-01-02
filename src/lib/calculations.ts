import type {
  Budget,
  Commitment,
  ReconciliationItem,
  SpendingInsight,
  Transaction,
} from "../types/finance";
import { getMonthKey, shiftMonthKey } from "./dates";
import { formatMoney } from "./formatters";
import { normaliseExpenseCategory } from "./categories";

export interface MonthlySummary {
  monthKey: string;
  spentMinor: number;
  receivedMinor: number;
  loanRepaymentsMinor: number;
  cashSpentMinor: number;
  digitalSpentMinor: number;
  budgetTotalMinor: number;
  /** Budget allocation minus expenses. Never represents bank balance. */
  budgetRemainingMinor: number;
  hasBudgets: boolean;
  upcomingBillsTotalMinor: number;
  upcomingBillsCount: number;
  expenseCount: number;
  incomeCount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  amountMinor: number;
  sharePercent: number;
  count: number;
}

export interface BudgetUsageItem {
  budget: Budget;
  spentMinor: number;
  remainingMinor: number;
  percentUsed: number;
  status: "on_track" | "approaching" | "over";
}

export interface TrendPoint {
  monthKey: string;
  spentMinor: number;
  receivedMinor: number;
}

export function filterTransactionsByMonth(
  transactions: readonly Transaction[],
  monthKey: string
): Transaction[] {
  return transactions.filter((tx) => getMonthKey(tx.date) === monthKey);
}

export function calculateTransactionTotals(transactions: readonly Transaction[]) {
  let spentMinor = 0;
  let receivedMinor = 0;
  let loanRepaymentsMinor = 0;
  let cashSpentMinor = 0;
  let digitalSpentMinor = 0;
  let expenseCount = 0;
  let incomeCount = 0;

  for (const tx of transactions) {
    if (tx.type === "expense") {
      spentMinor += tx.amountMinor;
      expenseCount += 1;
      if (tx.paymentMethod === "cash") {
        cashSpentMinor += tx.amountMinor;
      } else {
        digitalSpentMinor += tx.amountMinor;
      }
    } else if (tx.relatedLoanTransactionId || tx.category === "Loan repayments") {
      loanRepaymentsMinor += tx.amountMinor;
    } else {
      receivedMinor += tx.amountMinor;
      incomeCount += 1;
    }
  }

  return {
    spentMinor,
    receivedMinor,
    loanRepaymentsMinor,
    cashSpentMinor,
    digitalSpentMinor,
    expenseCount,
    incomeCount,
  };
}

export function calculateMonthlySummary(
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  commitments: readonly Commitment[],
  monthKey: string
): MonthlySummary {
  const monthTxs = filterTransactionsByMonth(transactions, monthKey);
  const totals = calculateTransactionTotals(monthTxs);
  const monthBudgets = budgets.filter((b) => b.monthKey === monthKey);
  const budgetTotalMinor = monthBudgets.reduce((acc, b) => acc + b.limitMinor, 0);

  const activeCommitments = commitments.filter((c) => c.status === "active");
  const upcomingBillsTotalMinor = activeCommitments.reduce(
    (acc, c) => acc + c.expectedAmountMinor,
    0
  );

  return {
    monthKey,
    ...totals,
    budgetTotalMinor,
    budgetRemainingMinor: budgetTotalMinor - totals.spentMinor,
    hasBudgets: monthBudgets.length > 0,
    upcomingBillsTotalMinor,
    upcomingBillsCount: activeCommitments.length,
  };
}

export function calculateCategoryBreakdown(
  transactions: readonly Transaction[],
  monthKey?: string
): CategoryBreakdownItem[] {
  const scoped = monthKey
    ? filterTransactionsByMonth(transactions, monthKey)
    : transactions;
  const expenses = scoped.filter((tx) => tx.type === "expense");
  const totalSpent = expenses.reduce((sum, tx) => sum + tx.amountMinor, 0);

  const map = new Map<string, { amountMinor: number; count: number }>();
  for (const tx of expenses) {
    const category = normaliseExpenseCategory(tx.category);
    const existing = map.get(category) ?? { amountMinor: 0, count: 0 };
    map.set(category, {
      amountMinor: existing.amountMinor + tx.amountMinor,
      count: existing.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, info]) => ({
      category,
      amountMinor: info.amountMinor,
      count: info.count,
      sharePercent:
        totalSpent > 0 ? Math.round((info.amountMinor * 100) / totalSpent) : 0,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export function calculateBudgetUsage(
  budgets: readonly Budget[],
  transactions: readonly Transaction[],
  monthKey: string
): BudgetUsageItem[] {
  const monthBudgets = budgets.filter((b) => b.monthKey === monthKey);
  const monthExpenses = filterTransactionsByMonth(transactions, monthKey).filter(
    (tx) => tx.type === "expense"
  );

  const categorySpentMap = new Map<string, number>();
  for (const tx of monthExpenses) {
    const category = normaliseExpenseCategory(tx.category);
    categorySpentMap.set(
      category,
      (categorySpentMap.get(category) ?? 0) + tx.amountMinor
    );
  }

  return monthBudgets.map((budget) => {
    const spentMinor = categorySpentMap.get(normaliseExpenseCategory(budget.category)) ?? 0;
    const remainingMinor = budget.limitMinor - spentMinor;
    const percentUsed =
      budget.limitMinor > 0
        ? Math.round((spentMinor * 100) / budget.limitMinor)
        : 0;
    let status: BudgetUsageItem["status"] = "on_track";
    if (spentMinor > budget.limitMinor) {
      status = "over";
    } else if (percentUsed >= 80) {
      status = "approaching";
    }
    return {
      budget,
      spentMinor,
      remainingMinor,
      percentUsed,
      status,
    };
  });
}

export function calculateSpendingTrend(
  transactions: readonly Transaction[],
  endMonthKey: string,
  monthCount = 4
): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (let i = monthCount - 1; i >= 0; i--) {
    const mKey = shiftMonthKey(endMonthKey, -i);
    const monthTxs = filterTransactionsByMonth(transactions, mKey);
    const totals = calculateTransactionTotals(monthTxs);
    points.push({
      monthKey: mKey,
      spentMinor: totals.spentMinor,
      receivedMinor: totals.receivedMinor,
    });
  }
  return points;
}

export function generateDeterministicInsights(
  transactions: readonly Transaction[],
  commitments: readonly Commitment[],
  budgets: readonly Budget[],
  reconciliationItems: readonly ReconciliationItem[],
  monthKey: string
): SpendingInsight[] {
  const insights: SpendingInsight[] = [];
  const prevMonthKey = shiftMonthKey(monthKey, -1);

  const currentSummary = calculateMonthlySummary(
    transactions,
    budgets,
    commitments,
    monthKey
  );
  const currentBreakdown = calculateCategoryBreakdown(transactions, monthKey);
  const prevBreakdown = calculateCategoryBreakdown(transactions, prevMonthKey);

  // 1. Bill / reconciliation change insight
  const changedBill = reconciliationItems.find(
    (item) => item.status === "amount_changed" && !item.resolved
  );
  if (changedBill && changedBill.billedMinor !== null) {
    const diff = changedBill.billedMinor - changedBill.expectedMinor;
    if (diff !== 0) {
      insights.push({
        id: `insight-bill-${changedBill.id}`,
        title: `${changedBill.title} is ${formatMoney(Math.abs(diff))} ${
          diff > 0 ? "higher" : "lower"
        } than expected`,
        whatHappened: `Your billed amount (${formatMoney(
          changedBill.billedMinor
        )}) differed from your expected amount (${formatMoney(
          changedBill.expectedMinor
        )}).`,
        whyItMatters:
          diff > 0
            ? "Repeating bill increases quietly raise your monthly baseline if your budget stays fixed."
            : "Your updated bill saved money compared with your estimate.",
        whatToDo: changedBill.whatYouCanDo,
        basis: `Based on your ${changedBill.title} commitment and recorded invoice.`,
        tone: diff > 0 ? "warning" : "success",
        actionLabel: "Check reconciliation",
        actionRoute: "/app/reconciliation",
      });
    }
  }

  // 2. Category comparison vs previous month
  for (const cat of currentBreakdown) {
    const prev = prevBreakdown.find((p) => p.category === cat.category);
    if (prev && prev.amountMinor > 0 && cat.amountMinor > prev.amountMinor) {
      const increase = cat.amountMinor - prev.amountMinor;
      if (increase >= 10000) {
        insights.push({
          id: `insight-cat-${cat.category}`,
          title: `${cat.category} spending is higher than last month`,
          whatHappened: `You recorded ${formatMoney(cat.amountMinor)} across ${
            cat.count
          } ${cat.count === 1 ? "entry" : "entries"} in ${cat.category}, which is ${formatMoney(
            increase
          )} more than the previous month (${formatMoney(prev.amountMinor)}).`,
          whyItMatters:
            "Seeing small category shifts early makes it easier to adjust before month-end.",
          whatToDo:
            "Open Transactions to review individual entries or adjust your category budget.",
          basis: `Calculated from ${cat.count} recorded entries in ${monthKey} vs ${prev.count} in ${prevMonthKey}.`,
          tone: "info",
          actionLabel: "View transactions",
          actionRoute: "/app/transactions",
        });
        break;
      }
    }
  }

  // 3. Budget approaching or over
  const budgetUsages = calculateBudgetUsage(budgets, transactions, monthKey);
  const tightBudget = budgetUsages.find(
    (b) => b.status === "approaching" || b.status === "over"
  );
  if (tightBudget) {
    insights.push({
      id: `insight-budget-${tightBudget.budget.id}`,
      title:
        tightBudget.status === "over"
          ? `${tightBudget.budget.category} went past its monthly limit`
          : `You're close to your ${tightBudget.budget.category} budget`,
      whatHappened: `Spent ${formatMoney(tightBudget.spentMinor)} out of your ${formatMoney(
        tightBudget.budget.limitMinor
      )} ${tightBudget.budget.category} limit (${tightBudget.percentUsed}%).`,
      whyItMatters:
        "Keeping an eye on nearly-full categories prevents surprises in the last week of the month.",
      whatToDo:
        tightBudget.status === "over"
          ? "Review recent expenses in this category or raise the limit if your needs changed."
          : "Try pausing optional purchases in this category or update the limit if needed.",
      basis: `Based on ${monthKey} recorded expenses and your set budget.`,
      tone: "warning",
      actionLabel: "Open budgets",
      actionRoute: "/app/budgets",
    });
  }

  // 4. Cash vs digital share
  if (currentSummary.spentMinor > 0 && currentSummary.cashSpentMinor > 0) {
    const cashShare = Math.round(
      (currentSummary.cashSpentMinor * 100) / currentSummary.spentMinor
    );
    insights.push({
      id: "insight-cash-share",
      title: `Cash purchases make up ${cashShare}% of your recorded spending`,
      whatHappened: `You recorded ${formatMoney(
        currentSummary.cashSpentMinor
      )} in cash and ${formatMoney(
        currentSummary.digitalSpentMinor
      )} via digital methods this month.`,
      whyItMatters:
        "Cash spending never appears on bank statements, so recording even ₹20–₹80 purchases keeps your picture accurate.",
      whatToDo:
        "Keep using quick manual entry for small cash buys—no receipt is ever needed.",
      basis: `Calculated from ${currentSummary.expenseCount} recorded expenses in ${monthKey}.`,
      tone: "success",
      actionLabel: "Add cash expense",
      actionRoute: "/app/transactions",
    });
  }

  return insights;
}
