import assert from "node:assert/strict";
import test from "node:test";
import { detectPipLanguage, getLocalSpeechRecognitionLocale, getSpeechRecognitionLocale, isBareLoanTopic, validateModelIntent } from "../src/features/assistant/conversation-language.ts";

test("detects Hindi written in Devanagari", () => {
  assert.equal(detectPipLanguage("इस महीने मैंने कितना खर्च किया?"), "hi");
});

test("detects common Roman Hindi and Hinglish", () => {
  assert.equal(detectPipLanguage("Maine aaj auto ka kharcha kiya"), "hi");
  assert.equal(detectPipLanguage("Mere budget mein kitne paise bache hain?"), "hi");
});

test("keeps ordinary English messages in English", () => {
  assert.equal(detectPipLanguage("How much did I spend on groceries this month?"), "en");
});

test("maps spoken replies to Indian English or Hindi locale", () => {
  assert.equal(getSpeechRecognitionLocale("en"), "en-IN");
  assert.equal(getSpeechRecognitionLocale("hi"), "hi-IN");
});

test("maps offline recognition to documented English and Hindi browser packs", () => {
  assert.equal(getLocalSpeechRecognitionLocale("en"), "en-US");
  assert.equal(getLocalSpeechRecognitionLocale("hi"), "hi-IN");
});

test("accepts only known semantic intents and tool labels from the local model", () => {
  assert.deepEqual(validateModelIntent('{"intent":"record_expense","tool":"monthly_overview"}'), {
    intent: "record_expense",
    tool: "monthly_overview",
  });
  assert.deepEqual(validateModelIntent('{"intent":"question","tool":"budget_monitor"}'), {
    intent: "question",
    tool: "budget_monitor",
  });
});

test("rejects invalid JSON and unknown model intents without treating them as a write", () => {
  assert.equal(validateModelIntent("not json"), null);
  assert.equal(validateModelIntent('{"intent":"delete_all","tool":"monthly_overview"}'), null);
  assert.equal(validateModelIntent('{"intent":"record_expense","amount":999999,"tool":"monthly_overview"}'), null);
});

test("does not mistake common English words such as 'to' and 'me' for Hindi", () => {
  assert.equal(detectPipLanguage("I want to add an expense to my budget"), "en");
  assert.equal(detectPipLanguage("Can you help me track my monthly spending?"), "en");
});

test("keeps ordinary Indian-English money wording in English", () => {
  assert.equal(detectPipLanguage("I spent 45 rupees on tea"), "en");
  assert.equal(detectPipLanguage("The monthly budget is looking good"), "en");
});


test("detects common mixed Hindi food and purchase phrases as Hinglish", () => {
  assert.equal(detectPipLanguage("chai pr maine 50 rs kharch kiye"), "hi");
  assert.equal(detectPipLanguage("gajar lii maine 46rs ki"), "hi");
});

test("detects common spoken Roman-Hindi savings requests", () => {
  assert.equal(detectPipLanguage("Main 4 hazaar bachana chahta hoon"), "hi");
  assert.equal(detectPipLanguage("Mujhe batao kitne paise bache hain"), "hi");
  assert.equal(detectPipLanguage("Bought a TV for 10k"), "en");
});


test("accepts safe language normalization when all numeric tokens are unchanged", () => {
  assert.deepEqual(validateModelIntent(JSON.stringify({
    intent: "record_expense", tool: "monthly_overview", language: "hi",
    normalizedText: "Maine chai par 50 rs kharch kiye",
  }), "Maine chai par 50 rs kharch kiye"), {
    intent: "record_expense", tool: "monthly_overview", language: "hi",
    normalizedText: "Maine chai par 50 rs kharch kiye",
  });
});

test("rejects normalization that changes or invents a transaction amount", () => {
  assert.equal(validateModelIntent(JSON.stringify({
    intent: "record_expense", tool: "monthly_overview", language: "hi",
    normalizedText: "Maine chai par 500 rs kharch kiye",
  }), "Maine chai par 50 rs kharch kiye"), null);
});

test("rejects unsupported model normalization fields and languages", () => {
  assert.equal(validateModelIntent(JSON.stringify({
    intent: "record_expense", tool: "monthly_overview", language: "fr",
    normalizedText: "I spent 50 on tea",
  })), null);
  assert.equal(validateModelIntent(JSON.stringify({
    intent: "record_expense", tool: "monthly_overview", language: "en",
    normalizedText: "I spent 50 on tea", amountMinor: 5000,
  })), null);
});


test("treats a bare loan topic as ambiguous instead of a complete finance question", () => {
  for (const phrase of ["Loan.", "loans", "udhar", "udhaar", "udhra", "उधार", "लोन"]) {
    assert.equal(isBareLoanTopic(phrase), true, phrase);
  }
  for (const phrase of ["Who borrowed money from me?", "Maine Aman ko udhaar diya", "Loan repayment kitna bacha hai?"]) {
    assert.equal(isBareLoanTopic(phrase), false, phrase);
  }
});
