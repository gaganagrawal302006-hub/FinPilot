import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCommitmentPaymentEntry,
  getCommitmentPaymentCandidates,
} from "../src/features/commitments/payment-reconciliation.ts";

function expense(id, date, amountMinor, category = "Bills and utilities", merchant = "Airtel Broadband") {
  return {
    id, type: "expense", amountMinor, currency: "INR", description: merchant,
    merchant, category, date, paymentMethod: "upi", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false,
  };
}

function commitment(overrides = {}) {
  return {
    id: "bill-1", name: "Home broadband", kind: "bill",
    category: "Bills and utilities", expectedAmountMinor: 99900,
    amountMode: "fixed", frequency: "monthly", nextDueDate: "2027-01-15",
    status: "active", merchant: "Airtel Broadband", history: [],
    ...overrides,
  };
}

test("ranks matching existing bill-payment expenses without writing any records", () => {
  const bill = commitment();
  const payments = [
    expense("other", "2027-01-10", 30000, "Food and drinks", "Cafe"),
    expense("match", "2027-01-12", 109900, "Bills and utilities", "Airtel Broadband"),
  ];
  const candidates = getCommitmentPaymentCandidates(bill, [bill], payments, "2027-01");
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].transaction.id, "match");
  assert.ok(candidates[0].reasons.includes("name matches"));
  assert.ok(candidates[0].reasons.includes("same category"));
  assert.equal(candidates[1].transaction.id, "other");
  assert.deepEqual(candidates[1].reasons, []);
});

test("excludes duplicate, already-linked and non-expense transactions", () => {
  const bill = commitment();
  const otherBill = commitment({
    id: "bill-2",
    history: [{ id: "h-1", date: "2027-01-10", billedMinor: 99900, status: "paid", transactionId: "linked" }],
  });
  const candidates = getCommitmentPaymentCandidates(
    bill,
    [bill, otherBill],
    [
      expense("linked", "2027-01-10", 99900),
      { ...expense("duplicate", "2027-01-11", 99900), possibleDuplicate: true },
      { ...expense("income", "2027-01-12", 99900), type: "income" },
      expense("next-month", "2027-02-01", 99900),
    ],
    "2027-01",
  );
  assert.deepEqual(candidates, []);
});

test("does not offer another payment after a paid entry exists for the month", () => {
  const bill = commitment({
    history: [{ id: "h-1", date: "2027-01-13", billedMinor: 99900, status: "paid", transactionId: "tx-1" }],
  });
  assert.deepEqual(
    getCommitmentPaymentCandidates(bill, [bill], [expense("tx-2", "2027-01-14", 99900)], "2027-01"),
    [],
  );
});

test("builds a paid entry linked to the selected transaction and flags changed amounts", () => {
  const bill = commitment();
  const entry = buildCommitmentPaymentEntry(bill, expense("tx-1", "2027-01-13", 109900), "history-1");
  assert.equal(entry.transactionId, "tx-1");
  assert.equal(entry.status, "paid");
  assert.equal(entry.billedMinor, 109900);
  assert.equal(entry.amountChanged, true);
});

test("rejects income and invalid payment records", () => {
  const bill = commitment();
  assert.equal(buildCommitmentPaymentEntry(bill, { ...expense("tx-1", "2027-01-13", 109900), type: "income" }, "h-1"), null);
  assert.equal(buildCommitmentPaymentEntry(bill, expense("tx-1", "2027-01-13", 109900), ""), null);
});

test("does not flag an expected variable-bill fluctuation as a changed fixed amount", () => {
  const variableBill = commitment({ amountMode: "variable" });
  const entry = buildCommitmentPaymentEntry(variableBill, expense("tx-variable", "2027-01-13", 119900), "history-variable");
  assert.equal(entry.amountChanged, false);
});
