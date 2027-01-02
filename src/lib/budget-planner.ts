import type { Budget, Transaction } from "../types/finance";
import { normaliseExpenseCategory } from "./categories";
import { shiftMonthKey } from "./dates";

export interface BudgetPlanSuggestion {
  category: string;
  averageMonthlySpendMinor: number;
  suggestedLimitMinor: number;
  monthsObserved: 3;
}

/**
 * Suggests category starting limits from the three immediately preceding
 * complete calendar months. Every month must contain recorded activity in
 * that category; these are historical targets, not affordability assessments.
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

  for (const transaction of transactions) {
    const transactionMonth = transaction.date.slice(0, 7);
    if (
      transaction.type !== "expense"
      || transaction.amountMinor <= 0
      || transaction.possibleDuplicate
      || !historyMonthSet.has(transactionMonth)
    ) continue;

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

  return [...categoriesByMonth.entries()]
    .filter(([category, monthTotals]) =>
      !categoriesWithBudgets.has(category)
      && historyMonths.every((historyMonth) => (monthTotals.get(historyMonth) ?? 0) > 0),
    )
    .map(([category, monthTotals]) => {
      const total = historyMonths.reduce((sum, historyMonth) => sum + (monthTotals.get(historyMonth) ?? 0), 0);
      const averageMonthlySpendMinor = Math.round(total / historyMonths.length);
      const suggestedLimitMinor = Math.ceil(averageMonthlySpendMinor / 10_000) * 10_000;
      return { category, averageMonthlySpendMinor, suggestedLimitMinor, monthsObserved: 3 as const };
    })
    .sort((a, b) => b.averageMonthlySpendMinor - a.averageMonthlySpendMinor)
    .slice(0, 5);
}
