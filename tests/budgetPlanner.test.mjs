import assert from "node:assert/strict";
import test from "node:test";
import { buildBudgetPlanSuggestions } from "../src/lib/budget-planner.ts";

function expense(id, date, amountMinor, category = "Groceries", overrides = {}) {
  return {
    id, type: "expense", amountMinor, currency: "INR", description: category,
    category, date, paymentMethod: "cash", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false, ...overrides,
  };
}

test("prefers three complete months of category history when available", () => {
  const result = buildBudgetPlanSuggestions([
    expense("oct", "2026-10-05", 50000),
    expense("nov", "2026-11-12", 60000),
    expense("dec", "2026-12-20", 70000),
    expense("jan", "2027-01-02", 900000),
  ], [], "2027-01");
  assert.deepEqual(result, [{
    category: "Groceries",
    averageMonthlySpendMinor: 60000,
    suggestedLimitMinor: 60000,
    basis: "three_month_history",
    observedDays: null,
    periodStartDate: "2026-10-01",
    periodEndDate: "2026-12-31",
  }]);
});

test("uses one week of recorded activity as an early monthly estimate", () => {
  const result = buildBudgetPlanSuggestions([
    expense("first", "2027-01-27", 12000),
    expense("second", "2027-01-30", 18000),
    expense("third", "2027-02-02", 12000),
  ], [], "2027-02");
  assert.equal(result.length, 1);
  assert.equal(result[0].category, "Groceries");
  assert.equal(result[0].basis, "recent_activity");
  assert.equal(result[0].observedDays, 7);
  assert.equal(result[0].averageMonthlySpendMinor, 180000);
  assert.equal(result[0].suggestedLimitMinor, 180000);
});

test("uses three to four weeks of recorded activity without waiting for three months", () => {
  const result = buildBudgetPlanSuggestions([
    expense("jan-1", "2027-01-06", 20000),
    expense("jan-2", "2027-01-18", 30000),
    expense("feb-1", "2027-02-02", 20000),
  ], [], "2027-02");
  assert.equal(result.length, 1);
  assert.equal(result[0].basis, "recent_activity");
  assert.equal(result[0].observedDays, 28);
  assert.equal(result[0].averageMonthlySpendMinor, 75000);
  assert.equal(result[0].suggestedLimitMinor, 80000);
});

test("does not project less than seven days of recorded activity", () => {
  const result = buildBudgetPlanSuggestions([
    expense("one", "2027-01-28", 50000),
    expense("two", "2027-02-02", 50000),
  ], [], "2027-02");
  assert.deepEqual(result, []);
});

test("excludes possible duplicates, income and categories already budgeted for the target month", () => {
  const result = buildBudgetPlanSuggestions([
    expense("oct", "2026-10-05", 50000),
    expense("nov", "2026-11-12", 60000),
    expense("dec", "2026-12-20", 70000),
    expense("dup", "2026-12-21", 999999, "Transport", { possibleDuplicate: true }),
    { ...expense("income", "2026-12-22", 800000, "Transport"), type: "income" },
    expense("t1", "2026-12-23", 10000, "Transport"),
    expense("t2", "2026-12-29", 10000, "Transport"),
  ], [{ id: "b1", category: "Transport", limitMinor: 100000, monthKey: "2027-01" }], "2027-01");
  assert.deepEqual(result.map((item) => item.category), ["Groceries"]);
});

test("one-day-only history does not create a false monthly budget", () => {
  const result = buildBudgetPlanSuggestions([
    expense("one-a", "2027-02-02", 10100),
    expense("one-b", "2027-02-02", 10900),
  ], [], "2027-02");
  assert.equal(result.length, 0);
});
