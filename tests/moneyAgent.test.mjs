import assert from "node:assert/strict";
import test from "node:test";
import {
  selectMoneyAgentTool,
} from "../src/lib/money-agent.ts";

test("routes subscription discovery questions to the recurring detector", () => {
  assert.equal(
    selectMoneyAgentTool("Which subscriptions am I paying for?"),
    "recurring_detector",
  );
});

test("routes unusual-spending questions to the anomaly monitor", () => {
  assert.equal(
    selectMoneyAgentTool("Did I have any unusual spending this month?"),
    "anomaly_monitor",
  );
});

test("routes future-expense questions to the forecast engine", () => {
  assert.equal(
    selectMoneyAgentTool("Predict my expenses for next month"),
    "spending_forecast",
  );
});
