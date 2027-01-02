import assert from "node:assert/strict";
import test from "node:test";
import { parsePipFinanceAction } from "../src/features/assistant/finance-actions.ts";

test("parses an explicit spending budget command", () => {
  const result = parsePipFinanceAction("Set my Groceries budget to ₹5,000 this month", "2027-01-02", "2027-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.draft.kind, "budget");
  assert.equal(result.draft.category, "Groceries");
  assert.equal(result.draft.amountMinor, 500000);
  assert.equal(result.draft.monthKey, "2027-01");
});

test("asks only for the missing budget amount and accepts the follow-up", () => {
  const first = parsePipFinanceAction("Set a budget for Transport", "2027-01-02", "2027-01");
  assert.equal(first.kind, "pending");
  assert.equal(first.draft.category, "Transport");
  assert.match(first.question, /amount/i);
  const second = parsePipFinanceAction("₹2,500", "2027-01-02", "2027-01", first.draft);
  assert.equal(second.kind, "ready");
  assert.equal(second.draft.amountMinor, 250000);
  assert.equal(second.draft.category, "Transport");
});

test("parses a subscription with the required schedule", () => {
  const result = parsePipFinanceAction("Add Netflix subscription for ₹499 monthly due 2027-01-20", "2027-01-02", "2027-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.draft.kind, "commitment");
  assert.equal(result.draft.name, "Netflix");
  assert.equal(result.draft.commitmentKind, "subscription");
  assert.equal(result.draft.amountMinor, 49900);
  assert.equal(result.draft.frequency, "monthly");
  assert.equal(result.draft.dueDate, "2027-01-20");
});

test("parses a savings goal without confusing its target with current savings", () => {
  const result = parsePipFinanceAction("Create a savings goal for laptop with target ₹80,000 by 2027-12-31", "2027-01-02", "2027-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.draft.kind, "goal");
  assert.equal(result.draft.name, "laptop");
  assert.equal(result.draft.amountMinor, 8000000);
  assert.equal(result.draft.targetDate, "2027-12-31");
});

test("does not treat financial questions as write actions", () => {
  assert.equal(parsePipFinanceAction("Which subscriptions am I paying for?", "2027-01-02", "2027-01").kind, "not-action");
  assert.equal(parsePipFinanceAction("How much of my budget is already committed?", "2027-01-02", "2027-01").kind, "not-action");
  assert.equal(parsePipFinanceAction("Where did I spend the most this month?", "2027-01-02", "2027-01").kind, "not-action");
});

test("allows the user to cancel an incomplete finance action", () => {
  const first = parsePipFinanceAction("Add a budget for Groceries", "2027-01-02", "2027-01");
  assert.equal(first.kind, "pending");
  assert.equal(parsePipFinanceAction("cancel", "2027-01-02", "2027-01", first.draft).kind, "cancelled");
});
