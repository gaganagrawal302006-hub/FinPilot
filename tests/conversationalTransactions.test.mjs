import assert from "node:assert/strict";
import test from "node:test";
import { isReferencedTransactionRequest, parseConversationalTransaction, parseConversationalTransactionBatch, parsePipMerchantFollowUp } from "../src/features/assistant/conversational-transactions.ts";

test("understands 'expended' as a completed expense and preserves a natural past date", () => {
  const result = parseConversationalTransaction(
    "On 29 December 2026, I have expended 40 rupees on buying vegetables.",
    null,
    "2027-01-02",
  );
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.type, "expense");
    assert.equal(result.transaction.amountMinor, 4000);
    assert.equal(result.transaction.description, "vegetables");
    assert.equal(result.transaction.category, "Groceries");
    assert.equal(result.transaction.date, "2026-12-29");
  }
});

test("recognises a request to add an entry mentioned earlier", () => {
  assert.equal(isReferencedTransactionRequest("Add the entry I have provided you on the specified date."), true);
  assert.equal(isReferencedTransactionRequest("Please save the transaction I mentioned earlier."), true);
  assert.equal(isReferencedTransactionRequest("How much did I spend on groceries?"), false);
});

test("captures a natural-language cashless expense and its category", () => {
  const result = parseConversationalTransaction("I spent ₹45 on tea via UPI", null, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.type, "expense");
  assert.equal(result.transaction.amountMinor, 4500);
  assert.equal(result.transaction.description, "tea");
  assert.equal(result.transaction.category, "Food and drinks");
  assert.equal(result.transaction.paymentMethod, "upi");
  assert.equal(result.transaction.date, "2027-01-01");
  assert.equal(result.transaction.source, "manual");
  assert.equal(result.transaction.verificationStatus, "user_entered");
  assert.equal(result.transaction.hasReceipt, false);
});

test("parses a noisy speech-transcribed currency phrase with spaced thousands", () => {
  const result = parseConversationalTransaction("I bought a refrigerator World Rupees 15 000", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 1_500_000);
    assert.equal(result.transaction.type, "expense");
  }
});

test("asks what an expense was for when the amount is present but purpose is missing", () => {
  const result = parseConversationalTransaction("I spent ₹120", null, "2027-01-01");
  assert.equal(result.kind, "needs-details");
  assert.equal(result.missing, "description");
  assert.match(result.question, /what.*₹120.*for/i);
  assert.equal(result.draft.amountMinor, 12000);
});

test("merges a purpose reply into the pending expense draft", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("tea at Sharma Store", pending, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.description, "tea");
  assert.equal(result.transaction.category, "Food and drinks");
  assert.equal(result.transaction.merchant, "Sharma Store");
});

test("asks for an amount when the user reports income without one, then accepts the amount reply", () => {
  const first = parseConversationalTransaction("My salary came today", null, "2027-01-01");
  assert.equal(first.kind, "needs-details");
  assert.equal(first.missing, "amount");
  const second = parseConversationalTransaction("₹20,000", first.draft, "2027-01-01");
  assert.equal(second.kind, "ready");
  assert.equal(second.transaction.type, "income");
  assert.equal(second.transaction.amountMinor, 2_000_000);
  assert.equal(second.transaction.category, "Salary");
});

test("understands common Hinglish expense phrasing without guessing a payment method", () => {
  const result = parseConversationalTransaction("Aaj ₹60 ka auto kharcha kiya", null, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.category, "Transport");
  assert.equal(result.transaction.paymentMethod, "other");
  assert.equal(result.transaction.date, "2027-01-01");
});

test("handles common typos and imperfect English grammar without changing amount", () => {
  const result = parseConversationalTransaction("I spnt 45 rupes on cofee", null, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.type, "expense");
  assert.equal(result.transaction.amountMinor, 4500);
  assert.equal(result.transaction.category, "Food and drinks");
});

test("understands Hindi in Devanagari for a stated expense", () => {
  const result = parseConversationalTransaction("आज मैंने ₹30 की चाय पी", null, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.type, "expense");
  assert.equal(result.transaction.amountMinor, 3000);
  assert.equal(result.transaction.category, "Food and drinks");
});

test("asks for details instead of guessing when a statement is incomplete", () => {
  const result = parseConversationalTransaction("I got some money yesterday", null, "2027-01-01");
  assert.equal(result.kind, "needs-details");
  assert.equal(result.missing, "amount-and-description");
});

