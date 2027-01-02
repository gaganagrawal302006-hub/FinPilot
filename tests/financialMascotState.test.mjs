import assert from "node:assert/strict";
import test from "node:test";
import { getPipFinancialState } from "../src/features/assistant/financial-mascot-state.ts";

const snapshot = (overrides = {}) => ({
  incomeMinor: 0,
  spentMinor: 0,
  moneyLeftMinor: 0,
  budgets: [],
  goals: [],
  ...overrides,
});

test("uses a curious classic Pip when there is insufficient financial evidence", () => {
  assert.deepEqual(getPipFinancialState(null), {
    mood: "unknown",
    expression: "curious",
    outfit: "classic",
    caption: "Pip is getting to know your money habits.",
  });
  assert.equal(getPipFinancialState(snapshot({ spentMinor: 2_000 })).mood, "unknown");
});

test("shows a careful saver expression when recorded spending exceeds recorded income", () => {
  const result = getPipFinancialState(snapshot({
    incomeMinor: 100_000,
    spentMinor: 120_000,
    moneyLeftMinor: -20_000,
  }));
  assert.equal(result.mood, "pressure");
  assert.equal(result.expression, "concerned");
  assert.equal(result.outfit, "saver");
});

test("shows budget pressure after upcoming commitments use all headroom", () => {
  const result = getPipFinancialState(snapshot({
    budgets: [{ limitMinor: 100_000, remainingAfterCommitmentsMinor: -10_000 }],
  }));
  assert.equal(result.mood, "pressure");
  assert.equal(result.outfit, "saver");
});

test("uses a business outfit only when savings goals are at least 75 percent complete without pressure", () => {
  const result = getPipFinancialState(snapshot({
    goals: [{ savedMinor: 750_000, targetMinor: 1_000_000 }],
  }));
  assert.equal(result.mood, "thriving");
  assert.equal(result.expression, "delighted");
  assert.equal(result.outfit, "business");
});

test("budget or recorded cash-flow pressure takes priority over a completed savings goal", () => {
  const result = getPipFinancialState(snapshot({
    incomeMinor: 100_000,
    spentMinor: 110_000,
    moneyLeftMinor: -10_000,
    goals: [{ savedMinor: 1_000_000, targetMinor: 1_000_000 }],
  }));
  assert.equal(result.mood, "pressure");
  assert.equal(result.expression, "concerned");
  assert.equal(result.outfit, "saver");
});

test("keeps Pip gently happy for a positive recorded surplus without claiming it is saved", () => {
  const result = getPipFinancialState(snapshot({
    incomeMinor: 100_000,
    spentMinor: 60_000,
    moneyLeftMinor: 40_000,
  }));
  assert.equal(result.mood, "steady");
  assert.equal(result.expression, "happy");
  assert.equal(result.outfit, "classic");
});


test("does not keep Pip concerned when a budget is exactly at its limit",()=>{
 const result=getPipFinancialState(snapshot({
  budgets:[{limitMinor:100_000,remainingAfterCommitmentsMinor:0}],
 }));
 assert.equal(result.mood,"unknown");
 assert.equal(result.expression,"curious");
});
