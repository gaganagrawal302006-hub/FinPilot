import type { MoneyAgentSnapshot } from "../../lib/money-agent";

export type PipFinancialMood = "unknown" | "pressure" | "steady" | "thriving";
export type PipExpression = "curious" | "concerned" | "happy" | "delighted";
export type PipOutfit = "classic" | "saver" | "business";

export interface PipFinancialState {
  mood: PipFinancialMood;
  expression: PipExpression;
  outfit: PipOutfit;
  caption: string;
}

const UNKNOWN: PipFinancialState = {
  mood: "unknown",
  expression: "curious",
  outfit: "classic",
  caption: "Pip is getting to know your money habits.",
};

export function getPipFinancialState(snapshot: Pick<MoneyAgentSnapshot, "incomeMinor" | "spentMinor" | "moneyLeftMinor" | "budgets" | "goals"> | null): PipFinancialState {
  if (!snapshot) return UNKNOWN;

  const hasRecordedIncomeOrSpending = snapshot.incomeMinor > 0 || snapshot.spentMinor > 0;
  const hasBudgetEvidence = snapshot.budgets.some((budget) => budget.limitMinor > 0);
  const hasGoalEvidence = snapshot.goals.some((goal) => goal.targetMinor > 0 || goal.savedMinor > 0);
  if (!hasRecordedIncomeOrSpending && !hasBudgetEvidence && !hasGoalEvidence) return UNKNOWN;

  const cashFlowPressure = snapshot.incomeMinor > 0 && snapshot.moneyLeftMinor < 0;
  const budgetPressure = snapshot.budgets.some((budget) =>
    budget.limitMinor > 0 && budget.remainingAfterCommitmentsMinor <= 0,
  );
  if (cashFlowPressure || budgetPressure) {
    return {
      mood: "pressure",
      expression: "concerned",
      outfit: "saver",
      caption: "Pip is helping you keep a closer eye on spending.",
    };
  }

  const targetTotal = snapshot.goals.reduce((total, goal) => total + Math.max(0, goal.targetMinor), 0);
  const savedTotal = snapshot.goals.reduce((total, goal) => total + Math.max(0, Math.min(goal.savedMinor, goal.targetMinor)), 0);
  if (targetTotal > 0 && savedTotal / targetTotal >= 0.75) {
    return {
      mood: "thriving",
      expression: "delighted",
      outfit: "business",
      caption: "Pip is celebrating your savings-goal progress.",
    };
  }

  if ((snapshot.incomeMinor > 0 && snapshot.moneyLeftMinor > 0) || savedTotal > 0) {
    return {
      mood: "steady",
      expression: "happy",
      outfit: "classic",
      caption: "Pip is happy with the progress in your records.",
    };
  }

  return UNKNOWN;
}
