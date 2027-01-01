import assert from "node:assert/strict";
import test from "node:test";
import {
  detectRecurringPayments,
  detectSpendingAnomalies,
  forecastNextMonthExpenses,
  projectSavingsGoals,
} from "../src/lib/financial-intelligence.ts";

function transaction(
  id,
  date,
  amountRupees,
  category = "Groceries",
  merchant = "Local Store",
) {
  return {
    id,
    type: "expense",
    amountMinor: amountRupees * 100,
    currency: "INR",
    description: merchant,
    merchant,
    category,
    date,
    paymentMethod: "upi",
    source: "statement",
    verificationStatus: "statement_imported",
    hasReceipt: false,
  };
}

function commitment(overrides = {}) {
  return {
    id: "commitment-netflix",
    name: "Netflix",
    kind: "subscription",
    category: "Subscriptions",
    expectedAmountMinor: 49900,
    amountMode: "fixed",
    frequency: "monthly",
    nextDueDate: "2027-01-05",
    status: "active",
    merchant: "Netflix",
    history: [],
    ...overrides,
  };
}

test("detects a monthly recurring subscription only after three consistent payments", () => {
  const transactions = [
    transaction("netflix-oct", "2026-10-05", 499, "Subscriptions", "Netflix"),
    transaction("netflix-nov", "2026-11-05", 499, "Subscriptions", "Netflix"),
    transaction("netflix-dec", "2026-12-05", 499, "Subscriptions", "Netflix"),
  ];

  const candidates = detectRecurringPayments(transactions);

  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.frequency, "monthly");
  assert.equal(candidates[0]?.suggestedKind, "subscription");
  assert.equal(candidates[0]?.expectedAmountMinor, 49900);
  assert.equal(candidates[0]?.occurrences, 3);
  assert.deepEqual(candidates[0]?.transactionIds, ["netflix-oct", "netflix-nov", "netflix-dec"]);
});

test("does not call two similar purchases a recurring payment", () => {
  const candidates = detectRecurringPayments([
    transaction("coffee-oct", "2026-10-05", 80, "Food and drinks", "Campus Cafe"),
    transaction("coffee-nov", "2026-11-05", 80, "Food and drinks", "Campus Cafe"),
  ]);

  assert.equal(candidates.length, 0);
});

test("detects an unusually large transaction against the user's prior category history", () => {
  const history = [
    transaction("grocery-aug", "2026-08-03", 120),
    transaction("grocery-sep", "2026-09-03", 150),
    transaction("grocery-oct", "2026-10-03", 130),
    transaction("grocery-nov", "2026-11-03", 140),
    transaction("grocery-dec", "2026-12-03", 125),
  ];
  const current = transaction("grocery-spike", "2027-01-01", 2500);
  const anomalies = detectSpendingAnomalies([...history, current], "2027-01");

  const outlier = anomalies.find((item) => item.type === "transaction_outlier");
  assert.ok(outlier);
  assert.equal(outlier.transactionId, "grocery-spike");
  assert.ok(outlier.differenceMinor >= 235000);
});

test("detects a category-level spending spike even when no single purchase is an outlier", () => {
  const history = [
    transaction("aug-a", "2026-08-01", 150),
    transaction("aug-b", "2026-08-03", 150),
    transaction("sep-a", "2026-09-01", 150),
    transaction("sep-b", "2026-09-03", 150),
    transaction("oct-a", "2026-10-01", 150),
    transaction("oct-b", "2026-10-03", 150),
    transaction("nov-a", "2026-11-01", 150),
    transaction("nov-b", "2026-11-03", 150),
    transaction("dec-a", "2026-12-01", 150),
    transaction("dec-b", "2026-12-03", 150),
  ];
  const current = [
    transaction("jan-a", "2027-01-01", 1200),
    transaction("jan-b", "2027-01-02", 900),
  ];
  const anomalies = detectSpendingAnomalies([...history, ...current], "2027-01");

  assert.ok(anomalies.some((item) => item.type === "category_spike" && item.category === "Groceries"));
});

