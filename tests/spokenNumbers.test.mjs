import assert from "node:assert/strict";
import test from "node:test";
import { normaliseSpokenMoneyAmounts } from "../src/features/assistant/spoken-numbers.ts";
import { getSavingsTargetMinor } from "../src/features/assistant/historical-shortfall.ts";
test("normalises numeric Indian spoken money units",()=>{
 assert.equal(normaliseSpokenMoneyAmounts("I want to save 4 hazaar"),"I want to save 4 thousand");
 assert.equal(normaliseSpokenMoneyAmounts("char hazaar bachana hai"),"4000 bachana hai");
 assert.equal(normaliseSpokenMoneyAmounts("मुझे चार हजार बचाने हैं"),"मुझे 4000 बचाने हैं");
});
test("normalises English and Roman-Hindi number words",()=>{
 assert.equal(normaliseSpokenMoneyAmounts("save four thousand"),"save 4000");
 assert.equal(normaliseSpokenMoneyAmounts("save chaar hazaar"),"save 4000");
 assert.equal(normaliseSpokenMoneyAmounts("save do lakh"),"save 200000");
});
test("extracts savings targets in common spoken forms",()=>{
 assert.equal(getSavingsTargetMinor("I want to save ₹4k"),400000);
 assert.equal(getSavingsTargetMinor("I want to save four thousand"),400000);
 assert.equal(getSavingsTargetMinor("मुझे चार हजार बचाने हैं"),400000);
});
