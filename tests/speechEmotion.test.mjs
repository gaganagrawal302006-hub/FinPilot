import assert from "node:assert/strict";
import test from "node:test";
import { getPipSpeechDelivery, preparePipSpeechText, splitPipSpeechText } from "../src/features/assistant/speech-emotion.ts";

test("uses a brighter delivery for evidence-based celebration language", () => {
  assert.equal(getPipSpeechDelivery("Hurray! Your savings improved this month.").emotion, "joyful");
  assert.equal(getPipSpeechDelivery("वाह! आपकी बचत बढ़ी है।").emotion, "joyful");
});

test("uses a warm, clear, conversational pace for stressful situations", () => {
  const delivery = getPipSpeechDelivery("You had a shortfall this month.");
  assert.equal(delivery.emotion, "empathetic");
  assert.ok(delivery.rate >= 1.15);
  assert.ok(delivery.pitch >= 0.95);
});

test("uses a thoughtful delivery for investigation", () => {
  assert.equal(getPipSpeechDelivery("Let me check your older transactions.").emotion, "thinking");
});

test("uses an encouraging delivery for supportive messages", () => {
  assert.equal(getPipSpeechDelivery("You can still improve this.").emotion, "encouraging");
});

test("keeps ordinary transaction confirmations calm", () => {
  assert.equal(getPipSpeechDelivery("Done! ₹50 for tea has been added as expense.").emotion, "calm");
});

test("speaks ordinary replies faster than the previous slow default", () => {
  assert.ok(getPipSpeechDelivery("Your ₹50 tea expense has been recorded.").rate >= 1.18);
});

test("cleans markdown and line breaks before speech", () => {
  assert.equal(
    preparePipSpeechText("**Good news**\n\n- You saved ₹500."),
    "Good news. You saved five hundred rupees.",
  );
});

test("splits long answers into manageable speech chunks", () => {
  const chunks = splitPipSpeechText("First sentence. " + "A detailed explanation ".repeat(30));
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 280));
});

test("recognises a time-sensitive answer as empathetic without slowing it down", () => {
  const delivery = getPipSpeechDelivery("I understand this is time-sensitive. Let's protect your essentials.");
  assert.equal(delivery.emotion, "empathetic");
  assert.ok(delivery.rate >= 1.15);
});

test("uses an empathetic profile when the user sounds stressed or anxious", () => {
  const delivery = getPipSpeechDelivery("I'm anxious and stressed. I urgently need help.");
  assert.equal(delivery.emotion, "empathetic");
  assert.ok(delivery.rate >= 1.15);
});


test("converts rupee figures to spoken words before preparing a reply",()=>{
 assert.equal(preparePipSpeechText("You need ₹200 today."),"You need two hundred rupees today.");
 assert.equal(preparePipSpeechText("आपको ₹200 चाहिए।","hi"),"आपको दो सौ रुपये चाहिए।");
});
test("uses a more fluent pace for spoken replies",()=>{
 assert.ok(getPipSpeechDelivery("Your ₹200 expense has been recorded.").rate>=1.25);
 assert.ok(getPipSpeechDelivery("You had a shortfall this month.").rate>=1.2);
});
