import assert from "node:assert/strict";
import test from "node:test";
import {
  selectMoneyAgentTool,
  runMoneyAgentTool,
  buildFallbackMoneyAnswer,
  buildMoneyAgentSnapshot,
  buildMonthlyReview,
} from "../src/lib/money-agent.ts";

test("routes subscription discovery questions to the recurring detector", () => {
  assert.equal(
    selectMoneyAgentTool("Which subscriptions am I paying for?"),
    "recurring_detector",
  );
});

test("routes unusual-spending questions to the anomaly monitor", () => {
  assert.equal(
    selectMoneyAgentTool("Did I have any unusual spending this month?"),
    "anomaly_monitor",
  );
});

test("routes future-expense questions to the forecast engine", () => {
  assert.equal(
    selectMoneyAgentTool("Predict my expenses for next month"),
    "spending_forecast",
  );
});

function moneyTransaction(id, date, amountMinor, category, merchant) {
  return {
    id,
    type: "expense",
    amountMinor,
    currency: "INR",
    description: merchant,
    merchant,
    category,
    date,
    paymentMethod: "upi",
    source: "manual",
    verificationStatus: "user_entered",
    hasReceipt: false,
  };
}

function housingCommitment() {
  return {
    id: "rent",
    name: "Rent",
    kind: "bill",
    category: "Housing",
    expectedAmountMinor: 1000000,
    amountMode: "fixed",
    frequency: "monthly",
    nextDueDate: "2027-01-15",
    status: "active",
    merchant: "Landlord Rent",
    history: [],
  };
}

test("calculates actual plus upcoming budget commitments", () => {
  const snapshot = buildMoneyAgentSnapshot(
    [moneyTransaction("other-expense", "2027-01-04", 500000, "Housing", "Home repair")],
    [housingCommitment()],
    [{ id: "housing-budget", category: "Housing", limitMinor: 2000000, monthKey: "2027-01" }],
    [],
    "2027-01",
  );

  assert.equal(snapshot.budgets[0]?.spentMinor, 500000);
  assert.equal(snapshot.budgets[0]?.upcomingCommitmentsMinor, 1000000);
  assert.equal(snapshot.budgets[0]?.committedMinor, 1500000);
  assert.equal(snapshot.budgets[0]?.remainingAfterCommitmentsMinor, 500000);
});

test("merges legacy Food & Dining records into the canonical Food and drinks category", () => {
  const snapshot = buildMoneyAgentSnapshot([
    moneyTransaction("food-legacy", "2027-01-04", 5000, "Food & Dining", "Cafe"),
    moneyTransaction("food-current", "2027-01-05", 7000, "Food and drinks", "Coffee"),
    moneyTransaction("food-last", "2026-12-04", 3000, "Food & Dining", "Cafe"),
  ], [], [
    { id: "food-budget", category: "Food and drinks", limitMinor: 10000, monthKey: "2027-01" },
  ], [], "2027-01");

  assert.equal(snapshot.categories.filter((item) => item.name === "Food and drinks").length, 1);
  assert.equal(snapshot.categories.find((item) => item.name === "Food and drinks")?.spentMinor, 12000);
  assert.equal(snapshot.categories.find((item) => item.name === "Food and drinks")?.previousSpentMinor, 3000);
  assert.equal(snapshot.budgets[0]?.spentMinor, 12000);
  assert.equal(snapshot.budgets[0]?.remainingMinor, -2000);
});

test("does not add a scheduled bill twice after a matching payment is recorded", () => {
  const snapshot = buildMoneyAgentSnapshot(
    [moneyTransaction("rent-paid", "2027-01-10", 1000000, "Housing", "Landlord Rent")],
    [housingCommitment()],
    [{ id: "housing-budget", category: "Housing", limitMinor: 2000000, monthKey: "2027-01" }],
    [],
    "2027-01",
  );

  assert.equal(snapshot.budgets[0]?.spentMinor, 1000000);
  assert.equal(snapshot.budgets[0]?.upcomingCommitmentsMinor, 0);
  assert.equal(snapshot.budgets[0]?.committedMinor, 1000000);
});

test("monthly review turns anomalies, recurring payments and at-risk goals into actions", () => {
  const snapshot = buildMoneyAgentSnapshot(
    [
      moneyTransaction("rent-paid", "2027-01-10", 1000000, "Housing", "Landlord Rent"),
      moneyTransaction("netflix-oct", "2026-10-05", 49900, "Subscriptions", "Netflix"),
      moneyTransaction("netflix-nov", "2026-11-05", 49900, "Subscriptions", "Netflix"),
      moneyTransaction("netflix-dec", "2026-12-05", 49900, "Subscriptions", "Netflix"),
    ],
    [housingCommitment()],
    [{ id: "housing-budget", category: "Housing", limitMinor: 800000, monthKey: "2027-01" }],
    [{
      id: "goal",
      name: "Emergency fund",
      targetMinor: 10000000,
      currentMinor: 0,
      targetDate: "2027-02-28",
      status: "active",
    }],
    "2027-01",
  );

  const review = buildMonthlyReview(snapshot);

  assert.ok(review.observations.length > 0);
  assert.ok(review.actionItems.some((item) => /unusual|review/i.test(item)));
  assert.ok(review.actionItems.some((item) => /recurring|subscription/i.test(item)));
  assert.ok(review.actionItems.some((item) => /goal|saving pace/i.test(item)));
  assert.ok(review.actionItems.some((item) => /budget|commitment/i.test(item)));
});

