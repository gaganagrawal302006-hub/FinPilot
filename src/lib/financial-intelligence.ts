import type {
  Commitment,
  CommitmentFrequency,
  SavingsGoal,
  Transaction,
} from "../types/finance";
import { shiftMonthKey } from "./dates";

export type RecurringConfidence = "medium" | "high";

export interface RecurringPaymentCandidate {
  key: string;
  merchant: string;
  category: string;
  frequency: Exclude<CommitmentFrequency, "custom">;
  suggestedKind: Commitment["kind"];
  expectedAmountMinor: number;
  amountMode: Commitment["amountMode"];
  lastOccurrenceDate: string;
  nextExpectedDate: string;
  occurrences: number;
  confidence: RecurringConfidence;
  transactionIds: string[];
}

export type SpendingAnomalyType = "transaction_outlier" | "category_spike";

export interface SpendingAnomaly {
  id: string;
  type: SpendingAnomalyType;
  category: string;
  title: string;
  detail: string;
  amountMinor: number;
  baselineMinor: number;
  differenceMinor: number;
  transactionId?: string;
  date?: string;
  evidenceCount: number;
}

export interface CategoryExpenseForecast {
  category: string;
  estimatedAmountMinor: number;
  lowerBoundMinor: number;
  upperBoundMinor: number;
  monthsWithRecords: number;
}

export interface ScheduledCommitmentForecast {
  commitmentId: string;
  name: string;
  category: string;
  dueDate: string;
  expectedAmountMinor: number;
  kind: Commitment["kind"];
}

