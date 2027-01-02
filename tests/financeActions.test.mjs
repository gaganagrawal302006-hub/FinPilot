import assert from "node:assert/strict";
import test from "node:test";
import { findTransactionTarget, parsePipFinanceAction } from "../src/features/assistant/finance-actions.ts";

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


test("parses an explicit transaction amount correction", () => {
  const result = parsePipFinanceAction("Update my tea expense to ₹50", "2027-01-02", "2027-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.draft.kind, "transaction");
  assert.equal(result.draft.operation, "update");
  assert.equal(result.draft.targetName, "tea");
  assert.equal(result.draft.amountMinor, 5000);
});

test("recognises a Hindi voice request to update a coffee record", () => {
  const result = parsePipFinanceAction("₹50 की कॉफी एंटी अपडेट कर दो", "2027-01-02", "2027-01", null, "hi");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.draft.kind, "transaction");
    assert.equal(result.draft.operation, "update");
    assert.equal(result.draft.targetName, "coffee");
    assert.equal(result.draft.amountMinor, 5000);
  }
});

test("matches an existing expense by a natural-language date", () => {
  const result = parsePipFinanceAction(
    "Change my vegetables entry on 29 December 2026 to ₹50",
    "2027-01-02",
    "2027-01",
  );
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.draft.targetName, "vegetables");
    assert.equal(result.draft.recordDate, "2026-12-29");
    assert.equal(result.draft.amountMinor, 5000);
  }
});

test("matches yesterday's transaction by date when the description is supplied", () => {
  const result = parsePipFinanceAction(
    "Change yesterday's vegetables entry to ₹50",
    "2027-01-02",
    "2027-01",
  );
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.draft.targetName, "vegetables");
    assert.equal(result.draft.recordDate, "2027-01-01");
    assert.equal(result.draft.amountMinor, 5000);
  }
});

test("can target the only transaction on a date when the user calls it simply 'the entry'", () => {
  const result = parsePipFinanceAction(
    "Change the entry on 29 December 2026 to ₹50",
    "2027-01-02",
    "2027-01",
  );
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.draft.targetName, undefined);
    assert.equal(result.draft.recordDate, "2026-12-29");
    assert.equal(result.draft.amountMinor, 5000);
  }
});

test("deduplicates repeated correction amounts but asks about conflicting amounts", () => {
  const repeated = parsePipFinanceAction("₹50 की कॉफी एंट्री अपडेट कर दो, मैंने ₹50 खर्च की थी", "2027-01-02", "2027-01", null, "hi");
  assert.equal(repeated.kind, "ready");
  if (repeated.kind === "ready") assert.equal(repeated.draft.amountMinor, 5000);

  const conflicting = parsePipFinanceAction("₹50 और ₹60 की कॉफी एंट्री अपडेट कर दो", "2027-01-02", "2027-01", null, "hi");
  assert.equal(conflicting.kind, "pending");
  if (conflicting.kind === "pending") assert.match(conflicting.question, /अलग-अलग नई राशियाँ/);
});

test("preserves the coffee target when a Hindi correction is clarified in a second message", () => {
  const first = parsePipFinanceAction("₹50 की कॉफी एंटी अपडेट कर दो", "2027-01-02", "2027-01", null, "hi");
  assert.equal(first.kind, "ready");
  if (first.kind !== "ready") return;

  const second = parsePipFinanceAction("रिकॉर्ड अपडेट कर दो ₹50 का की मैंने ₹50 में खर्च की है", "2027-01-02", "2027-01", first.draft, "hi");
  assert.equal(second.kind, "ready");
  if (second.kind === "ready") {
    assert.equal(second.draft.targetName, "coffee");
    assert.equal(second.draft.amountMinor, 5000);
  }
});

