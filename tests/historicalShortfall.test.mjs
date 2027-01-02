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

test("matches a manually recorded person-to-person outflow even when payment method was not specified", () => {
  const manualPersonPayment = {
    ...transfer,
    paymentMethod: "other",
    note: "Person-to-person payment; purpose needs confirmation.",
  };
  const match = findShortfallMatch("Mere 50rs kam pad rahe hain", [manualPersonPayment], "2027-01-20");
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


test("recognises English, Hindi and Hinglish requests for a quick target-saving plan", async () => {
  const { isSavingsPlanningRequest, getSavingsTargetMinor } = await import("../src/features/assistant/historical-shortfall.ts");
  const hinglish = "mai jald se jald 5 hzar kaise bacha skta hu";
  const hindi = "मैं जल्दी से 5 हज़ार कैसे बचा सकता हूँ?";
  const english = "How can I save ₹5,000 as soon as possible?";

  assert.equal(isSavingsPlanningRequest(hinglish), true);
  assert.equal(isSavingsPlanningRequest(hindi), true);
  assert.equal(isSavingsPlanningRequest(english), true);
  assert.equal(getSavingsTargetMinor(hinglish), 500000);
  assert.equal(getSavingsTargetMinor(hindi), 500000);
  assert.equal(getSavingsTargetMinor(english), 500000);
});

test("does not treat creating a savings goal as a targeted savings advice request", async () => {
  const { isSavingsPlanningRequest } = await import("../src/features/assistant/historical-shortfall.ts");
  assert.equal(isSavingsPlanningRequest("Create a savings goal of ₹5,000"), false);
});