test("uses yesterday as the local previous date", () => {
  const result = parseConversationalTransaction("I received ₹500 as a gift yesterday", null, "2027-01-01");
  assert.equal(result.kind, "ready");
  assert.equal(result.transaction.type, "income");
  assert.equal(result.transaction.category, "Gift");
  assert.equal(result.transaction.date, "2026-12-31");
});

test("recognises person-to-person transfers without calling them purchases", () => {
  const result = parseConversationalTransaction("I gave Vishal ₹10,000", null, "2027-01-03");
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.transaction.description, "Vishal");
  assert.equal(result.transaction.category, "Other");
  assert.match(result.transaction.note ?? "", /person-to-person payment/i);
});

test("recognises a Hinglish transfer to a person", () => {
  const result = parseConversationalTransaction("Vishal ko 10000rs diye", null, "2027-01-03");
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.transaction.amountMinor, 1_000_000);
  assert.equal(result.transaction.description, "Vishal");
  assert.match(result.transaction.note ?? "", /purpose needs confirmation/i);
});

test("recognises person-to-person transfers without calling them purchases", () => {
  const result = parseConversationalTransaction("I gave Vishal ₹10,000", null, "2027-01-03");
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.transaction.description, "Vishal");
  assert.equal(result.transaction.category, "Other");
  assert.match(result.transaction.note ?? "", /person-to-person payment/i);
});

test("recognises a Hinglish transfer to a person", () => {
  const result = parseConversationalTransaction("Vishal ko 10000rs diye", null, "2027-01-03");
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.transaction.amountMinor, 1_000_000);
  assert.equal(result.transaction.description, "Vishal");
  assert.match(result.transaction.note ?? "", /purpose needs confirmation/i);
});

test("does not convert finance questions into transaction writes", () => {
  assert.equal(parseConversationalTransaction("How much did I spend on food?", null, "2027-01-01").kind, "not-transaction");
  assert.equal(parseConversationalTransaction("Should I spend ₹500 on a new shirt?", null, "2027-01-01").kind, "not-transaction");
  assert.equal(parseConversationalTransaction("मैंने इस महीने कितना खर्च किया?", null, "2027-01-01").kind, "not-transaction");
});

test("cancels an incomplete transaction when the user says cancel", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  assert.equal(parseConversationalTransaction("cancel", pending, "2027-01-01").kind, "cancelled");
});

test("does not merge an unrelated finance question into an unfinished transaction", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  assert.equal(parseConversationalTransaction("How much did I spend on food?", pending, "2027-01-01").kind, "not-transaction");
});

test("asks for clarification instead of silently taking only the first of multiple amounts", () => {
  const result = parseConversationalTransaction("I spent ₹500 on food and ₹100 on transport", null, "2027-01-01");
  assert.equal(result.kind, "needs-clarification");
  assert.match(result.question, /one.*at a time/i);
});

test("recalculates the category after Pip asks what an expense was for", () => {
  const first = parseConversationalTransaction("I spent ₹120", null, "2027-01-01");
  assert.equal(first.kind, "needs-details");
  if (first.kind !== "needs-details") return;
  assert.equal(first.draft.category, "Other");
  const second = parseConversationalTransaction("tea", first.draft, "2027-01-01");
  assert.equal(second.kind, "ready");
  assert.equal(second.transaction.category, "Food and drinks");
});

test("does not save an acknowledgement as the missing expense purpose", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("thanks", pending, "2027-01-01");
  assert.equal(result.kind, "needs-details");
  if (result.kind === "needs-details") assert.equal(result.missing, "description");
});

test("does not confuse a question comparing two possible budgets with a transaction entry", () => {
  assert.equal(parseConversationalTransaction("Should I spend ₹500 or ₹1000 on groceries?", null, "2027-01-01").kind, "not-transaction");
});

test("a model hint cannot turn an advice question into an automatic expense write", () => {
  assert.equal(
    parseConversationalTransaction("Should I spend ₹500 on a new shirt?", null, "2027-01-01", "record_expense").kind,
    "not-transaction",
  );
  assert.equal(
    parseConversationalTransaction("क्या मुझे ₹500 खर्च करना चाहिए?", null, "2027-01-01", "record_expense").kind,
    "not-transaction",
  );
});

test("does not record planned future spending as an expense that already happened", () => {
  assert.equal(
    parseConversationalTransaction("I will spend ₹500 tomorrow on dinner", null, "2027-01-01").kind,
    "not-transaction",
  );
});