export interface ExpenseForecast {
  monthKey: string;
  nextMonthKey: string;
  baseForecastMinor: number | null;
  scheduledCommitmentsMinor: number;
  totalForecastMinor: number | null;
  lowerBoundMinor: number | null;
  upperBoundMinor: number | null;
  confidence: "high" | "medium" | "low" | "insufficient_data";
  monthsObserved: number;
  categories: CategoryExpenseForecast[];
  scheduledCommitments: ScheduledCommitmentForecast[];
  excludedRecurringTransactionIds: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_ANOMALY_DIFFERENCE_MINOR = 50_000; // ₹500

function toEpochDay(isoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const timestamp = Date.parse(`${isoDate}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  const date = new Date(timestamp);
  if (date.toISOString().slice(0, 10) !== isoDate) return null;
  return Math.floor(timestamp / DAY_MS);
}

function fromEpochDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const epochDay = toEpochDay(isoDate);
  return epochDay === null ? isoDate : fromEpochDay(epochDay + days);
}

function addMonthsClamped(isoDate: string, months: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const target = new Date(Date.UTC(year, monthIndex + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const safeDay = Math.min(day, lastDay);
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!;
}

function mean(values: readonly number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: readonly number[], center = mean(values)): number {
  if (values.length < 2) return 0;
  const variance = mean(values.map((value) => (value - center) ** 2));
  return Math.sqrt(variance);
}

function weightedAverage(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let weightedTotal = 0;
  let totalWeight = 0;
  values.forEach((value, index) => {
    const weight = index + 1;
    weightedTotal += value * weight;
    totalWeight += weight;
  });
  return weightedTotal / totalWeight;
}

function cleanIdentity(value: string): string {
  return value
    .toLowerCase()
    .replace(/^\s*(?:upi|imps|neft|rtgs|pos|card|ach|nach|ecs|atm)[\s:/_-]+/i, "")
    .replace(/\b(?:ref|reference|txn|transaction|utr|rrn|trace|id)[\s:#/_-]*[a-z0-9-]{5,}\b/gi, "")
    .replace(/\b\d{8,}\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function suggestedKindForCategory(category: string): Commitment["kind"] {
  if (category === "Subscriptions") return "subscription";
  if (["Bills and utilities", "Housing"].includes(category)) return "bill";
  return "other";
}

function identifyFrequency(
  intervals: readonly number[],
): Exclude<CommitmentFrequency, "custom"> | null {
  if (intervals.length < 2) return null;
  const typical = median(intervals);
  const candidates: Array<{
    frequency: Exclude<CommitmentFrequency, "custom">;
    expectedDays: number;
    tolerance: number;
    min: number;
    max: number;
  }> = [
    { frequency: "weekly", expectedDays: 7, tolerance: 2, min: 5, max: 9 },
    { frequency: "monthly", expectedDays: 30, tolerance: 5, min: 25, max: 35 },
    { frequency: "quarterly", expectedDays: 91, tolerance: 13, min: 78, max: 104 },
    { frequency: "yearly", expectedDays: 365, tolerance: 30, min: 335, max: 395 },
  ];
  const match = candidates.find((candidate) =>
    typical >= candidate.min
    && typical <= candidate.max
    && intervals.every((interval) => Math.abs(interval - candidate.expectedDays) <= candidate.tolerance),
  );
  return match?.frequency ?? null;
}

function amountVariationRatio(amounts: readonly number[], typical: number): number {
  if (typical <= 0) return 1;
  return Math.max(...amounts.map((amount) => Math.abs(amount - typical))) / typical;
}

/**
 * Finds possible recurring outflows. Results are suggestions only; they are
 * never written to the user's bills or subscriptions without confirmation.
 */
export function detectRecurringPayments(
  transactions: readonly Transaction[],
): RecurringPaymentCandidate[] {
  const groups = new Map<string, Transaction[]>();

  for (const transaction of transactions) {
    if (transaction.type !== "expense" || transaction.possibleDuplicate) continue;
    if (transaction.amountMinor <= 0 || toEpochDay(transaction.date) === null) continue;

    const identity = cleanIdentity(transaction.merchant?.trim() || transaction.description);
    if (identity.length < 4) continue;
    const key = `${transaction.category.toLowerCase()}|${identity}`;
    const group = groups.get(key) ?? [];
    group.push(transaction);
    groups.set(key, group);
  }

  const candidates: RecurringPaymentCandidate[] = [];
  for (const [key, group] of groups) {
    const byDate = new Map<string, Transaction>();
    for (const transaction of group) {
      if (!byDate.has(transaction.date)) byDate.set(transaction.date, transaction);
    }
    const occurrences = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-6);
    if (occurrences.length < 3) continue;

    const epochDays = occurrences.map((item) => toEpochDay(item.date)!);
    const intervals = epochDays.slice(1).map((day, index) => day - epochDays[index]!);
    const frequency = identifyFrequency(intervals);
    if (!frequency) continue;

    const amounts = occurrences.map((item) => item.amountMinor);
    const expectedAmountMinor = Math.round(median(amounts));
    const variation = amountVariationRatio(amounts, expectedAmountMinor);
    if (variation > 0.35) continue;

    const lastOccurrence = occurrences[occurrences.length - 1]!;
    const typicalInterval = Math.round(median(intervals));
    const confidence: RecurringConfidence =
      occurrences.length >= 4 && variation <= 0.12
        ? "high"
        : "medium";

    candidates.push({
      key,
      merchant: lastOccurrence.merchant?.trim() || lastOccurrence.description.trim(),
      category: lastOccurrence.category,
      frequency,
      suggestedKind: suggestedKindForCategory(lastOccurrence.category),
      expectedAmountMinor,
      amountMode: variation <= 0.12 ? "fixed" : "variable",
      lastOccurrenceDate: lastOccurrence.date,
      nextExpectedDate: addDays(lastOccurrence.date, typicalInterval),
      occurrences: occurrences.length,
      confidence,
      transactionIds: occurrences.map((item) => item.id),
    });
  }

  return candidates.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
    return b.occurrences - a.occurrences;
  });
}

/**
 * Flags isolated unusually large purchases and category-level monthly spikes.
 * It does not infer why the spending changed.
 */
export function detectSpendingAnomalies(
  transactions: readonly Transaction[],
  monthKey: string,
): SpendingAnomaly[] {
  const startMonth = shiftMonthKey(monthKey, -6);
  const history = transactions.filter((transaction) =>
    transaction.type === "expense"
    && transaction.date < `${monthKey}-01`
    && transaction.date >= `${startMonth}-01`
    && !transaction.possibleDuplicate,
  );
  const current = transactions.filter((transaction) =>
    transaction.type === "expense"
    && transaction.date.startsWith(monthKey)
    && !transaction.possibleDuplicate,
  );
  const anomalies: SpendingAnomaly[] = [];

  for (const transaction of current) {
    const categoryHistory = history.filter((item) =>
      item.category === transaction.category
      && item.amountMinor > 0,
    );
    if (categoryHistory.length < 5) continue;

    const amounts = categoryHistory.map((item) => item.amountMinor);
    const typical = median(amounts);
    const mad = median(amounts.map((amount) => Math.abs(amount - typical)));
    const robustSpread = Math.max(3 * mad * 1.4826, typical * 0.5);
    const threshold = Math.max(typical * 2, typical + robustSpread, MIN_ANOMALY_DIFFERENCE_MINOR);
    const differenceMinor = transaction.amountMinor - typical;
    if (transaction.amountMinor <= threshold || differenceMinor < MIN_ANOMALY_DIFFERENCE_MINOR) continue;

    anomalies.push({
      id: `transaction-outlier-${transaction.id}`,
      type: "transaction_outlier",
      category: transaction.category,
      title: `Unusually large ${transaction.category.toLowerCase()} transaction`,
      detail: `This entry is ${Math.round(transaction.amountMinor / Math.max(typical, 1))} times the typical amount of this category in your earlier records. Check whether it is expected.`,
      amountMinor: transaction.amountMinor,
      baselineMinor: Math.round(typical),
      differenceMinor: Math.round(differenceMinor),
      transactionId: transaction.id,
      date: transaction.date,
      evidenceCount: categoryHistory.length,
    });
  }

  const previousMonths = [3, 2, 1].map((offset) => shiftMonthKey(monthKey, -offset));
  const categories = new Set([
    ...history.map((item) => item.category),
    ...current.map((item) => item.category),
  ]);
  for (const category of categories) {
    const monthTotals = previousMonths.map((previousMonth) =>
      history
        .filter((item) => item.category === category && item.date.startsWith(previousMonth))
        .reduce((sum, item) => sum + item.amountMinor, 0),
    );
    const monthsWithRecords = monthTotals.filter((total) => total > 0).length;
    if (monthsWithRecords < 3) continue;

    const typical = median(monthTotals);
    const currentTotal = current
      .filter((item) => item.category === category)
      .reduce((sum, item) => sum + item.amountMinor, 0);
    const differenceMinor = currentTotal - typical;
    if (currentTotal <= typical * 1.5 || differenceMinor < MIN_ANOMALY_DIFFERENCE_MINOR) continue;

    anomalies.push({
      id: `category-spike-${monthKey}-${category}`,
      type: "category_spike",
      category,
      title: `${category} spending is unusually high`,
      detail: `Recorded spending is ${Math.round((currentTotal / Math.max(typical, 1) - 1) * 100)}% above the median of the previous three months. This shows a change, not its cause.`,
      amountMinor: currentTotal,
      baselineMinor: Math.round(typical),
      differenceMinor: Math.round(differenceMinor),
      evidenceCount: monthsWithRecords,
    });
  }

  return anomalies.sort((a, b) => b.differenceMinor - a.differenceMinor);
}

function commitmentOccurrenceInMonth(
  commitment: Commitment,
  targetMonth: string,
): string | null {
  const targetStart = `${targetMonth}-01`;
  const targetEnd = `${shiftMonthKey(targetMonth, 1)}-01`;
  let dueDate = commitment.nextDueDate;
  if (toEpochDay(dueDate) === null) return null;

  const nextDate = () => {
    switch (commitment.frequency) {
      case "weekly": return addDays(dueDate, 7);
      case "monthly": return addMonthsClamped(dueDate, 1);
      case "quarterly": return addMonthsClamped(dueDate, 3);
      case "yearly": return addMonthsClamped(dueDate, 12);
      case "custom": return "";
    }
  };

  if (commitment.frequency === "custom") {
    return dueDate >= targetStart && dueDate < targetEnd ? dueDate : null;
  }

  for (let attempts = 0; attempts < 120 && dueDate < targetStart; attempts += 1) {
    const next = nextDate();
    if (!next || next <= dueDate) return null;
    dueDate = next;
  }
  return dueDate >= targetStart && dueDate < targetEnd ? dueDate : null;
}

function matchesCommitment(
  pattern: RecurringPaymentCandidate,
  commitment: Commitment,
): boolean {
  const commitmentNames = [commitment.name, commitment.merchant ?? ""]
    .map(cleanIdentity)
    .filter((value) => value.length >= 4);
  const patternNames = [cleanIdentity(pattern.merchant), pattern.key.split("|").slice(1).join("|")]
    .filter((value) => value.length >= 4);
  return commitmentNames.some((commitmentName) =>
    patternNames.some((patternName) =>
      commitmentName === patternName
      || commitmentName.includes(patternName)
      || patternName.includes(commitmentName),
    ),
  );
}

/**
 * Returns active commitments that have an occurrence in the requested month.
 * The stored nextDueDate is treated as the next scheduled occurrence, so
 * weekly/monthly/quarterly/yearly commitments roll forward when a date is stale.
 */
export function getCommitmentsDueInMonth(
  commitments: readonly Commitment[],
  monthKey: string,
): Array<{ commitment: Commitment; dueDate: string }> {
  return commitments
    .filter((item) => item.status === "active")
    .flatMap((commitment) => {
      const dueDate = commitmentOccurrenceInMonth(commitment, monthKey);
      return dueDate ? [{ commitment, dueDate }] : [];
    });
}

/**
 * Produces a next-month baseline from the user's preceding six calendar months.
 * Confirmed commitments that match detected transaction patterns are removed
 * from the baseline and added once as scheduled obligations.
 */
export function forecastNextMonthExpenses(
  transactions: readonly Transaction[],
  commitments: readonly Commitment[],
  monthKey: string,
): ExpenseForecast {
  const nextMonthKey = shiftMonthKey(monthKey, 1);
  const historyMonths = [6, 5, 4, 3, 2, 1].map((offset) => shiftMonthKey(monthKey, -offset));
  const recurring = detectRecurringPayments(transactions);
  const activeCommitments = commitments.filter((item) => item.status === "active");
  const matchedCommitmentPatterns = recurring.filter((pattern) =>
    activeCommitments.some((item) => matchesCommitment(pattern, item)),
  );
  const excludedIds = new Set(matchedCommitmentPatterns.flatMap((pattern) => pattern.transactionIds));
  const scheduledCommitments = activeCommitments.flatMap((item) => {
    const dueDate = commitmentOccurrenceInMonth(item, nextMonthKey);
    return dueDate ? [{
      commitmentId: item.id,
      name: item.name,
      category: item.category,
      dueDate,
      expectedAmountMinor: item.expectedAmountMinor,
      kind: item.kind,
    }] : [];
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const monthlyTotals = historyMonths.map((historyMonth) =>
    transactions
      .filter((item) =>
        item.type === "expense"
        && item.date.startsWith(historyMonth)
        && !item.possibleDuplicate
        && !excludedIds.has(item.id),
      )
      .reduce((sum, item) => sum + item.amountMinor, 0),
  );
  const monthsObserved = monthlyTotals.filter((amount) => amount > 0).length;
  const scheduledCommitmentsMinor = scheduledCommitments.reduce(
    (sum, item) => sum + item.expectedAmountMinor,
    0,
  );

  if (monthsObserved < 3) {
    return {
      monthKey,
      nextMonthKey,
      baseForecastMinor: null,
      scheduledCommitmentsMinor,
      totalForecastMinor: null,
      lowerBoundMinor: null,
      upperBoundMinor: null,
      confidence: "insufficient_data",
      monthsObserved,
      categories: [],
      scheduledCommitments,
      excludedRecurringTransactionIds: [...excludedIds].sort(),
    };
  }

  const observedMonthlyTotals = monthlyTotals.filter((amount) => amount > 0);
  const baseForecast = weightedAverage(observedMonthlyTotals);
  const deviation = standardDeviation(observedMonthlyTotals);
  const monthlyCategoryNames = new Set(
    transactions
      .filter((item) =>
        item.type === "expense"
        && historyMonths.includes(item.date.slice(0, 7))
        && !item.possibleDuplicate
        && !excludedIds.has(item.id),
      )
      .map((item) => item.category),
  );
  const categories: CategoryExpenseForecast[] = [];

  for (const category of monthlyCategoryNames) {
    const values = historyMonths.map((historyMonth) =>
      transactions
        .filter((item) =>
          item.type === "expense"
          && item.date.startsWith(historyMonth)
          && item.category === category
          && !item.possibleDuplicate
          && !excludedIds.has(item.id),
        )
        .reduce((sum, item) => sum + item.amountMinor, 0),
    );
    const categoryMonthsObserved = values.filter((value) => value > 0).length;
    if (categoryMonthsObserved < 3) continue;
    const observedValues = values.filter((value) => value > 0);
    const estimate = weightedAverage(observedValues);
    const spread = standardDeviation(observedValues);
    categories.push({
      category,
      estimatedAmountMinor: Math.round(estimate),
      lowerBoundMinor: Math.max(0, Math.round(estimate - spread)),
      upperBoundMinor: Math.round(estimate + spread),
      monthsWithRecords: categoryMonthsObserved,
    });
  }

  const confidence: ExpenseForecast["confidence"] =
    monthsObserved >= 5 && deviation / Math.max(baseForecast, 1) <= 0.25
      ? "high"
      : monthsObserved >= 4
        ? "medium"
        : "low";
  const baseForecastMinor = Math.round(baseForecast);
  return {
    monthKey,
    nextMonthKey,
    baseForecastMinor,
    scheduledCommitmentsMinor,
    totalForecastMinor: baseForecastMinor + scheduledCommitmentsMinor,
    lowerBoundMinor: Math.max(0, Math.round(baseForecast - deviation)) + scheduledCommitmentsMinor,
    upperBoundMinor: Math.round(baseForecast + deviation) + scheduledCommitmentsMinor,
    confidence,
    monthsObserved,
    categories: categories.sort((a, b) => b.estimatedAmountMinor - a.estimatedAmountMinor),
    scheduledCommitments,
    excludedRecurringTransactionIds: [...excludedIds].sort(),
  };
}


export interface SavingsGoalProjection {
  goalId: string;
  name: string;
  remainingMinor: number;
  monthsRemaining: number;
  requiredMonthlySavingMinor: number;
  averageMonthlySurplusMinor: number | null;
  monthsObserved: number;
  status: "on_track" | "at_risk" | "insufficient_data" | "reached" | "past_due";
}

/**
 * Compares the monthly saving pace required by each goal with the user's
 * recorded net cash-flow surplus. This is a planning signal, not an affordability
 * guarantee; unrecorded income, obligations and savings can change the result.
 */
export function projectSavingsGoals(
  goals: readonly SavingsGoal[],
  transactions: readonly Transaction[],
  monthKey: string,
): SavingsGoalProjection[] {
  const completedMonths = [6, 5, 4, 3, 2, 1].map((offset) => shiftMonthKey(monthKey, -offset));
  const monthlyNet = completedMonths.map((completedMonth) => {
    const monthTransactions = transactions.filter((item) =>
      item.date.startsWith(completedMonth),
    );
    const hasRecords = monthTransactions.length > 0;
    const income = monthTransactions
      .filter((item) => item.type === "income" && !item.relatedLoanTransactionId && item.category !== "Loan repayments")
      .reduce((sum, item) => sum + item.amountMinor, 0);
    const expenses = monthTransactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amountMinor, 0);
    return { hasRecords, netMinor: income - expenses };
  });
  const observed = monthlyNet.filter((item) => item.hasRecords);
  const averageMonthlySurplusMinor = observed.length >= 3
    ? Math.round(mean(observed.map((item) => item.netMinor)))
    : null;

  return goals.filter((goal) => goal.status === "active").map((goal) => {
    const remainingMinor = Math.max(0, goal.targetMinor - goal.currentMinor);
    const currentMonthStart = `${monthKey}-01`;
    const targetMonth = goal.targetDate.slice(0, 7);
    const targetIndex = Number(targetMonth.slice(0, 4)) * 12 + Number(targetMonth.slice(5, 7));
    const currentIndex = Number(monthKey.slice(0, 4)) * 12 + Number(monthKey.slice(5, 7));
    const monthsRemaining = Math.max(1, targetIndex - currentIndex + 1);
    const requiredMonthlySavingMinor = remainingMinor > 0
      ? Math.ceil(remainingMinor / monthsRemaining)
      : 0;

    let status: SavingsGoalProjection["status"];
    if (remainingMinor === 0) status = "reached";
    else if (goal.targetDate < currentMonthStart) status = "past_due";
    else if (averageMonthlySurplusMinor === null) status = "insufficient_data";
    else if (averageMonthlySurplusMinor >= requiredMonthlySavingMinor) status = "on_track";
    else status = "at_risk";

    return {
      goalId: goal.id,
      name: goal.name,
      remainingMinor,
      monthsRemaining,
      requiredMonthlySavingMinor,
      averageMonthlySurplusMinor,
      monthsObserved: observed.length,
      status,
    };
  });
}
