import assert from "node:assert/strict";
import test from "node:test";
import {
  selectMoneyAgentTool,
  buildMoneyAgentSnapshot,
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

function moneyTransaction(id, date, amountMinor, category, merchant) {
  return {
    id,
    type: "expense",
    amountMinor,
    currency: "INR",
    description: merchant,
    merchant,
    category,
    date,
    paymentMethod: "upi",
    source: "manual",
    verificationStatus: "user_entered",
    hasReceipt: false,
  };
}

function housingCommitment() {
  return {
    id: "rent",
    name: "Rent",
    kind: "bill",
    category: "Housing",
    expectedAmountMinor: 1000000,
    amountMode: "fixed",
    frequency: "monthly",
    nextDueDate: "2027-01-15",
    status: "active",
    merchant: "Landlord Rent",
    history: [],
  };
}

test("calculates actual plus upcoming budget commitments", () => {
  const snapshot = buildMoneyAgentSnapshot(
    [moneyTransaction("other-expense", "2027-01-04", 500000, "Housing", "Home repair")],
    [housingCommitment()],
    [{ id: "housing-budget", category: "Housing", limitMinor: 2000000, monthKey: "2027-01" }],
    [],
    "2027-01",
  );

  assert.equal(snapshot.budgets[0]?.spentMinor, 500000);
  assert.equal(snapshot.budgets[0]?.upcomingCommitmentsMinor, 1000000);
  assert.equal(snapshot.budgets[0]?.committedMinor, 1500000);
  assert.equal(snapshot.budgets[0]?.remainingAfterCommitmentsMinor, 500000);
});

test("does not add a scheduled bill twice after a matching payment is recorded", () => {
  const snapshot = buildMoneyAgentSnapshot(
    [moneyTransaction("rent-paid", "2027-01-10", 1000000, "Housing", "Landlord Rent")],
    [housingCommitment()],
    [{ id: "housing-budget", category: "Housing", limitMinor: 2000000, monthKey: "2027-01" }],
    [],
    "2027-01",
  );

  assert.equal(snapshot.budgets[0]?.spentMinor, 1000000);
  assert.equal(snapshot.budgets[0]?.upcomingCommitmentsMinor, 0);
  assert.equal(snapshot.budgets[0]?.committedMinor, 1000000);
});
