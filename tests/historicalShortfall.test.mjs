import assert from "node:assert/strict";
import test from "node:test";
import { findShortfallMatch } from "../src/features/assistant/historical-shortfall.ts";

const transfer = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "expense",
  amountMinor: 1_000_000,
  currency: "INR",
  description: "Vishal",
  category: "Other",
  date: "2027-01-03",
  paymentMethod: "upi",
  source: "manual",
  verificationStatus: "user_entered",
  hasReceipt: false,
};

test("connects a small shortfall question to a larger historical UPI outflow to a person", () => {
  const match = findShortfallMatch("I am lagging 50rs", [transfer], "2027-01-20");
  assert.equal(match?.transaction.id, transfer.id);
  assert.equal(match?.counterparty, "Vishal");
});

test("understands Hindi shortfall phrasing", () => {
  const match = findShortfallMatch("Mere 50 rs kam pad rahe hain", [transfer], "2027-01-20");
  assert.equal(match?.counterparty, "Vishal");
});

test("does not match normal shopping or cash expenses as person-to-person transfers", () => {
  const shopping = { ...transfer, description: "Groceries", category: "Groceries" };
  const cash = { ...transfer, paymentMethod: "cash" };
  assert.equal(findShortfallMatch("I am short by ₹50", [shopping, cash], "2027-01-20"), null);
});

test("does not match a transfer smaller than the reported shortfall", () => {
  const smallTransfer = { ...transfer, amountMinor: 2_000 };
  assert.equal(findShortfallMatch("I am short by ₹500", [smallTransfer], "2027-01-20"), null);
});

test("does not turn ordinary questions into shortfall searches", () => {
  assert.equal(findShortfallMatch("How much did I spend on tea?", [transfer], "2027-01-20"), null);
});
