import assert from "node:assert/strict";
import test from "node:test";
import type { Commitment, Transaction } from "../src/types/finance.ts";
import {
  detectRecurringPayments,
  detectSpendingAnomalies,
  forecastNextMonthExpenses,
} from "../src/lib/financial-intelligence.ts";

function transaction(
  id: string,
  date: string,
  amountRupees: number,
  category = "Groceries",
  merchant = "Local Store",
): Transaction {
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

function commitment(overrides: Partial<Commitment> = {}): Commitment {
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

  assert.equal(anomalies.length, 1);
  assert.equal(anomalies[0]?.type, "transaction_outlier");
  assert.equal(anomalies[0]?.transactionId, "grocery-spike");
  assert.ok(anomalies[0]!.differenceMinor >= 235000);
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
  assert.deepEqual(forecast.excludedRecurringTransactionIds, ["netflix-oct", "netflix-nov", "netflix-dec"]);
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
