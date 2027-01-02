import type { Budget, Transaction } from "../types/finance";
import { getTodayIsoDate, shiftMonthKey } from "./dates";
import { normaliseExpenseCategory } from "./categories";

export type BudgetSuggestionBasis = "three_month_history" | "recent_activity";

export interface BudgetPlanSuggestion {
  category: string;
  averageMonthlySpendMinor: number;
  suggestedLimitMinor: number;
  basis: BudgetSuggestionBasis;
  /** Number of calendar days represented by the early estimate, or null for full-month history. */
  observedDays: number | null;
  periodStartDate: string;
  periodEndDate: string;
}

/**
 * Prefer three complete months of history. With shorter histories, provide
 * an explicitly provisional 30-day estimate once at least seven days of
 * recorded activity are available. One-off purchases can skew short windows,
 * so every suggestion requires the user's review and is never saved directly.
 */
export function buildBudgetPlanSuggestions(
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  monthKey: string,
): BudgetPlanSuggestion[] {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(monthKey)) return [];

  const historyMonths = [-3, -2, -1].map((offset) => shiftMonthKey(monthKey, offset));
  const historyMonthSet = new Set(historyMonths);
  const categoriesByMonth = new Map<string, Map<string, number>>();

  const allowedEndDate = monthKey === getTodayIsoDate().slice(0, 7)
    ? getTodayIsoDate()
    : new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0))
      .toISOString().slice(0, 10);

  const eligibleExpenses = transactions.filter((transaction) =>
    transaction.type === "expense"
    && transaction.amountMinor > 0
    && !transaction.possibleDuplicate
    && transaction.date <= allowedEndDate,
  );

  for (const transaction of eligibleExpenses) {
    const transactionMonth = transaction.date.slice(0, 7);
    if (!historyMonthSet.has(transactionMonth)) continue;
    const category = normaliseExpenseCategory(transaction.category);
    const monthTotals = categoriesByMonth.get(category) ?? new Map<string, number>();
    monthTotals.set(transactionMonth, (monthTotals.get(transactionMonth) ?? 0) + transaction.amountMinor);
    categoriesByMonth.set(category, monthTotals);
  }

  const categoriesWithBudgets = new Set(
    budgets
      .filter((budget) => budget.monthKey === monthKey)
      .map((budget) => normaliseExpenseCategory(budget.category)),
  );

  const lastHistoryMonth = historyMonths[historyMonths.length - 1]!;
  const lastHistoryMonthEnd = new Date(Date.UTC(
    Number(lastHistoryMonth.slice(0, 4)),
    Number(lastHistoryMonth.slice(5, 7)),
    0,
  )).toISOString().slice(0, 10);

  const establishedSuggestions = [...categoriesByMonth.entries()]
    .filter(([category, monthTotals]) =>
      !categoriesWithBudgets.has(category)
      && historyMonths.every((historyMonth) => (monthTotals.get(historyMonth) ?? 0) > 0),
    )
    .map(([category, monthTotals]) => {
      const total = historyMonths.reduce((sum, historyMonth) => sum + (monthTotals.get(historyMonth) ?? 0), 0);
      const averageMonthlySpendMinor = Math.round(total / historyMonths.length);
      const suggestedLimitMinor = Math.ceil(averageMonthlySpendMinor / 10_000) * 10_000;
      return {
        category,
        averageMonthlySpendMinor,
        suggestedLimitMinor,
        basis: "three_month_history" as const,
        observedDays: null,
        periodStartDate: historyMonths[0] + "-01",
        periodEndDate: lastHistoryMonthEnd,
      };
    });

  // Use only the most recent 28-day window for short-history estimates.
  const latestTransactionDate = eligibleExpenses.reduce<string | null>(
    (latest, transaction) => latest === null || transaction.date > latest ? transaction.date : latest,
    null,
  );

  const earlySuggestions: BudgetPlanSuggestion[] = [];
  if (latestTransactionDate) {
    const latestStamp = Date.parse(latestTransactionDate + "T00:00:00Z");
    const windowStart = new Date(latestStamp - 27 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recentExpenses = eligibleExpenses.filter((transaction) =>
      transaction.date >= windowStart && transaction.date <= latestTransactionDate,
    );
    const firstRecordedDate = recentExpenses.reduce<string | null>(
      (first, transaction) => first === null || transaction.date < first ? transaction.date : first,
      null,
    );

    if (firstRecordedDate) {
      const observedDays = Math.floor(
        (latestStamp - Date.parse(firstRecordedDate + "T00:00:00Z")) / (24 * 60 * 60 * 1000),
      ) + 1;

      if (observedDays >= 7 && observedDays <= 28) {
        const recentTotals = new Map<string, number>();
        for (const transaction of recentExpenses) {
          const category = normaliseExpenseCategory(transaction.category);
          recentTotals.set(category, (recentTotals.get(category) ?? 0) + transaction.amountMinor);
        }

        const alreadySuggested = new Set(establishedSuggestions.map((item) => item.category));
        for (const [category, totalMinor] of recentTotals) {
          if (categoriesWithBudgets.has(category) || alreadySuggested.has(category)) continue;
          const averageMonthlySpendMinor = Math.round((totalMinor * 30) / observedDays);
          const suggestedLimitMinor = Math.ceil(averageMonthlySpendMinor / 10_000) * 10_000;
          earlySuggestions.push({
            category,
            averageMonthlySpendMinor,
            suggestedLimitMinor,
            basis: "recent_activity",
            observedDays,
            periodStartDate: firstRecordedDate,
            periodEndDate: latestTransactionDate,
          });
        }
      }
    }
  }

  return [...establishedSuggestions, ...earlySuggestions]
    .sort((a, b) => b.averageMonthlySpendMinor - a.averageMonthlySpendMinor)
    .slice(0, 5);
}
