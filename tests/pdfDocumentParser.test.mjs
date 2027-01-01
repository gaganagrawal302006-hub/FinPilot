import assert from "node:assert/strict";
import test from "node:test";
import { parseBillDetailsFromText } from "../src/lib/pdfDocumentParser.ts";

test("extracts explicitly labelled invoice amount, due date and reference", () => {
  const result = parseBillDetailsFromText([
    "ACME Broadband",
    "Invoice No: INV-2027-001",
    "Invoice Date: 01/01/2027",
    "Due Date: 15/01/2027",
    "Amount Due: ₹1,234.50",
  ].join("\n"));

  assert.equal(result.totalDueMinor, 123450);
  assert.equal(result.dueDate, "2027-01-15");
  assert.equal(result.invoiceDate, "2027-01-01");
  assert.equal(result.invoiceNumber, "INV-2027-001");
  assert.equal(result.merchant, "ACME Broadband");
  assert.equal(result.confidence, "high");
});

test("does not guess a payable amount from an unlabeled number", () => {
  const result = parseBillDetailsFromText([
    "ACME Broadband",
    "Customer reference 123456",
    "₹1,234.50",
    "Pay by 15/01/2027",
  ].join("\n"));

  assert.equal(result.totalDueMinor, null);
  assert.equal(result.dueDate, "2027-01-15");
  assert.equal(result.confidence, "insufficient_data");
});

test("rejects impossible bill dates and zero due amounts", () => {
  const result = parseBillDetailsFromText([
    "Invoice Date: 31/02/2027",
    "Due Date: 31/02/2027",
    "Total Due: ₹0.00",
  ].join("\n"));

  assert.equal(result.invoiceDate, null);
  assert.equal(result.dueDate, null);
  assert.equal(result.totalDueMinor, null);
  assert.equal(result.confidence, "insufficient_data");
});

test("prefers amount due over invoice subtotal when both are present", () => {
  const result = parseBillDetailsFromText([
    "Invoice Total: ₹1,000.00",
    "Late fee: ₹50.00",
    "Due Date: 15/01/2027",
    "Total Due: ₹1,050.00",
  ].join("\n"));

  assert.equal(result.totalDueMinor, 105000);
  assert.equal(result.confidence, "high");
});
