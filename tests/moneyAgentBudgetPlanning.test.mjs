import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFallbackMoneyAnswer,
  buildMoneyAgentSnapshot,
  runMoneyAgentTool,
} from "../src/lib/money-agent.ts";

function expense(id, date, amountMinor) {
  return {
    id, type: "expense", amountMinor, currency: "INR", description: "Groceries",
    category: "Groceries", date, paymentMethod: "cash", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false,
  };
}

test("Pip gives reviewable category budget limits from three months of recorded history", () => {
  const snapshot = buildMoneyAgentSnapshot([
    expense("oct", "2026-10-05", 50000),
    expense("nov", "2026-11-12", 60000),
    expense("dec", "2026-12-20", 70000),
  ], [], [], [], "2027-01");
  const result = runMoneyAgentTool("budget_monitor", snapshot);
  assert.ok(result.some((line) => line.includes("Groceries")));
  assert.ok(result.some((line) => line.includes("600") && line.includes("starting limit")));
  assert.match(buildFallbackMoneyAnswer("Help me plan a monthly budget", snapshot), /three complete months/i);
});

test("Pip can explain an early budget estimate from only one week of data", () => {
  const snapshot = buildMoneyAgentSnapshot([
    expense("jan-27", "2027-01-27", 12000),
    expense("jan-30", "2027-01-30", 18000),
    expense("feb-02", "2027-02-02", 12000),
  ], [], [], [], "2027-02");
  const result = runMoneyAgentTool("budget_monitor", snapshot);
  assert.ok(result.some((line) => line.includes("7 days of recorded activity")));
  assert.match(buildFallbackMoneyAnswer("Help me plan a monthly budget", snapshot), /7 days of recorded activity/i);
});
