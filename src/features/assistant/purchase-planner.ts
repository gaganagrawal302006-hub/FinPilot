import type { Budget, Commitment, SavingsGoal, Transaction } from "../../types/finance";
import { detectRecurringPayments } from "../../lib/financial-intelligence";
import { formatMoney, parseRupeesToPaise } from "../../lib/formatters";
import { expenseCategoryKey, normaliseExpenseCategory } from "../../lib/categories";
import { normaliseSpokenMoneyAmounts } from "./spoken-numbers";

export interface MoneyPlanningProfile {
  availableBalanceMinor: number | null;
  balanceAsOfDate: string | null;
  minimumReserveMinor: number;
  salaryPaydayDay: number | null;
  expectedSalaryMinor: number | null;
}
export interface SavingsOpportunity {
  category: string;
  averageMonthlySpendMinor: number;
  suggestedCutPercent: number;
  possibleMonthlySavingMinor: number;
  recommendedMonthlyBudgetMinor: number;
}
export interface CashFlowEvent {
  date: string;
  kind: "commitment" | "possible_recurring" | "salary";
  name: string;
  amountMinor: number;
  confidence: "known" | "estimated";
}
export interface PurchaseAffordabilityPlan {
  item: string; purchaseAmountMinor: number;
  status: "needs_balance" | "stale_balance" | "safe_now" | "wait_for_salary" | "not_safe";
  today: string; adjustedBalanceMinor: number | null; balanceAsOfDate: string | null; balanceAgeDays: number | null;
  immediateBalanceAfterPurchaseMinor: number | null; minimumProjectedBalanceNowMinor: number | null;
  firstDateBelowReserve: string | null; nextSalaryDate: string | null; expectedSalaryMinor: number | null;
  fixedCommitmentsBeforeSalaryMinor: number; usualDailySpendMinor: number | null;
  balanceOnNextSalaryBeforePurchaseMinor: number | null; balanceAfterPurchaseOnSalaryDateMinor: number | null;
  minimumReserveMinor: number; gapToSafePurchaseMinor: number; monthlySavingsPotentialMinor: number; monthsToSave: number | null;
  savingsOpportunities: SavingsOpportunity[]; upcomingEvents: CashFlowEvent[];
  budgetWarnings: Array<{ category: string; overByMinor: number }>;
  matchingGoal: { name: string; savedMinor: number; remainingMinor: number } | null;
  warnings: string[];
}
const DAY = 86_400_000;
const FLEXIBLE = ["Shopping", "Entertainment", "Movies & events", "Subscriptions", "Personal care", "Food and drinks"];
function day(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const value = Date.parse(iso + "T00:00:00.000Z");
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === iso ? value : null;
}
function iso(ms: number): string { return new Date(ms).toISOString().slice(0, 10); }
function addDays(date: string, days: number): string { const d = day(date); return d === null ? date : iso(d + days * DAY); }
function monthlyDate(year: number, month: number, date: number): string {
  const first = new Date(Date.UTC(year, month, 1));
  const max = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return iso(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(date, max)));
}
function nextCommitmentDate(date: string, frequency: Commitment["frequency"], anchorDate = date): string {
  const stamp = day(date), anchorStamp = day(anchorDate);
  if (stamp === null || anchorStamp === null) return date;
  if (frequency === "weekly") return addDays(date, 7);
  const current = new Date(stamp), anchor = new Date(anchorStamp);
  const months = frequency === "quarterly" ? 3 : frequency === "yearly" ? 12 : 1;
  const targetMonth = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + months, 1));
  const anchorDay = anchor.getUTCDate();
  const anchorWasMonthEnd = anchorDay === new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0)).getUTCDate();
  const targetLastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate();
  return monthlyDate(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth(), anchorWasMonthEnd ? targetLastDay : anchorDay);
}
function median(values: number[]): number {
  if (!values.length) return 0;
  const a = [...values].sort((x, y) => x - y), mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid]! : (a[mid - 1]! + a[mid]!) / 2;
}
function norm(value: string): string { return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
function paidMatch(tx: Transaction, item: Commitment, due: string): boolean {
  if (tx.type !== "expense" || tx.possibleDuplicate) return false;
  const a = day(tx.date), b = day(due);
  if (a === null || b === null) return false;

  // A confirmed transaction link is stronger evidence than merchant/category heuristics.
  // Keep the date window tight so one weekly payment cannot satisfy two occurrences.
  const explicitlyLinked = (item.history ?? []).some(
    (entry) => entry.status === "paid" && entry.transactionId === tx.id,
  );
  if (explicitlyLinked) return Math.abs(a - b) <= 3 * DAY;

  if (expenseCategoryKey(tx.category) !== expenseCategoryKey(item.category) || Math.abs(a - b) > 10 * DAY) return false;
  if (Math.abs(tx.amountMinor - item.expectedAmountMinor) > Math.max(2_000, item.expectedAmountMinor * .3)) return false;
  const refs = [item.name, item.merchant ?? ""].map(norm).filter((v) => v.length >= 4);
  const names = [tx.description, tx.merchant ?? ""].map(norm).filter((v) => v.length >= 4);
  return refs.length > 0 && refs.some((x) => names.some((y) => x === y || x.includes(y) || y.includes(x)));
}
function salaryEvents(
  transactions: readonly Transaction[], profile: MoneyPlanningProfile, today: string, horizon: string,
): { events: CashFlowEvent[]; date: string | null; amount: number | null; source: "profile" | "history" | "unknown" } {
  const perMonth = new Map<string, Transaction>();
  transactions.filter((x) => x.type === "income" && x.category === "Salary" && x.date <= today && !x.possibleDuplicate)
    .sort((a, b) => a.date.localeCompare(b.date)).forEach((x) => perMonth.set(x.date.slice(0, 7), x));
  const history = [...perMonth.values()].slice(-6);
  let inferredDay: number | null = null;
  if (history.length >= 2) {
    const dates = history.map((x) => Number(x.date.slice(8, 10)));
    const centre = Math.round(median(dates));
    const gaps = history.slice(1).map((x, i) => (day(x.date)! - day(history[i]!.date)!) / DAY);
    if (gaps.every((x) => x >= 25 && x <= 35) && dates.every((x) => Math.abs(x - centre) <= 2)) inferredDay = centre;
  }
  const payDay = profile.salaryPaydayDay ?? inferredDay;
  const amount = profile.expectedSalaryMinor ?? (history.length >= 2 ? Math.round(median(history.map((x) => x.amountMinor))) : profile.salaryPaydayDay && history.length === 1 ? history[0]!.amountMinor : null);
  if (!payDay || !amount || payDay < 1 || payDay > 31) return { events: [], date: null, amount: null, source: "unknown" };
  const current = new Date(day(today)!);
  const events: CashFlowEvent[] = [];
  for (let offset = 0; offset < 3; offset++) {
    const due = monthlyDate(current.getUTCFullYear(), current.getUTCMonth() + offset, payDay);
    if (due > today && due <= horizon) events.push({ date: due, kind: "salary", name: "Expected salary", amountMinor: amount, confidence: "estimated" });
  }
  return { events, date: events[0]?.date ?? null, amount, source: profile.salaryPaydayDay ? "profile" : events.length ? "history" : "unknown" };
}
function scheduledCommitments(
  commitments: readonly Commitment[], transactions: readonly Transaction[], today: string, horizon: string,
): CashFlowEvent[] {
  const events: CashFlowEvent[] = [];
  for (const item of commitments.filter((x) => x.status === "active" && x.expectedAmountMinor > 0)) {
    let due = item.nextDueDate;
    const anchorDate = item.nextDueDate;
    if (day(due) === null) continue;
    if (due < today) {
      const originalDue = due;
      const alreadyPaid = transactions.some((tx) => paidMatch(tx, item, originalDue));
      if (!alreadyPaid) {
        events.push({ date: today, kind: "commitment", name: item.name + " (possibly overdue)", amountMinor: item.expectedAmountMinor, confidence: "known" });
      }
      let guard = 0;
      while (due <= today && item.frequency !== "custom" && guard++ < 36) {
        due = nextCommitmentDate(due, item.frequency, anchorDate);
      }
      if (item.frequency === "custom") continue;
    }
    for (let i = 0; due <= horizon && i < 12; i++) {
      if (!transactions.some((tx) => paidMatch(tx, item, due))) {
        events.push({ date: due, kind: "commitment", name: item.name, amountMinor: item.expectedAmountMinor, confidence: "known" });
      }
      if (item.frequency === "custom") break;
      due = nextCommitmentDate(due, item.frequency, anchorDate);
    }
  }
  return events;
}
function possibleRecurring(
  transactions: readonly Transaction[], commitments: readonly Commitment[], today: string, horizon: string,
): CashFlowEvent[] {
  const events: CashFlowEvent[] = [];
  for (const candidate of detectRecurringPayments(transactions)) {
    const known = commitments.some((x) => x.status === "active" && expenseCategoryKey(x.category) === expenseCategoryKey(candidate.category) &&
      (norm(x.name + " " + (x.merchant ?? "")).includes(norm(candidate.merchant)) || norm(candidate.merchant).includes(norm(x.name))));
    if (known) continue;
    let due = candidate.nextExpectedDate;
    const anchorDate = candidate.nextExpectedDate;
    for (let i = 0; i < 2 && due <= horizon; i++) {
      if (due >= today) events.push({ date: due, kind: "possible_recurring", name: candidate.merchant, amountMinor: candidate.expectedAmountMinor, confidence: "estimated" });
      due = nextCommitmentDate(due, candidate.frequency, anchorDate);
    }
  }
  return events;
}
function dailySpending(transactions: readonly Transaction[], commitments: readonly Commitment[], today: string): number | null {
  const now = new Date(day(today)!);
  const recurringIds = new Set(detectRecurringPayments(transactions).flatMap((x) => x.transactionIds));
  const rates: number[] = [];
  for (const offset of [1, 2, 3]) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const month = d.toISOString().slice(0, 7);
    const rows = transactions.filter((x) => x.date.startsWith(month) && !x.possibleDuplicate);
    if (!rows.length) continue;
    const spend = rows.filter((x) => x.type === "expense" && !recurringIds.has(x.id)).reduce((sum, tx) =>
      sum + (commitments.some((item) => item.status === "active" && paidMatch(tx, item, tx.date)) ? 0 : tx.amountMinor), 0);
    const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    rates.push(spend / days);
  }
  return rates.length >= 2 ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null;
}
function savingsData(transactions: readonly Transaction[], budgets: readonly Budget[], goals: readonly SavingsGoal[], month: string) {
  const d = new Date(Date.parse(month + "-01T00:00:00Z"));
  const months = [1, 2, 3].map((n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7));
  const opportunities = FLEXIBLE.map((category) => {
    const average = Math.round(months.reduce((total, key) => total + transactions.filter((x) => x.type === "expense" && expenseCategoryKey(x.category) === expenseCategoryKey(category) && x.date.startsWith(key) && !x.possibleDuplicate).reduce((sum, x) => sum + x.amountMinor, 0), 0) / months.length);
    const percent = ["Shopping", "Entertainment", "Movies & events", "Subscriptions"].includes(category) ? 15 : 10;
    const possibleMonthlySavingMinor = Math.round(average * percent / 100);
    return { category, averageMonthlySpendMinor: average, suggestedCutPercent: percent, possibleMonthlySavingMinor, recommendedMonthlyBudgetMinor: Math.max(0, average - possibleMonthlySavingMinor) };
  }).filter((x) => x.averageMonthlySpendMinor > 0).sort((a, b) => b.possibleMonthlySavingMinor - a.possibleMonthlySavingMinor).slice(0, 4);
  const budgetWarnings = budgets.filter((x) => x.monthKey === month).map((budget) => {
    const spent = transactions.filter((x) => x.type === "expense" && expenseCategoryKey(x.category) === expenseCategoryKey(budget.category) && x.date.startsWith(month) && !x.possibleDuplicate).reduce((sum, x) => sum + x.amountMinor, 0);
    return { category: normaliseExpenseCategory(budget.category), overByMinor: Math.max(0, spent - budget.limitMinor) };
  }).filter((x) => x.overByMinor > 0);
  const goal = goals.find((x) => x.status === "active" && /ps5|playstation|console|game/i.test(x.name));
  return { opportunities, monthly: opportunities.reduce((sum, x) => sum + x.possibleMonthlySavingMinor, 0), budgetWarnings,
    matchingGoal: goal ? { name: goal.name, savedMinor: goal.currentMinor, remainingMinor: Math.max(0, goal.targetMinor - goal.currentMinor) } : null };
}
export function calculateSavingsOpportunities(
  transactions: readonly Transaction[],
  budgets: readonly Budget[],
  monthKey: string,
): { opportunities: SavingsOpportunity[]; monthlyPotentialMinor: number; budgetWarnings: Array<{ category: string; overByMinor: number }> } {
  const summary = savingsData(transactions, budgets, [], monthKey);
  return { opportunities: summary.opportunities, monthlyPotentialMinor: summary.monthly, budgetWarnings: summary.budgetWarnings };
}

