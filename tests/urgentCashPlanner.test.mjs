import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateUrgentCashPlan,
  buildUrgentCashPlanReply,
  classifyPersonTransferPurpose,
  detectUrgentCashNeed,
  detectUrgentCashDeadline,
} from "../src/features/assistant/urgent-cash-planner.ts";

describe("Pip urgent cash need detection", () => {
  it("extracts a 5k urgent need and today's deadline", () => {
    assert.deepEqual(detectUrgentCashNeed("I need 5k urgently today"), {
      amountMinor: 500000,
      deadlineDays: 0,
      deadlineLabel: "today",
    });
  });

  it("understands an amount without a currency symbol and a relative deadline", () => {
    assert.deepEqual(detectUrgentCashNeed("Need 5000 within 3 days"), {
      amountMinor: 500000,
      deadlineDays: 3,
      deadlineLabel: "within 3 days",
    });
  });

  it("does not mistake a savings goal request for an emergency cash request", () => {
    assert.equal(detectUrgentCashNeed("I need to save 5k for my laptop"), null);
  });

  it("understands Hindi relative deadlines such as parso and 3 din mein", () => {
    assert.deepEqual(detectUrgentCashDeadline("parso"), { days: 2, label: "day after tomorrow" });
    assert.deepEqual(detectUrgentCashDeadline("3 din mein"), { days: 3, label: "within 3 days" });
  });

  it("recognises an urgent Roman Hindi/Hinglish cash request", () => {
    assert.deepEqual(detectUrgentCashNeed("Mujhe 5k urgently chahiye"), {
      amountMinor: 500000,
      deadlineDays: null,
      deadlineLabel: null,
    });
  });

  it("recognises common Devanagari urgent-cash wording and an ASAP arrangement request", () => {
    assert.deepEqual(detectUrgentCashNeed("अर्जेंट में ₹2000 चाहीई"), {
      amountMinor: 200000,
      deadlineDays: null,
      deadlineLabel: null,
    });
    assert.deepEqual(detectUrgentCashNeed("मुझे बताओ मैं कैसे जल्द से जल्द 2000 अरेंज कर सकता हूं"), {
      amountMinor: 200000,
      deadlineDays: 0,
      deadlineLabel: "today",
    });
    assert.deepEqual(detectUrgentCashDeadline("जल्दी से जल्दी"), { days: 0, label: "today" });
  });

  it("asks for an amount when the user expresses an urgent need without one", () => {
    assert.deepEqual(detectUrgentCashNeed("I need money urgently"), {
      amountMinor: null,
      deadlineDays: null,
      deadlineLabel: null,
    });
  });
});

describe("Pip person-to-person transfer clarification", () => {
  it("distinguishes a loan given from a loan received", () => {
    assert.equal(classifyPersonTransferPurpose("I lent 2000 to Vishal"), "loan_given");
    assert.equal(classifyPersonTransferPurpose("I borrowed 2000 from Vishal"), "loan_received");
    assert.equal(classifyPersonTransferPurpose("Maine udhar diya tha"), "loan_given");
    assert.equal(classifyPersonTransferPurpose("Maine udhar lia tha"), "loan_received");
  });

  it("recognises a purchase but does not force an ambiguous loan direction", () => {
    assert.equal(classifyPersonTransferPurpose("Kuch kharida tha"), "purchase");
    assert.equal(classifyPersonTransferPurpose("Udhar liya tha"), "loan_received");
    assert.equal(classifyPersonTransferPurpose("Kuch kharida tha ya udhar liya tha"), "ambiguous");
    assert.equal(classifyPersonTransferPurpose("Udhar"), "ambiguous");
    assert.equal(classifyPersonTransferPurpose("Kuch kharida tha ki udhar lia h"), "ambiguous");
  });

  it("recognises gifts and own-account transfers", () => {
    assert.equal(classifyPersonTransferPurpose("It was a gift"), "gift");
    assert.equal(classifyPersonTransferPurpose("Transfer between my own accounts"), "own_transfer");
  });
});

describe("Pip urgent cash planning", () => {
  it("keeps savings goals as earmarked options, not available cash", () => {
    const plan = calculateUrgentCashPlan(
      500000,
      [],
      [],
      [],
      [{ id: "laptop", name: "Laptop", targetMinor: 1000000, currentMinor: 300000, targetDate: "2027-06-01", status: "active" }],
      { availableBalanceMinor: null, balanceAsOfDate: null, minimumReserveMinor: 0, salaryPaydayDay: null, expectedSalaryMinor: null },
      "2027-01-02",
      0,
    );

    assert.equal(plan.affordability.status, "needs_balance");
    assert.deepEqual(plan.goalOptions, [{
      id: "laptop",
      name: "Laptop",
      savedMinor: 300000,
      remainingMinor: 700000,
      targetDate: "2027-06-01",
    }]);
    assert.equal(plan.estimatedAdditionalCashNeededMinor, null);
    assert.equal(plan.monthsAtSuggestedSavingsRate, null);
  });
});


test("keeps urgent cash guidance short and leaves savings goals to one follow-up", () => {
  const plan = calculateUrgentCashPlan(
    500000,
    [],
    [],
    [],
    [{ id: "laptop", name: "Laptop", targetMinor: 1000000, currentMinor: 300000, targetDate: "2027-06-01", status: "active" }],
    { availableBalanceMinor: null, balanceAsOfDate: null, minimumReserveMinor: 0, salaryPaydayDay: null, expectedSalaryMinor: null },
    "2027-01-02",
    0,
  );
  const reply = buildUrgentCashPlanReply(plan, "en");
  assert.match(reply, /You need/);
  assert.doesNotMatch(reply, /active goals|Laptop|0 months/i);
  assert.match(buildUrgentCashPlanReply(plan, "hi"), /आपको/);
});