test("forecasts next-month spending without double-counting a matched recurring commitment", () => {
  const transactions = [
    transaction("netflix-oct", "2026-10-05", 499, "Subscriptions", "Netflix"),
    transaction("netflix-nov", "2026-11-05", 499, "Subscriptions", "Netflix"),
    transaction("netflix-dec", "2026-12-05", 499, "Subscriptions", "Netflix"),
    transaction("grocery-oct", "2026-10-10", 10000),
    transaction("grocery-nov", "2026-11-10", 10000),
    transaction("grocery-dec", "2026-12-10", 10000),
  ];

  const forecast = forecastNextMonthExpenses(
    transactions,
    [commitment()],
    "2027-01",
  );

  assert.equal(forecast.nextMonthKey, "2027-02");
  assert.equal(forecast.baseForecastMinor, 1000000);
  assert.equal(forecast.scheduledCommitmentsMinor, 49900);
  assert.equal(forecast.totalForecastMinor, 1049900);
  assert.deepEqual([...forecast.excludedRecurringTransactionIds].sort(), ["netflix-dec", "netflix-nov", "netflix-oct"]);
  assert.ok(forecast.categories.every((item) => item.category !== "Subscriptions"));
});

test("does not produce an expense forecast from fewer than three months of records", () => {
  const forecast = forecastNextMonthExpenses(
    [
      transaction("nov-grocery", "2026-11-10", 1000),
      transaction("dec-grocery", "2026-12-10", 1000),
    ],
    [],
    "2027-01",
  );

  assert.equal(forecast.baseForecastMinor, null);
  assert.equal(forecast.totalForecastMinor, null);
  assert.equal(forecast.confidence, "insufficient_data");
});

function goal(overrides = {}) {
  return {
    id: "goal-emergency",
    name: "Emergency fund",
    targetMinor: 3000000,
    currentMinor: 1000000,
    targetDate: "2027-03-31",
    status: "active",
    ...overrides,
  };
}

function incomeTransaction(id, date, amountRupees) {
  return {
    ...transaction(id, date, amountRupees, "Salary", "Employer"),
    type: "income",
    category: "Salary",
  };
}

test("projects a savings goal when recorded monthly surplus supports the required pace", () => {
  const history = [];
  for (const month of ["2026-10", "2026-11", "2026-12"]) {
    history.push(incomeTransaction(`income-${month}`, `${month}-01`, 20000));
    history.push(transaction(`spend-${month}`, `${month}-10`, 10000));
  }

  const [projection] = projectSavingsGoals([goal()], history, "2027-01");

  assert.equal(projection.monthsRemaining, 3);
  assert.equal(projection.remainingMinor, 2000000);
  assert.equal(projection.requiredMonthlySavingMinor, 666667);
  assert.equal(projection.averageMonthlySurplusMinor, 1000000);
  assert.equal(projection.status, "on_track");
});

test("marks a savings goal at risk when required monthly saving exceeds recorded surplus", () => {
  const history = [];
  for (const month of ["2026-10", "2026-11", "2026-12"]) {
    history.push(incomeTransaction(`income-${month}`, `${month}-01`, 20000));
    history.push(transaction(`spend-${month}`, `${month}-10`, 10000));
  }

  const [projection] = projectSavingsGoals(
    [goal({ targetMinor: 10000000, currentMinor: 0, targetDate: "2027-02-28" })],
    history,
    "2027-01",
  );

  assert.equal(projection.requiredMonthlySavingMinor, 5000000);
  assert.equal(projection.status, "at_risk");
});

test("does not claim goal feasibility when fewer than three complete months are available", () => {
  const history = [
    incomeTransaction("income-nov", "2026-11-01", 20000),
    transaction("spend-nov", "2026-11-10", 10000),
    incomeTransaction("income-dec", "2026-12-01", 20000),
    transaction("spend-dec", "2026-12-10", 10000),
  ];

  const [projection] = projectSavingsGoals([goal()], history, "2027-01");

  assert.equal(projection.monthsObserved, 2);
  assert.equal(projection.averageMonthlySurplusMinor, null);
  assert.equal(projection.status, "insufficient_data");
});
