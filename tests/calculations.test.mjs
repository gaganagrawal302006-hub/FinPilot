import assert from "node:assert/strict";
import test from "node:test";
import { calculateBudgetUsage, calculateCategoryBreakdown } from "../src/lib/calculations.ts";

function transaction(id, date, amountMinor, category) {
  return {
    id, type: "expense", amountMinor, currency: "INR", description: "Coffee",
    category, date, paymentMethod: "cash", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false,
  };
}

test("category breakdown and budget usage combine legacy food category labels", () => {
  const transactions = [
    transaction("legacy", "2027-01-01", 5000, "Food & Dining"),
    transaction("canonical", "2027-01-02", 7000, "Food and drinks"),
  ];

  const breakdown = calculateCategoryBreakdown(transactions, "2027-01");
  assert.equal(breakdown.length, 1);
  assert.equal(breakdown[0]?.category, "Food and drinks");
  assert.equal(breakdown[0]?.amountMinor, 12000);

  const usage = calculateBudgetUsage([
    { id: "budget", category: "Food and drinks", limitMinor: 10000, monthKey: "2027-01" },
  ], transactions, "2027-01");
  assert.equal(usage[0]?.spentMinor, 12000);
  assert.equal(usage[0]?.remainingMinor, -2000);
});
