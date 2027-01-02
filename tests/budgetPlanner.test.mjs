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

test("suggests a rounded starting limit from the three preceding complete months only", () => {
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
    monthsObserved: 3,
  }]);
});

test("does not suggest a category without recorded activity in all three months", () => {
  const result = buildBudgetPlanSuggestions([
    expense("oct", "2026-10-05", 50000),
    expense("dec", "2026-12-20", 70000),
  ], [], "2027-01");
  assert.deepEqual(result, []);
});

test("excludes possible duplicates, income and categories already budgeted for the target month", () => {
  const result = buildBudgetPlanSuggestions([
    expense("oct", "2026-10-05", 50000),
    expense("nov", "2026-11-12", 60000),
    expense("dec", "2026-12-20", 70000),
    expense("dup", "2026-10-06", 999999, "Transport", { possibleDuplicate: true }),
    { ...expense("income", "2026-10-07", 800000, "Transport"), type: "income" },
    expense("t1", "2026-10-01", 10000, "Transport"),
    expense("t2", "2026-11-01", 10000, "Transport"),
    expense("t3", "2026-12-01", 10000, "Transport"),
  ], [{ id: "b1", category: "Groceries", limitMinor: 100000, monthKey: "2027-01" }], "2027-01");
  assert.deepEqual(result.map((item) => item.category), ["Transport"]);
});

test("rounds a starting limit up to the next one hundred rupees", () => {
  const result = buildBudgetPlanSuggestions([
    expense("oct", "2026-10-05", 10100),
    expense("nov", "2026-11-12", 10500),
    expense("dec", "2026-12-20", 10900),
  ], [], "2027-01");
  assert.equal(result[0].averageMonthlySpendMinor, 10500);
  assert.equal(result[0].suggestedLimitMinor, 20000);
});