test("monthly review explains missing history instead of fabricating forecast actions", () => {
  const snapshot = buildMoneyAgentSnapshot([], [], [], [], "2027-01");
  const review = buildMonthlyReview(snapshot);

  assert.equal(snapshot.expenseForecast.totalForecastMinor, null);
  assert.ok(review.observations.some((item) => /not enough|insufficient|recorded history/i.test(item)));
  assert.ok(review.actionItems.some((item) => /record/i.test(item)));
});


test("routes everyday upcoming-bill questions to the bill tracker", () => {
  assert.equal(selectMoneyAgentTool("Which bills are coming up?"), "bill_tracker");
  assert.equal(selectMoneyAgentTool("When is my rent due?"), "bill_tracker");
});

test("includes a monthly bill due this month even when its saved due date is in the prior month", () => {
  const staleRent = housingCommitment();
  staleRent.nextDueDate = "2026-12-15";
  const snapshot = buildMoneyAgentSnapshot(
    [],
    [staleRent],
    [{ id: "housing-budget", category: "Housing", limitMinor: 2000000, monthKey: "2027-01" }],
    [],
    "2027-01",
  );

  assert.equal(snapshot.budgets[0]?.upcomingCommitmentsMinor, 1000000);
  assert.equal(snapshot.budgets[0]?.committedMinor, 1000000);
});

test("routes Hindi budget and forecast questions to the correct specialist", () => {
  assert.equal(selectMoneyAgentTool("मेरा बजट कितना बचा है?"), "budget_monitor");
  assert.equal(selectMoneyAgentTool("अगले महीने का खर्च कितना होगा?"), "spending_forecast");
});

test("returns a Hindi verified fallback for Hindi questions without using the model", () => {
  const snapshot = buildMoneyAgentSnapshot([], [], [], [], "2027-01");
  const answer = buildFallbackMoneyAnswer("इस महीने मेरा खर्च कितना है?", snapshot, "hi");
  assert.match(answer, /खर्च|आय/);
  assert.doesNotMatch(answer, /I have|You recorded/);
});

function subscriptionCommitment() {
  return {
    id: "netflix-subscription",
    name: "Netflix",
    kind: "subscription",
    category: "Subscriptions",
    expectedAmountMinor: 49900,
    amountMode: "fixed",
    frequency: "monthly",
    nextDueDate: "2027-01-20",
    status: "active",
    merchant: "Netflix",
    history: [],
  };
}

test("answers which-subscriptions questions with confirmed subscriptions, not only detected patterns", () => {
  const snapshot = buildMoneyAgentSnapshot([], [subscriptionCommitment()], [], [], "2027-01");
  const answer = buildFallbackMoneyAnswer("Which subscriptions am I paying for?", snapshot);

  assert.match(answer, /Confirmed subscriptions/);
  assert.match(answer, /Netflix/);
  assert.match(answer, /₹499/);
  assert.doesNotMatch(answer, /No confirmed subscriptions are recorded/);
});

test("keeps detected recurring payments distinct from confirmed subscriptions", () => {
  const transactions = [
    moneyTransaction("spotify-oct", "2026-10-10", 11900, "Subscriptions", "Spotify"),
    moneyTransaction("spotify-nov", "2026-11-10", 11900, "Subscriptions", "Spotify"),
    moneyTransaction("spotify-dec", "2026-12-10", 11900, "Subscriptions", "Spotify"),
  ];
  const snapshot = buildMoneyAgentSnapshot(transactions, [subscriptionCommitment()], [], [], "2027-01");
  const answer = buildFallbackMoneyAnswer("Which subscriptions am I paying for?", snapshot);

  assert.match(answer, /Confirmed subscriptions/);
  assert.match(answer, /Netflix/);
  assert.match(answer, /Possible recurring payments to review/);
  assert.match(answer, /Spotify/);
});


test("answers the exact monthly comparison questions with increase and decrease directions", () => {
  const snapshot = buildMoneyAgentSnapshot([
    moneyTransaction("food-last", "2026-12-10", 80000, "Food and drinks", "Cafe"),
    moneyTransaction("groceries-last", "2026-12-12", 50000, "Groceries", "Market"),
    moneyTransaction("food-now", "2027-01-10", 100000, "Food and drinks", "Cafe"),
    moneyTransaction("groceries-now", "2027-01-12", 30000, "Groceries", "Market"),
  ], [], [], [], "2027-01");

  const comparison = runMoneyAgentTool("category_comparison", snapshot);
  assert.ok(comparison.some((line) => /Highest spending category: Food and drinks at ₹1,000/.test(line)));
  assert.ok(comparison.some((line) => /Food and drinks: spending increased by ₹200/.test(line)));
  assert.ok(comparison.some((line) => /Groceries: spending decreased by ₹200/.test(line)));

  const increasedAnswer = buildFallbackMoneyAnswer("What expenses increased compared with last month?", snapshot);
  assert.match(increasedAnswer, /Food and drinks \(\+₹200\)/);
  assert.doesNotMatch(increasedAnswer, /Groceries \(\+₹200\)/);

  const hindiAnswer = buildFallbackMoneyAnswer("इस महीने पिछले महीने से कौन से खर्च बढ़े?", snapshot, "hi");
  assert.match(hindiAnswer, /Food and drinks \(\+₹200\)/);
});
