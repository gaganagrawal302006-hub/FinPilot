import assert from "node:assert/strict";
import test from "node:test";
import { findOpenLoansForRecipient, getLoanOutstandingMinor, parseLoanRepaymentIntent } from "../src/features/assistant/loan-tracking.ts";

const loan = { id: "loan-1", type: "expense", amountMinor: 400000, currency: "INR", description: "Aman", category: "Loans", date: "2027-01-04", paymentMethod: "upi", source: "manual", verificationStatus: "user_entered", hasReceipt: false, loanRecipient: "Aman", loanRepaymentExpectation: "unknown" };

test("partial repayments reduce the original loan outstanding without mutating the loan", () => {
  const repayment = { id: "repayment-1", type: "income", amountMinor: 50000, currency: "INR", description: "Loan repayment from Aman", category: "Loan repayments", date: "2027-01-08", paymentMethod: "cash", source: "manual", verificationStatus: "user_entered", hasReceipt: false, relatedLoanTransactionId: "loan-1" };
  assert.equal(getLoanOutstandingMinor(loan, [loan, repayment]), 350000);
  assert.equal(loan.amountMinor, 400000);
});

test("open loans are matched by counterparty without mixing other people", () => {
  const other = { ...loan, id: "loan-2", loanRecipient: "Riya" };
  assert.deepEqual(findOpenLoansForRecipient([loan, other], "aman").map((item) => item.id), ["loan-1"]);
});

test("Hinglish partial repayment captures counterparty, amount and date", () => {
  assert.deepEqual(parseLoanRepaymentIntent("Aman ne mujhe 500 rs diye", "2027-01-10"), { recipient: "Aman", amountMinor: 50000, date: "2027-01-10" });
});