function simulate(balance: number, price: number, buyDate: string, today: string, horizon: string, reserve: number, daily: number | null, events: CashFlowEvent[], payday: string | null) {
  let current = balance, minimum = Number.POSITIVE_INFINITY, firstBelow: string | null = null, paydayBalance: number | null = null;
  for (let t = day(today)!; t <= day(horizon)!; t += DAY) {
    const date = iso(t);
    if (date === today && buyDate === today) current -= price;
    if (date > today && daily !== null) current -= daily;
    for (const event of events.filter((x) => x.date === date).sort((a, b) => Number(a.kind === "salary") - Number(b.kind === "salary"))) {
      current += event.kind === "salary" ? event.amountMinor : -event.amountMinor;
    }
    if (date === payday) paydayBalance = current;
    if (date === buyDate && buyDate !== today) current -= price;
    minimum = Math.min(minimum, current);
    if (current < reserve && firstBelow === null) firstBelow = date;
  }
  return { minimum: Number.isFinite(minimum) ? minimum : current, firstBelow, paydayBalance };
}
export function calculatePurchaseAffordability(
  item: string, price: number, transactions: readonly Transaction[], commitments: readonly Commitment[],
  budgets: readonly Budget[], goals: readonly SavingsGoal[], profile: MoneyPlanningProfile, today: string,
): PurchaseAffordabilityPlan {
  const base: PurchaseAffordabilityPlan = {
    item, purchaseAmountMinor: Math.round(price), status: "needs_balance", today, adjustedBalanceMinor: null,
    balanceAsOfDate: profile.balanceAsOfDate, balanceAgeDays: null, immediateBalanceAfterPurchaseMinor: null,
    minimumProjectedBalanceNowMinor: null, firstDateBelowReserve: null, nextSalaryDate: null, expectedSalaryMinor: null,
    fixedCommitmentsBeforeSalaryMinor: 0, usualDailySpendMinor: null, balanceOnNextSalaryBeforePurchaseMinor: null,
    balanceAfterPurchaseOnSalaryDateMinor: null, minimumReserveMinor: profile.minimumReserveMinor, gapToSafePurchaseMinor: 0,
    monthlySavingsPotentialMinor: 0, monthsToSave: null, savingsOpportunities: [], upcomingEvents: [], budgetWarnings: [],
    matchingGoal: null, warnings: [],
  };
  if (!Number.isFinite(price) || price <= 0) return { ...base, warnings: ["Enter a valid purchase amount."] };
  const amount = Math.round(price);
  const savings = savingsData(transactions, budgets, goals, today.slice(0, 7));
  const todayMs = day(today), balanceDate = profile.balanceAsOfDate ? day(profile.balanceAsOfDate) : null;
  if (profile.availableBalanceMinor === null || todayMs === null || balanceDate === null || balanceDate > todayMs) {
    const goalGap = savings.matchingGoal ? Math.max(0, amount - savings.matchingGoal.savedMinor) : 0;
    return {
      ...base,
      gapToSafePurchaseMinor: goalGap,
      monthsToSave: savings.monthly > 0 && goalGap > 0 ? Math.ceil(goalGap / savings.monthly) : null,
      savingsOpportunities: savings.opportunities,
      monthlySavingsPotentialMinor: savings.monthly,
      budgetWarnings: savings.budgetWarnings,
      matchingGoal: savings.matchingGoal,
      warnings: ["A current available-balance amount and its date are needed. Recorded income minus expenses is not a bank balance."],
    };
  }
  const age = Math.floor((todayMs - balanceDate) / DAY);
  if (age > 45) return { ...base, status: "stale_balance", balanceAgeDays: age, warnings: ["Your available-balance figure is older than 45 days. Update it before relying on a purchase recommendation."] };
  const adjusted = transactions.filter((x) => x.date > profile.balanceAsOfDate! && x.date <= today && !x.possibleDuplicate)
    .reduce((sum, x) => sum + (x.type === "income" && !x.relatedLoanTransactionId && x.category !== "Loan repayments" ? x.amountMinor : x.type === "expense" ? -x.amountMinor : 0), profile.availableBalanceMinor);
  const horizon = addDays(today, 60), salary = salaryEvents(transactions, profile, today, horizon);
  const commitmentsDue = scheduledCommitments(commitments, transactions, today, horizon);
  const recurring = possibleRecurring(transactions, commitments, today, horizon);
  const events = [...commitmentsDue, ...recurring, ...salary.events];
  const daily = dailySpending(transactions, commitments, today);
  const now = simulate(adjusted, price, today, today, horizon, profile.minimumReserveMinor, daily, events, salary.date);
  const afterPayday = salary.date ? simulate(adjusted, price, salary.date, today, horizon, profile.minimumReserveMinor, daily, events, salary.date) : null;
  const safeNow = now.firstBelow === null;
  const safeAfterPayday = afterPayday !== null && afterPayday.firstBelow === null;
  const status: PurchaseAffordabilityPlan["status"] = safeNow ? "safe_now" : safeAfterPayday ? "wait_for_salary" : "not_safe";
  const gap = Math.max(0, profile.minimumReserveMinor - now.minimum);
  const salaryDate = salary.date;
  const fixedBeforeSalary = salaryDate ? commitmentsDue.filter((x) => x.date > today && x.date < salaryDate).reduce((sum, x) => sum + x.amountMinor, 0) : commitmentsDue.reduce((sum, x) => sum + x.amountMinor, 0);
  const warnings = [
    daily === null ? "There is not enough recent spending history to estimate day-to-day spending before payday." : "Day-to-day spending is estimated from recent complete months and is not a fixed bill.",
    salary.source === "history" ? "The next payday and salary amount are inferred from repeated salary entries, not confirmed by an employer." : "",
    salary.source === "profile" ? "The payday and expected salary amount come from your planning settings and may change." : "",
    salary.source === "unknown" ? "No reliable monthly salary date and amount are available, so no future salary is counted." : "",
    recurring.length ? "Possible recurring payments are estimates and are shown separately from confirmed bills." : "",
  ].filter(Boolean);
  const paydayBalance = afterPayday?.paydayBalance ?? null;
  return {
    ...base, status, adjustedBalanceMinor: Math.round(adjusted), balanceAgeDays: age,
    immediateBalanceAfterPurchaseMinor: Math.round(adjusted - price), minimumProjectedBalanceNowMinor: Math.round(now.minimum),
    firstDateBelowReserve: now.firstBelow, nextSalaryDate: salary.date, expectedSalaryMinor: salary.amount,
    fixedCommitmentsBeforeSalaryMinor: fixedBeforeSalary, usualDailySpendMinor: daily,
    balanceOnNextSalaryBeforePurchaseMinor: paydayBalance === null ? null : Math.round(paydayBalance),
    balanceAfterPurchaseOnSalaryDateMinor: paydayBalance === null ? null : Math.round(paydayBalance - price),
    gapToSafePurchaseMinor: Math.round(gap), monthlySavingsPotentialMinor: savings.monthly,
    monthsToSave: savings.monthly > 0 && gap > 0 ? Math.ceil(gap / savings.monthly) : null,
    savingsOpportunities: savings.opportunities, budgetWarnings: savings.budgetWarnings, matchingGoal: savings.matchingGoal,
    upcomingEvents: events.filter((x) => x.date >= today && x.date <= horizon).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12), warnings,
  };
}
export function parsePurchasePrice(text: string): number | null {
  const normalized = normaliseSpokenMoneyAmounts(text)
    .replace(/[०-९]/g, (digit) => String("०१२३४५६७८९".indexOf(digit)))
    .replace(/\bworld\s+rupees?\b/gi, "rupees");
  const groupedNumber = "(?:\\d{1,3}(?:[\\s,]\\d{3})+|[\\d,]+(?:\\.\\d{1,2})?)";
  const currency = normalized.match(new RegExp("(?:₹|rs\\.?|inr|rupees?)\\s*(" + groupedNumber + ")\\s*(k|thousand|lakh|lac|lakhs|lacs)?", "i"));
  const suffix = normalized.match(new RegExp("(" + groupedNumber + ")\\s*(k|thousand|lakh|lac|lakhs|lacs|rs\\.?|rupees?)\\b", "i"));
  const labelled = normalized.match(new RegExp("\\b(?:for|at|costs?|priced at|price is|worth)\\s*(?:₹\\s*)?(" + groupedNumber + ")\\b", "i"));
  const bare = normalized.trim().match(new RegExp("^[₹\\s]*(" + groupedNumber + ")[\\s₹]*$"));
  const match = currency ?? suffix ?? labelled ?? bare;
  if (!match?.[1]) return null;
  const number = Number(match[1].replace(/[\s,]/g, ""));
  if (!Number.isFinite(number) || number <= 0) return null;
  const unit = (match[2] ?? "").toLowerCase();
  const multiplier = ["k", "thousand"].includes(unit) ? 1000
    : ["lakh", "lac", "lakhs", "lacs"].includes(unit) ? 100000 : 1;
  return parseRupeesToPaise(String(number * multiplier));
}
export function detectFuturePurchaseIdea(text: string): { item: string; amountMinor: number | null } | null {
  const intent = /\b(?:thinking about buying|thinking of buying|thinking to buy|thinking to purchase|want to buy|want to purchase|planning to buy|planning to purchase|planning on buying|plan to buy|plan to purchase|going to buy|about to buy|might buy|may buy|considering buying|should i buy|can i buy|thinking of getting|want to get|planning to get|purchase a|buy a|buy the|get a)\b|(?:खरीदने का सोच|खरीदने की सोच|लेने का सोच|लेने की सोच|खरीदना चाहता|खरीदना चाहती|लूँ क्या|लूं क्या)/i;
  const hinglish = /(?:soch rha|soch rahi|soch raha|soch rahe).{0,30}(?:lene|lena|kharid|buy)|(?:lene|lena|kharidne).{0,30}(?:soch rha|soch rahi|soch raha|soch rahe)/i;
  if (!intent.test(text) && !hinglish.test(text)) return null;
  const amountMinor = parsePurchasePrice(text);
  const item = text
    .replace(intent, " ")
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs)?/gi, " ")
    .replace(/\b[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs|rs\.?|rupees?)\b/gi, " ")
    .replace(/\b(?:for|at|around|about|price|costing|costs?|worth|priced|i['’]?m|i am|i|am|a|the|my|buying|buy|get|thinking|to|going|about|soch|raha|rahi|rahe|rha|rhi|hu|hoon|hun|lene|lena|kharidne|kharidna|ka|ki|ke|main|mein|mai)\b/gi, " ")
    .replace(/(?:मैं|हूँ|हूं|है|हैं|रहा|रही|रहे|का|की|के|लेने|खरीदने|खरीदना|सोच)/g, " ")
    .replace(/[?!.:,;₹]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { item: item.slice(0, 60) || "this purchase", amountMinor };
}
export function buildPurchasePlanReply(plan: PurchaseAffordabilityPlan, language: "en" | "hi" = "en"): string {
  const m = formatMoney, lines: string[] = [];
  if (plan.status === "needs_balance") {
    const goalLine = plan.matchingGoal
      ? language === "hi"
        ? `आपके ${plan.matchingGoal.name} लक्ष्य में ${m(plan.matchingGoal.savedMinor)} सेव हैं। ${plan.purchaseAmountMinor > plan.matchingGoal.savedMinor ? `${m(plan.purchaseAmountMinor - plan.matchingGoal.savedMinor)} और जमा करने होंगे।` : "लक्ष्य में दर्ज बचत इस कीमत को कवर करती है।"} यह जरूरी नहीं कि पूरी राशि आपके खाते में अभी खर्च के लिए उपलब्ध हो।`
        : `Your ${plan.matchingGoal.name} goal shows ${m(plan.matchingGoal.savedMinor)} saved. ${plan.purchaseAmountMinor > plan.matchingGoal.savedMinor ? `You would still need ${m(plan.purchaseAmountMinor - plan.matchingGoal.savedMinor)} toward this price.` : "That goal balance covers the stated price."} Goal savings are not automatically treated as spendable account cash.`
      : "";
    const cuts = plan.savingsOpportunities.slice(0, 2).map((x) =>
      `${x.category}: about ${m(x.possibleMonthlySavingMinor)}/month by trimming ${x.suggestedCutPercent}%.`,
    ).join(" ");
    const timeline = plan.monthsToSave !== null && plan.gapToSafePurchaseMinor > 0
      ? language === "hi" ? `इन विकल्पों से लक्ष्य की कमी लगभग ${plan.monthsToSave} महीने में पूरी हो सकती है।` : `At that savings pace, the goal gap could take about ${plan.monthsToSave} months to cover.`
      : "";
    const balanceLine = language === "hi"
      ? `खरीद की वास्तविक सुरक्षा जाँचने के लिए मुझे आज का उपलब्ध बैलेंस चाहिए। दर्ज आय में से खर्च घटाना बैंक बैलेंस नहीं है। Settings → Money planning में उपलब्ध राशि अपडेट करें।`
      : `To check whether the purchase is actually safe around your bills and payday, I need today's available balance. Recorded income minus expenses is not a bank balance. Update it under Settings → Money planning.`;
    return [goalLine, cuts ? (language === "hi" ? `संभावित बचत: ${cuts}` : `Possible savings: ${cuts}`) : "", timeline, balanceLine].filter(Boolean).join("\n\n");
  }
  if (plan.status === "stale_balance") return language === "hi"
    ? `आपका उपलब्ध बैलेंस ${plan.balanceAgeDays} दिन पुराना है। Settings → Money planning में इसे अपडेट करें।`
    : `Your available-balance figure is ${plan.balanceAgeDays} days old. Update it under Settings → Money planning before relying on this decision.`;
  lines.push(language === "hi"
    ? `${plan.item} की कीमत ${m(plan.purchaseAmountMinor)} है। आज उपलब्ध अनुमानित राशि ${m(plan.adjustedBalanceMinor ?? 0)} है और अभी खरीदने पर ${m(plan.immediateBalanceAfterPurchaseMinor ?? 0)} बचेगा।`
    : `${plan.item} costs ${m(plan.purchaseAmountMinor)}. Your adjusted available funds are ${m(plan.adjustedBalanceMinor ?? 0)}; buying now would leave ${m(plan.immediateBalanceAfterPurchaseMinor ?? 0)} immediately.`);
  if (plan.status === "safe_now") lines.push(language === "hi"
    ? `अगले 60 दिनों में सबसे कम अनुमानित बैलेंस ${m(plan.minimumProjectedBalanceNowMinor ?? 0)} रहेगा। आपका न्यूनतम रिज़र्व ${m(plan.minimumReserveMinor)} है। उपलब्ध रिकॉर्ड के अनुसार अभी खरीद संभव दिखती है।`
    : `The lowest projected balance over the next 60 days is ${m(plan.minimumProjectedBalanceNowMinor ?? 0)} against your reserve of ${m(plan.minimumReserveMinor)}. Buying now looks manageable from the records available.`);
  else if (plan.status === "wait_for_salary") lines.push(language === "hi"
    ? `अभी खरीदने पर ${plan.firstDateBelowReserve} को रिज़र्व से नीचे जा सकते हैं। अगली सैलरी ${plan.nextSalaryDate} को लगभग ${m(plan.expectedSalaryMinor ?? 0)} है। उसके बाद खरीदने पर लगभग ${m(plan.balanceAfterPurchaseOnSalaryDateMinor ?? 0)} बचेंगे।`
    : `Buying now would dip below your reserve on ${plan.firstDateBelowReserve}, leaving a gap of about ${m(plan.gapToSafePurchaseMinor)} before payday. Your next expected salary is ${m(plan.expectedSalaryMinor ?? 0)} on ${plan.nextSalaryDate}; buying after it would leave about ${m(plan.balanceAfterPurchaseOnSalaryDateMinor ?? 0)}.`);
  else lines.push(language === "hi"
    ? `अभी खरीदने पर ${plan.firstDateBelowReserve ?? "आने वाले दिनों"} में रिज़र्व से नीचे जा सकते हैं और अगली सैलरी के बाद भी खरीद सुरक्षित नहीं दिखती। अभी लगभग ${m(plan.gapToSafePurchaseMinor)} अतिरिक्त चाहिए।`
    : `Buying now would fall below your reserve on ${plan.firstDateBelowReserve ?? "an upcoming day"}, and waiting until the next expected payday still does not make it safe. You need about ${m(plan.gapToSafePurchaseMinor)} more.`);
  if (plan.upcomingEvents.length) {
    const upcoming = plan.upcomingEvents.slice(0, 5).map((event) =>
      `${event.name}: ${m(event.amountMinor)} on ${event.date}${event.confidence === "estimated" ? " (estimated)" : ""}`,
    ).join("; ");
    lines.push(language === "hi" ? `आने वाली तारीखें: ${upcoming}।` : `Upcoming cash-flow dates: ${upcoming}.`);
  }
  if (plan.fixedCommitmentsBeforeSalaryMinor > 0) lines.push(language === "hi"
    ? `अगली सैलरी से पहले तय बिल और सब्सक्रिप्शन ${m(plan.fixedCommitmentsBeforeSalaryMinor)} हैं।`
    : `Known bills and subscriptions before the next salary total ${m(plan.fixedCommitmentsBeforeSalaryMinor)}.`);
  if (plan.usualDailySpendMinor !== null) lines.push(language === "hi"
    ? `पिछले महीनों के आधार पर रोज़मर्रा का औसत खर्च लगभग ${m(plan.usualDailySpendMinor)} है। यह अनुमान है।`
    : `Recent day-to-day spending averages about ${m(plan.usualDailySpendMinor)} per day; this is an estimate.`);
  if (plan.budgetWarnings.length) lines.push(language === "hi"
    ? `बजट से ऊपर: ${plan.budgetWarnings.slice(0, 2).map((x) => `${x.category} ${m(x.overByMinor)}`).join(", ")}।`
    : `Budget pressure to review: ${plan.budgetWarnings.slice(0, 2).map((x) => `${x.category} ${m(x.overByMinor)} over`).join(", ")}.`);
  if (plan.savingsOpportunities.length) {
    lines.push(language === "hi"
      ? `संभावित बचत: ${plan.savingsOpportunities.slice(0, 3).map((x) => `${x.category}: औसत ${m(x.averageMonthlySpendMinor)}/माह; लगभग ${m(x.recommendedMonthlyBudgetMinor)} का मासिक बजट रखने से ${m(x.possibleMonthlySavingMinor)}/माह बच सकते हैं`).join("; ")}।`
      : `Possible cuts: ${plan.savingsOpportunities.slice(0, 3).map((x) => `${x.category}: average ${m(x.averageMonthlySpendMinor)}/month; try a monthly cap near ${m(x.recommendedMonthlyBudgetMinor)} and free about ${m(x.possibleMonthlySavingMinor)}/month`).join("; ")}.`);
    if (plan.monthsToSave !== null && plan.status !== "safe_now") lines.push(language === "hi"
      ? `इन कटौतियों से लगभग ${plan.monthsToSave} महीने में जरूरी राशि जमा हो सकती है।`
      : `At that pace, the current gap could take about ${plan.monthsToSave} months to cover.`);
  }
  if (plan.matchingGoal) lines.push(language === "hi"
    ? `${plan.matchingGoal.name} लक्ष्य में ${m(plan.matchingGoal.savedMinor)} सेव और ${m(plan.matchingGoal.remainingMinor)} बाकी हैं। इसे उपलब्ध बैलेंस में अलग से नहीं जोड़ा गया है।`
    : `${plan.matchingGoal.name} shows ${m(plan.matchingGoal.savedMinor)} saved and ${m(plan.matchingGoal.remainingMinor)} left; goal savings are not automatically added to available funds.`);
  for (const warning of plan.warnings) lines.push(language === "hi" ? `ध्यान दें: ${warning}` : `Note: ${warning}`);
  return lines.join("\n\n");
}
