import assert from "node:assert/strict";
import test from "node:test";
import { findOpenLoansForRecipient, getLoanOutstandingMinor, parseLoanRepaymentIntent } from "../src/features/assistant/loan-tracking.ts";
import { parseConversationalTransaction } from "../src/features/assistant/conversational-transactions.ts";
import { calculateTransactionTotals } from "../src/lib/calculations.ts";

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

test("Hinglish loan entry extracts category, recipient, amount and written date", () => {
  const result = parseConversationalTransaction("Aman ko 4700 udhaar diye 1 January 2027 ko", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.transaction.amountMinor, 470000);
  assert.equal(result.transaction.category, "Loans");
  assert.equal(result.transaction.loanRecipient, "Aman");
  assert.equal(result.transaction.loanRepaymentExpectation, "unknown");
  assert.equal(result.transaction.date, "2027-01-01");
});

test("future-dated completed loan messages ask for clarification instead of saving", () => {
  const result = parseConversationalTransaction("Aman ko 4700 udhaar diye 4 January 2027 ko", null, "2027-01-02");
  assert.equal(result.kind, "needs-clarification");
});
test("Hinglish partial repayment captures counterparty, amount and date", () => {
  assert.deepEqual(parseLoanRepaymentIntent("Aman ne mujhe 500 rs diye", "2027-01-10"), { recipient: "Aman", amountMinor: 50000, date: "2027-01-10" });
});

test("loan repayments are shown separately and do not inflate earned income", () => {
  const repayment = { id: "repayment-2", type: "income", amountMinor: 50000, currency: "INR", description: "Loan repayment", category: "Loan repayments", date: "2027-01-08", paymentMethod: "cash", source: "manual", verificationStatus: "user_entered", hasReceipt: false, relatedLoanTransactionId: "loan-1" };
  const totals = calculateTransactionTotals([loan, repayment]);
  assert.equal(totals.spentMinor, 400000);
  assert.equal(totals.receivedMinor, 0);
  assert.equal(totals.loanRepaymentsMinor, 50000);
});


test("recognises borrower and uncollected-loan questions without treating spending questions as loan lookups", async () => {
  const { isOutstandingLoanQuestion, findOutstandingLoans } = await import("../src/features/assistant/loan-tracking.ts");
  assert.equal(isOutstandingLoanQuestion("Who is the borrower?"), true);
  assert.equal(isOutstandingLoanQuestion("Have I given a loan to anyone who has not returned it yet?"), true);
  assert.equal(isOutstandingLoanQuestion("Tell me how much loan repayment collection is left."), true);
  assert.equal(isOutstandingLoanQuestion("Show my monthly spending."), false);

  const unnamed = { ...loan, id: "loan-unnamed", description: "Personal loan", loanRecipient: undefined };
  const paid = { ...loan, id: "loan-paid", loanRecipient: "Riya" };
  const repayment = { id: "repayment-full", type: "income", amountMinor: paid.amountMinor, currency: "INR", description: "Loan repayment", category: "Loan repayments", date: "2027-01-08", paymentMethod: "cash", source: "manual", verificationStatus: "user_entered", hasReceipt: false, relatedLoanTransactionId: "loan-paid" };
  assert.deepEqual(findOutstandingLoans([loan, unnamed, paid, repayment]).map((item) => item.id), ["loan-1", "loan-unnamed"]);
});


test("recognises colloquial English, Hindi and misspelled Hinglish questions about who borrowed money", async () => {
  const { isOutstandingLoanQuestion } = await import("../src/features/assistant/loan-tracking.ts");
  assert.equal(isOutstandingLoanQuestion("Who borrowed money from me?"), true);
  assert.equal(isOutstandingLoanQuestion("Who did I lend money to?"), true);
  assert.equal(isOutstandingLoanQuestion("उधार किसने लिया था?"), true);
  assert.equal(isOutstandingLoanQuestion("udhar kisne liya tha"), true);
  assert.equal(isOutstandingLoanQuestion("udhra ksiney lia tha"), true);
  assert.equal(isOutstandingLoanQuestion("Maine Aman ko kitna udhaar diya?"), true);
});