test("updates a transaction category only when the user explicitly asks", () => {
  const result = parsePipFinanceAction("Change the category of my tea expense to Groceries", "2027-01-02", "2027-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.draft.targetName, "tea");
  assert.equal(result.draft.category, "Groceries");
  assert.equal(result.draft.amountMinor, undefined);
});

test("does not guess which repeated transaction to update", () => {
  const base = {
    type: "expense", amountMinor: 5000, currency: "INR", description: "Tea stall",
    merchant: "Tea stall", category: "Food and drinks", paymentMethod: "cash",
    source: "manual", verificationStatus: "user_entered", hasReceipt: false,
  };
  const transactions = [
    { ...base, id: "tea-1", date: "2027-01-01" },
    { ...base, id: "tea-2", date: "2027-01-02" },
  ];
  const draft = { kind: "transaction", operation: "update", monthKey: "2027-01", targetName: "tea" };
  assert.equal(findTransactionTarget(draft, transactions), null);
  assert.equal(findTransactionTarget({ ...draft, recordDate: "2027-01-02" }, transactions)?.id, "tea-2");
});



test("asks for the new total instead of applying a budget increase as an absolute amount", () => {
  const result = parsePipFinanceAction("Increase my Groceries budget by ₹500", "2027-01-02", "2027-01");
  assert.equal(result.kind, "pending");
  assert.equal(result.draft.relativeAmountChange, true);
  assert.equal(result.draft.amountMinor, undefined);
  assert.match(result.question, /new total/i);
  const clarified = parsePipFinanceAction("₹5,000", "2027-01-02", "2027-01", result.draft);
  assert.equal(clarified.kind, "ready");
  assert.equal(clarified.draft.amountMinor, 500000);
});

test("asks for the new goal target when the user says to increase it by a delta", () => {
  const result = parsePipFinanceAction("Increase my Laptop goal by ₹5,000", "2027-01-02", "2027-01");
  assert.equal(result.kind, "pending");
  assert.equal(result.draft.relativeAmountChange, true);
  assert.equal(result.draft.targetName, "Laptop");
  assert.equal(result.draft.amountMinor, undefined);
  assert.match(result.question, /new total/i);
});


test("asks for a new total before changing a subscription by a delta", () => {
  const result = parsePipFinanceAction("Increase my Netflix subscription by ₹100", "2027-01-02", "2027-01");
  assert.equal(result.kind, "pending");
  assert.equal(result.draft.kind, "commitment");
  assert.equal(result.draft.operation, "update");
  assert.equal(result.draft.targetName, "Netflix");
  assert.equal(result.draft.relativeAmountChange, true);
  assert.equal(result.draft.amountMinor, undefined);
  assert.match(result.question, /new total/i);

  const clarified = parsePipFinanceAction("₹599", "2027-01-02", "2027-01", result.draft);
  assert.equal(clarified.kind, "ready");
  assert.equal(clarified.draft.amountMinor, 59900);
});


test("does not merge a new finance question into an unfinished bill action", () => {
  const pending = parsePipFinanceAction("Add a subscription for ₹499 monthly due 2027-01-20", "2027-01-02", "2027-01");
  assert.equal(pending.kind, "pending");
  assert.equal(pending.draft.kind, "commitment");
  assert.equal(pending.draft.name, undefined);

  const question = parsePipFinanceAction("Where did I spend the most this month?", "2027-01-02", "2027-01", pending.draft);
  assert.equal(question.kind, "not-action");

  const expense = parsePipFinanceAction("I spent ₹40 on tea", "2027-01-02", "2027-01", pending.draft);
  assert.equal(expense.kind, "not-action");
});

test("does not use acknowledgements as finance record names", () => {
  const pending = parsePipFinanceAction("Add a subscription for ₹499 monthly due 2027-01-20", "2027-01-02", "2027-01");
  assert.equal(pending.kind, "pending");

  const acknowledgement = parsePipFinanceAction("Thanks", "2027-01-02", "2027-01", pending.draft);
  assert.equal(acknowledgement.kind, "pending");
  assert.equal(acknowledgement.draft.name, undefined);
});
