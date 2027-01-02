import assert from "node:assert/strict";
import test from "node:test";
import { getPipSpeechDelivery } from "../src/features/assistant/speech-emotion.ts";

test("uses a brighter delivery for evidence-based celebration language", () => {
  assert.equal(getPipSpeechDelivery("Hurray! Your savings improved this month.").emotion, "joyful");
  assert.equal(getPipSpeechDelivery("वाह! आपकी बचत बढ़ी है।").emotion, "joyful");
});

test("uses a slower and softer delivery for setbacks", () => {
  const delivery = getPipSpeechDelivery("You had a shortfall this month.");
  assert.equal(delivery.emotion, "empathetic");
  assert.ok(delivery.rate < 1);
  assert.ok(delivery.pitch < 1);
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
