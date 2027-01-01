import assert from "node:assert/strict";
import test from "node:test";
import { parseBankStatementCsv } from "../src/lib/csvParser.ts";

test("rejects impossible calendar dates while accepting a valid leap day", () => {
  const result = parseBankStatementCsv(
    [
      "Date,Description,Debit,Credit",
      "2027-02-29,Invalid February date,100,",
      "30/02/2027,Invalid day in February,100,",
      "29/02/2028,Valid leap day,100,",
    ].join("\n"),
    [],
  );

  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.date, "2028-02-29");
  assert.equal(result.unsupportedCount, 2);
});

test("does not guess bank transfer when the payment method is unknown", () => {
  const result = parseBankStatementCsv(
    "Date,Description,Debit,Credit\n2027-01-01,XYZ Store Purchase,35,",
    [],
  );

  assert.equal(result.rows[0]?.paymentMethod, "other");
  assert.equal(result.rows[0]?.category, "Other");
  assert.equal(result.rows[0]?.categoryConfidence, "low");
  assert.equal(result.rows[0]?.needsReview, true);
});

test("recognises a clear merchant and suggests its category with high confidence", () => {
  const result = parseBankStatementCsv(
    "Date,Description,Debit,Credit\n2027-01-01,UPI-SWIGGY-REF123456789,250,",
    [],
  );

  assert.equal(result.rows[0]?.merchant, "Swiggy");
  assert.equal(result.rows[0]?.category, "Food and drinks");
  assert.equal(result.rows[0]?.categoryConfidence, "high");
  assert.equal(result.rows[0]?.needsReview, false);
});

test("flags possible duplicates without removing either transaction", () => {
  const result = parseBankStatementCsv(
    [
      "Date,Description,Debit,Credit",
      "2027-01-01,UPI-SWIGGY-REF123456789,250,",
      "2027-01-01,UPI-SWIGGY-REF987654321,250,",
    ].join("\n"),
    [],
  );

  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0]?.possibleDuplicate, false);
  assert.equal(result.rows[1]?.possibleDuplicate, true);
});