test("does not record a future Hindi expense statement as completed spending", () => {
  assert.equal(
    parseConversationalTransaction("कल ₹500 खर्च करूँगा", null, "2027-01-01").kind,
    "not-transaction",
  );
});

test("does not record planned income as money already received", () => {
  assert.equal(
    parseConversationalTransaction("I am going to receive ₹20,000 next month", null, "2027-01-01").kind,
    "not-transaction",
  );
});

test("does not save questions about a completed transaction even with a model write hint", () => {
  assert.equal(
    parseConversationalTransaction("What did I spend ₹500 on tea?", null, "2027-01-01", "record_expense").kind,
    "not-transaction",
  );
  assert.equal(
    parseConversationalTransaction("Did I spend ₹500 on groceries?", null, "2027-01-01", "record_expense").kind,
    "not-transaction",
  );
});


test("does not treat an unrelated sentence as a missing transaction purpose", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("I like this song", pending, "2027-01-01");
  assert.equal(result.kind, "needs-details");
  if (result.kind === "needs-details") {
    assert.equal(result.draft.amountMinor, 12000);
    assert.equal(result.draft.description, undefined);
    assert.equal(result.missing, "description");
  }
});

test("does not treat a locally classified other message as a transaction detail", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("I like this song", pending, "2027-01-01", "other");
  assert.equal(result.kind, "needs-details");
  if (result.kind === "needs-details") assert.equal(result.draft.description, undefined);
});

test("still accepts a short purpose reply without the optional AI model", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("tea at Sharma Store", pending, "2027-01-01");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.description, "tea");
    assert.equal(result.transaction.merchant, "Sharma Store");
  }
});

test("keeps pending amount when the local model calls a short purpose reply a new expense", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("tea", pending, "2027-01-01", "record_expense");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 12000);
    assert.equal(result.transaction.description, "tea");
  }
});

test("uses pending context when the model calls a clear purpose reply a question", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  const result = parseConversationalTransaction("tea", pending, "2027-01-01", "question");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 12000);
    assert.equal(result.transaction.description, "tea");
  }
});

test("keeps a question-mark reply from completing the pending transaction", () => {
  const pending = { type: "expense", amountMinor: 12000, date: "2027-01-01", paymentMethod: "other" };
  assert.equal(parseConversationalTransaction("tea?", pending, "2027-01-01").kind, "not-transaction");
});


test("asks what a vague 20rs payment was for instead of inventing a purpose", () => {
  const result = parseConversationalTransaction("Maine aaj ek jagah 20rs idiye", null, "2027-01-02");
  assert.equal(result.kind, "needs-details");
  if (result.kind === "needs-details") {
    assert.equal(result.draft.type, "expense");
    assert.equal(result.draft.amountMinor, 2000);
    assert.equal(result.missing, "description");
  }
});

test("understands Hinglish tea spending with the rupee suffix after the amount", () => {
  const result = parseConversationalTransaction("chai pr maine 50 rs kharch kiye", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.type, "expense");
    assert.equal(result.transaction.amountMinor, 5000);
    assert.equal(result.transaction.description, "tea");
    assert.equal(result.transaction.category, "Food and drinks");
  }
});

test("understands casual Hinglish spending slang such as uda diye", () => {
  const result = parseConversationalTransaction("50rs chai pr uda diye", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 5000);
    assert.equal(result.transaction.description, "tea");
    assert.equal(result.transaction.category, "Food and drinks");
  }
});

test("classifies English-Hindi mixed carrot purchases as groceries", () => {
  const result = parseConversationalTransaction("I bought gajar for 46 rs", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 4600);
    assert.equal(result.transaction.description, "carrots");
    assert.equal(result.transaction.category, "Groceries");
  }
});

test("understands a Roman-Hindi purchase sentence with no explicit English verb", () => {
  const result = parseConversationalTransaction("gajar lii maine 46rs ki", null, "2027-01-02");
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.amountMinor, 4600);
    assert.equal(result.transaction.description, "carrots");
    assert.equal(result.transaction.category, "Groceries");
  }
});

