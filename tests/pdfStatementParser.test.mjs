import assert from "node:assert/strict";
import test from "node:test";
import { parseBankStatementPdfText } from "../src/lib/csvParser.ts";

test("parses a text-based PDF statement through the normal transaction review pipeline", () => {
  const result = parseBankStatementPdfText([
    "--- Page 1 ---",
    "Transaction Date\tDescription\tDebit\tCredit",
    "01/01/2027\tSWIGGY ORDER\t₹250.00\t",
    "02/01/2027\tSALARY CREDIT\t\t₹20,000.00",
  ].join("\n"), []);

  assert.equal(result.ok, true);
  assert.equal(result.autoDetected, true);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0]?.type, "expense");
  assert.equal(result.rows[0]?.category, "Food and drinks");
  assert.equal(result.rows[0]?.amountMinor, 25000);
  assert.equal(result.rows[1]?.type, "income");
  assert.equal(result.rows[1]?.amountMinor, 2000000);
});

test("flags PDF statement rows that duplicate an existing transaction", () => {
  const existing = [{
    id: "existing",
    type: "expense",
    amountMinor: 25000,
    currency: "INR",
    description: "SWIGGY ORDER",
    merchant: "Swiggy",
    category: "Food and drinks",
    date: "2027-01-01",
    paymentMethod: "other",
    source: "manual",
    verificationStatus: "user_entered",
    hasReceipt: false,
  }];
  const result = parseBankStatementPdfText([
    "Date\tDescription\tDebit\tCredit",
    "01/01/2027\tSWIGGY ORDER\t₹250.00\t",
  ].join("\n"), existing);

  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.possibleDuplicate, true);
  assert.equal(result.rows[0]?.needsReview, true);
});

test("does not guess when the PDF lacks a recognizable statement header", () => {
  const result = parseBankStatementPdfText("This page has some text and ₹500 but no transaction table.", []);
  assert.equal(result.ok, false);
  assert.match(result.errorMessage ?? "", /could not confidently identify/i);
});
