import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePurchaseAffordability,
  detectFuturePurchaseIdea,
  parsePurchasePrice,
} from "../src/features/assistant/purchase-planner.ts";

const profile = {
  availableBalanceMinor: 1_510_000,
  balanceAsOfDate: "2027-01-02",
  minimumReserveMinor: 0,
  salaryPaydayDay: 5,
  expectedSalaryMinor: 5_000_000,
};

const subscription = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Video subscription",
  kind: "subscription",
  category: "Subscriptions",
  expectedAmountMinor: 50_000,
  amountMode: "fixed",
  frequency: "monthly",
  nextDueDate: "2027-01-03",
  status: "active",
  history: [],
};

test("asks for the cost of a future purchase rather than recording it as an expense", () => {
  const idea = detectFuturePurchaseIdea("I'm thinking about buying a PS5");
  assert.equal(idea?.item.toLowerCase(), "ps5");
  assert.equal(idea?.amountMinor, null);
});

test("recognises a near-future purchase statement as a planning question", () => {
  const idea = detectFuturePurchaseIdea("I am going to buy a phone for 25k");
  assert.equal(idea?.item.toLowerCase(), "phone");
  assert.equal(idea?.amountMinor, 2_500_000);
});

test("understands a common Hinglish future-purchase phrase", () => {
  const idea = detectFuturePurchaseIdea("mai soch rha hu ps5 lene ka");
  assert.equal(idea?.item.toLowerCase(), "ps5");
});

test("parses rupee amounts, k suffixes and rupee-suffix spelling", () => {
  assert.equal(parsePurchasePrice("₹15,000"), 1_500_000);
  assert.equal(parsePurchasePrice("50k"), 5_000_000);
  assert.equal(parsePurchasePrice("15000rs"), 1_500_000);
  assert.equal(parsePurchasePrice("World Rupees 15 000"), 1_500_000);
  assert.equal(parsePurchasePrice("₹15 000"), 1_500_000);
});

test("recommends waiting when a purchase now would consume money needed for a bill before payday", () => {
  const plan = calculatePurchaseAffordability(
    "PS5",
    1_500_000,
    [],
    [subscription],
    [],
    [],
    profile,
    "2027-01-02",
  );
  assert.equal(plan.status, "wait_for_salary");
  assert.equal(plan.adjustedBalanceMinor, 1_510_000);
  assert.equal(plan.immediateBalanceAfterPurchaseMinor, 10_000);
  assert.equal(plan.firstDateBelowReserve, "2027-01-03");
  assert.equal(plan.nextSalaryDate, "2027-01-05");
  assert.equal(plan.fixedCommitmentsBeforeSalaryMinor, 50_000);
  assert.equal(plan.balanceAfterPurchaseOnSalaryDateMinor, 4_960_000);
});

test("infers the next payday only when repeated salary entries support it", () => {
  const salaryTransactions = [
    { id: "00000000-0000-4000-8000-000000000011", type: "income", amountMinor: 5_000_000, currency: "INR", description: "Salary", category: "Salary", date: "2026-11-05", paymentMethod: "bank_transfer", source: "manual", verificationStatus: "user_entered", hasReceipt: false },
    { id: "00000000-0000-4000-8000-000000000012", type: "income", amountMinor: 5_000_000, currency: "INR", description: "Salary", category: "Salary", date: "2026-12-05", paymentMethod: "bank_transfer", source: "manual", verificationStatus: "user_entered", hasReceipt: false },
  ];
  const inferred = calculatePurchaseAffordability("Laptop", 2_000_000, salaryTransactions, [], [], [], {
    ...profile, salaryPaydayDay: null, expectedSalaryMinor: null,
  }, "2027-01-02");
  assert.equal(inferred.nextSalaryDate, "2027-01-05");
  assert.equal(inferred.expectedSalaryMinor, 5_000_000);
  assert.ok(inferred.warnings.some((warning) => warning.includes("inferred")));
});

test("requires an explicitly entered available balance and never substitutes recorded surplus", () => {
  const plan = calculatePurchaseAffordability("PS5", 1_500_000, [], [subscription], [], [], {
    ...profile, availableBalanceMinor: null, balanceAsOfDate: null,
  }, "2027-01-02");
  assert.equal(plan.status, "needs_balance");
});

test("uses a confirmed bill-payment link even when transaction text differs", () => {
  const payment = {
    id: "00000000-0000-4000-8000-000000000099",
    type: "expense",
    amountMinor: 50_000,
    currency: "INR",
    description: "Monthly autopay",
    category: "Other",
    date: "2027-01-02",
    paymentMethod: "upi",
    source: "manual",
    verificationStatus: "user_entered",
    hasReceipt: false,
  };
  const linkedSubscription = {
    ...subscription,
    history: [{
      id: "paid-1",
      date: payment.date,
      billedMinor: payment.amountMinor,
      status: "paid",
      transactionId: payment.id,
    }],
  };
  const plan = calculatePurchaseAffordability(
    "PS5", 1_500_000, [payment], [linkedSubscription], [], [], profile, "2027-01-02",
  );
  assert.equal(plan.fixedCommitmentsBeforeSalaryMinor, 0);
  assert.equal(plan.firstDateBelowReserve, null);
});