test("merges a short Hinglish clarification into the pending expense", () => {
  const first = parseConversationalTransaction("maine 20rs diye", null, "2027-01-02");
  assert.equal(first.kind, "needs-details");
  if (first.kind !== "needs-details") return;
  const second = parseConversationalTransaction("chai pr", first.draft, "2027-01-02");
  assert.equal(second.kind, "ready");
  if (second.kind === "ready") {
    assert.equal(second.transaction.amountMinor, 2000);
    assert.equal(second.transaction.description, "tea");
    assert.equal(second.transaction.category, "Food and drinks");
  }
});

test("uses a user's learned item phrase and category when it is repeated", () => {
  const aliases = [{ phrase: "canteen wali chai", description: "Canteen wali chai", category: "Food and drinks" }];
  const result = parseConversationalTransaction("I spent 35 rs on canteen wali chai", null, "2027-01-02", undefined, aliases);
  assert.equal(result.kind, "ready");
  if (result.kind === "ready") {
    assert.equal(result.transaction.description, "Canteen wali chai");
    assert.equal(result.transaction.category, "Food and drinks");
  }
});


test("splits multiple expenses and income in one message into independent entries", () => {
  const batch = parseConversationalTransactionBatch(
    "Today I spent ₹40 on tea, ₹120 on lunch, ₹80 on auto, and received ₹500 from Rahul",
    "2027-01-02",
  );
  assert.ok(batch);
  assert.equal(batch.transactions.length, 4);
  assert.deepEqual(batch.transactions.map((item) => item.amountMinor), [4000, 12000, 8000, 50000]);
  assert.deepEqual(batch.transactions.map((item) => item.type), ["expense", "expense", "expense", "income"]);
  assert.deepEqual(batch.transactions.map((item) => item.description), ["tea", "lunch", "auto", "Rahul"]);
  assert.deepEqual(batch.transactions.map((item) => item.date), ["2027-01-02", "2027-01-02", "2027-01-02", "2027-01-02"]);
});

test("keeps complete entries and queues a targeted follow-up for an incomplete entry", () => {
  const batch = parseConversationalTransactionBatch(
    "I spent ₹40 on tea, ₹120",
    "2027-01-02",
  );
  assert.ok(batch);
  assert.equal(batch.transactions.length, 1);
  assert.equal(batch.transactions[0]?.description, "tea");
  assert.equal(batch.pendingDrafts.length, 1);
  assert.equal(batch.pendingDrafts[0]?.amountMinor, 12000);
  assert.equal(batch.pendingDrafts[0]?.type, "expense");
});

test("does not split ordinary descriptions or planned spending into batches", () => {
  assert.equal(parseConversationalTransactionBatch("I spent ₹500 on food and transport", "2027-01-02"), null);
  assert.equal(parseConversationalTransactionBatch("Should I spend ₹500 on food and ₹100 on transport?", "2027-01-02"), null);
});


test("records a generic TV purchase with the amount already supplied",()=>{
 const result=parseConversationalTransaction("Bought a TV for 10k",null,"2027-01-02");
 assert.equal(result.kind,"ready");
 if(result.kind!=="ready")return;
 assert.equal(result.transaction.description,"TV");
 assert.equal(result.transaction.amountMinor,1000000);
 assert.equal(result.transaction.type,"expense");
 assert.equal(result.transaction.category,"Shopping");
});
test("records a TV purchase when a Hinglish amount uses hazaar",()=>{
 const result=parseConversationalTransaction("Maine TV 10 hazaar ka kharida",null,"2027-01-02");
 assert.equal(result.kind,"ready");
 if(result.kind!=="ready")return;
 assert.equal(result.transaction.description.toLowerCase(),"tv");
 assert.equal(result.transaction.amountMinor,1000000);
});


test("normalizes a completed car purchase as one vehicle entry",()=>{
 const result=parseConversationalTransaction("I have bought a car worth rupees 2 lakhs",null,"2027-01-02");
 assert.equal(result.kind,"ready");
 if(result.kind==="ready"){
  assert.equal(result.transaction.description,"car purchase");
  assert.equal(result.transaction.amountMinor,20_000_000);
 }
});
test("recognises a noisy Maruti showroom detail as a seller for the existing car entry",()=>{
 assert.equal(parsePipMerchantFollowUp("He has bought it from the marutis soroon"),"Maruti showroom");
 assert.equal(parsePipMerchantFollowUp("from Maruti showroom"),"Maruti showroom");
});
test("does not steal a separate amount-bearing expense as a seller follow-up",()=>{
 assert.equal(parsePipMerchantFollowUp("I spent ₹200 at the Maruti showroom"),null);
});
