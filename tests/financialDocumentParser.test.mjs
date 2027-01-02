import assert from "node:assert/strict";
import test from "node:test";
import { parseFinancialDocumentText } from "../src/lib/financialDocumentParser.ts";

test("extracts an Indian grocery receipt without treating tax values as the total", () => {
  const result = parseFinancialDocumentText([
    "SINGH GENERAL STORE",
    "Tax Invoice",
    "Invoice No: SG-1022",
    "Date: 02/01/2027",
    "Carrot 1 kg",
    "Grand Total: Rs 46.00",
  ].join("\n"));
  assert.equal(result.amountMinor, 4_600);
  assert.equal(result.date, "2027-01-02");
  assert.equal(result.merchant, "SINGH GENERAL STORE");
  assert.equal(result.direction, "debit");
  assert.equal(result.documentKind, "purchase_receipt");
  assert.equal(result.category, "Groceries");
});

test("recognises a PhonePe person-to-person payment as a possible transfer, not a purchase", () => {
  const result = parseFinancialDocumentText([
    "PhonePe",
    "Payment Successful",
    "Paid to Vishal",
    "Amount: ₹100.00",
    "UPI Transaction ID: 123456789",
    "Date: 03/01/2027",
  ].join("\n"));
  assert.equal(result.amountMinor, 10_000);
  assert.equal(result.counterparty, "Vishal");
  assert.equal(result.direction, "debit");
  assert.equal(result.documentKind, "payment_proof");
  assert.equal(result.paymentMethod, "upi");
});

test("recognises incoming credits without assuming they are earned income", () => {
  const result = parseFinancialDocumentText([
    "PhonePe",
    "Received from Rahul",
    "Amount: ₹500",
    "Date: 01/01/2027",
  ].join("\n"));
  assert.equal(result.amountMinor, 50_000);
  assert.equal(result.direction, "credit");
  assert.equal(result.documentKind, "payment_proof");
  assert.equal(result.counterparty, "Rahul");
});

test("does not guess when an unlabeled image contains multiple currency amounts", () => {
  const result = parseFinancialDocumentText("₹50\n₹100\nUPI payment");
  assert.equal(result.amountMinor, null);
  assert.equal(result.confidence, "low");
});

test("does not guess the date from impossible calendar values", () => {
  const result = parseFinancialDocumentText("Invoice\nAmount: ₹500\nDate: 31/02/2027");
  assert.equal(result.date, null);
});

test("leaves unrecognised documents unclassified", () => {
  const result = parseFinancialDocumentText("Some random image\n₹400\nNo transaction details");
  assert.equal(result.documentKind, "unknown");
  assert.equal(result.direction, "unknown");
});
