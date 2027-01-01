import assert from "node:assert/strict";
import test from "node:test";
import {
  getMascotActionForTool,
  shouldShowPipCompanion,
} from "../src/features/assistant/mascot-behavior.ts";
import { parseRecentPipTopics } from "../src/features/assistant/recent-topics.ts";

test("Pip counts money for spending, bill, budget and forecast questions", () => {
  for (const tool of ["monthly_overview", "category_comparison", "bill_tracker", "budget_monitor", "spending_forecast"]) {
    assert.equal(getMascotActionForTool(tool), "counting", tool);
  }
});

test("Pip flips a gold coin for savings-goal questions", () => {
  assert.equal(getMascotActionForTool("savings_planner"), "coin-toss");
});

test("Pip reviews a ledger for recurring-payment and anomaly questions", () => {
  assert.equal(getMascotActionForTool("recurring_detector"), "reviewing");
  assert.equal(getMascotActionForTool("anomaly_monitor"), "reviewing");
});

test("floating Pip appears only on authenticated app routes when enabled", () => {
  assert.equal(shouldShowPipCompanion("/app/overview", true, true), true);
  assert.equal(shouldShowPipCompanion("/app/transactions", true, true), true);
  assert.equal(shouldShowPipCompanion("/app/settings", true, true), true);
  assert.equal(shouldShowPipCompanion("/app/overview", true, false), false);
  assert.equal(shouldShowPipCompanion("/app/overview", false, true), false);
  assert.equal(shouldShowPipCompanion("/", true, true), false);
  assert.equal(shouldShowPipCompanion("/preview", true, true), false);
  assert.equal(shouldShowPipCompanion("/login", true, true), false);
});

test("loads only known recent Money Guide topic labels", () => {
  assert.deepEqual(
    parseRecentPipTopics(JSON.stringify(["bill_tracker", "savings_planner", "unknown", 12])),
    ["bill_tracker", "savings_planner"],
  );
});

test("ignores malformed saved topic data", () => {
  assert.deepEqual(parseRecentPipTopics("{not-json"), []);
  assert.deepEqual(parseRecentPipTopics(null), []);
});
