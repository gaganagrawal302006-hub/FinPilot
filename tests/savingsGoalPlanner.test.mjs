import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTargetedSavingsPlan,
  buildTargetedSavingsPlanReply,
} from "../src/features/assistant/savings-goal-planner.ts";

function expense(id, date, amountMinor, category, merchant) {
  return {
    id, type: "expense", amountMinor, currency: "INR", description: merchant,
    merchant, category, date, paymentMethod: "upi", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false,
  };
}

function loan(id, borrower, amountMinor, expectation = "unknown", expectedDate) {
  return {
    id, type: "expense", amountMinor, currency: "INR",
    description: borrower ?? "Personal loan", category: "Loans", date: "2026-12-05",
    paymentMethod: "upi", source: "manual", verificationStatus: "user_entered",
    hasReceipt: false, ...(borrower ? { loanRecipient: borrower } : {}),
    loanRepaymentExpectation: expectation,
    ...(expectedDate ? { loanExpectedRepaymentDate: expectedDate } : {}),
  };
}

function commitment(id, name, kind, category, amountMinor, frequency, nextDueDate) {
  return {
    id, name, kind, category, expectedAmountMinor: amountMinor, amountMode: "fixed",
    frequency, nextDueDate, status: "active", merchant: name, history: [],
  };
}

test("builds a fastest-path plan from outstanding loans, subscriptions and flexible spending", () => {
  const aman = loan("loan-aman", "Aman", 300000, "expected", "2027-01-10");
  const riya = loan("loan-riya", "Riya", 120000);
  const unnamed = loan("loan-unnamed", null, 50000);
  const notExpected = loan("loan-gift", "Vishal", 25000, "not_expected");
  const alreadyRepaid = loan("loan-paid", "Neha", 20000);
  const repayment = {
    id: "riya-repayment", type: "income", amountMinor: 20000, currency: "INR",
    description: "Loan repayment from Riya", category: "Loan repayments",
    date: "2026-12-20", paymentMethod: "upi", source: "manual",
    verificationStatus: "user_entered", hasReceipt: false,
    relatedLoanTransactionId: "loan-riya",
  };
  const fullRepayment = {
    ...repayment, id: "neha-repayment", amountMinor: 20000,
    relatedLoanTransactionId: "loan-paid",
  };
  const transactions = [
    aman, riya, unnamed, notExpected, alreadyRepaid, repayment, fullRepayment,
    expense("spotify-oct", "2026-10-10", 11900, "Subscriptions", "Spotify"),
    expense("spotify-nov", "2026-11-10", 11900, "Subscriptions", "Spotify"),
    expense("spotify-dec", "2026-12-10", 11900, "Subscriptions", "Spotify"),
    expense("shopping-oct", "2026-10-12", 100000, "Shopping", "Shopping"),
    expense("shopping-nov", "2026-11-12", 100000, "Shopping", "Shopping"),
    expense("shopping-dec", "2026-12-12", 100000, "Shopping", "Shopping"),
  ];
  const commitments = [
    commitment("netflix", "Netflix", "subscription", "Subscriptions", 49900, "monthly", "2027-01-20"),
    commitment("mobile", "Mobile plan", "bill", "Bills and utilities", 39900, "monthly", "2027-01-15"),
  ];

  const plan = buildTargetedSavingsPlan(500000, transactions, commitments, [], "2027-01", "2027-01-02");

  assert.equal(plan.potentialLoanCollectionMinor, 450000);
  assert.ok(plan.loans.some((item) => item.borrower === "Aman" && item.outstandingMinor === 300000));
  assert.ok(plan.loans.some((item) => item.borrower === "Riya" && item.outstandingMinor === 100000));
  assert.ok(plan.loans.some((item) => item.borrower === null && item.outstandingMinor === 50000));
  assert.ok(plan.loans.some((item) => item.borrower === "Vishal" && item.repaymentExpectation === "not_expected"));
  assert.equal(plan.loans.some((item) => item.borrower === "Neha"), false);
  assert.equal(plan.activeSubscriptions[0]?.name, "Netflix");
  assert.equal(plan.confirmedSubscriptionMonthlyMinor, 49900);
  assert.equal(plan.possibleSubscriptions[0]?.name, "Spotify");
  assert.equal(plan.possibleSubscriptions[0]?.monthlyEquivalentMinor, 11900);
  assert.ok(plan.categoryCuts.some((item) => item.category === "Shopping" && item.possibleMonthlySavingMinor === 15000));
  assert.equal(plan.billReviews[0]?.name, "Mobile plan");
  assert.equal(plan.monthsAfterPotentialLoanCollection, 1);
  assert.ok(plan.monthsWithoutLoanCollection > 1);
});

test("English and Hindi replies clearly separate potential loan recovery from monthly savings", () => {
  const aman = loan("loan-aman", "Aman", 300000, "expected", "2027-01-10");
  const unnamed = loan("loan-unnamed", null, 50000);
  const plan = buildTargetedSavingsPlan(
    500000,
    [aman, unnamed, expense("shopping-oct", "2026-10-12", 100000, "Shopping", "Shopping"),
      expense("shopping-nov", "2026-11-12", 100000, "Shopping", "Shopping"),
      expense("shopping-dec", "2026-12-12", 100000, "Shopping", "Shopping")],
    [commitment("netflix", "Netflix", "subscription", "Subscriptions", 49900, "monthly", "2027-01-20")],
    [],
    "2027-01",
    "2027-01-02",
  );

  const english = buildTargetedSavingsPlanReply(plan, "en", "2027-01-02");
  const hindi = buildTargetedSavingsPlanReply(plan, "hi", "2027-01-02");
  assert.match(english, /Aman/);
  assert.match(english, /Borrower name not recorded/);
  assert.match(english, /Netflix/);
  assert.match(english, /only after the money actually reaches you/i);
  assert.match(english, /have not cancelled/i);
  assert.match(hindi, /Aman/);
  assert.match(hindi, /उधार लेने वाले का नाम दर्ज नहीं/);
  assert.match(hindi, /Netflix/);
  assert.match(hindi, /सच में आपके खाते\/हाथ में आ जाए/);
  assert.match(hindi, /कोई subscription cancel नहीं की/);
});

test("does not invent loan collections or monthly savings when records are empty", () => {
  const plan = buildTargetedSavingsPlan(500000, [], [], [], "2027-01", "2027-01-02");
  assert.equal(plan.potentialLoanCollectionMinor, 0);
  assert.equal(plan.conservativeMonthlySavingMinor, 0);
  assert.equal(plan.monthsWithoutLoanCollection, null);
  assert.match(buildTargetedSavingsPlanReply(plan, "en"), /No outstanding loans/);
  assert.match(buildTargetedSavingsPlanReply(plan, "hi"), /किसी बकाया दिए हुए उधार का रिकॉर्ड नहीं मिला/);
});
