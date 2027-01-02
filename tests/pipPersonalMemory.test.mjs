import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPipMemory,
  loadPipMemory,
  rememberPipAlias,
} from "../src/features/assistant/pip-personal-memory.ts";

function installMemoryStorage() {
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  return values;
}

test("remembers only a confirmed item label and its category for that account", () => {
  const values = installMemoryStorage();
  const remembered = rememberPipAlias("user-a", "canteen wali chai", "canteen wali chai", "Food and drinks");
  assert.equal(remembered.length, 1);
  assert.equal(loadPipMemory("user-a")[0]?.description, "canteen wali chai");
  assert.equal(loadPipMemory("user-b").length, 0);
  const saved = [...values.values()][0] ?? "";
  assert.doesNotMatch(saved, /₹|amount|transaction_date|full chat/i);
});

test("keeps memory bounded and replaces duplicate phrases", () => {
  installMemoryStorage();
  for (let index = 0; index < 30; index += 1) {
    rememberPipAlias("user-a", "item " + index, "item " + index, "Other");
  }
  const result = rememberPipAlias("user-a", "item 29", "my favourite item", "Shopping");
  assert.equal(result.length, 24);
  assert.equal(result[0]?.description, "my favourite item");
});

test("clears the signed-in account's local phrase memory", () => {
  installMemoryStorage();
  rememberPipAlias("user-a", "chai", "Tea", "Food and drinks");
  rememberPipAlias("user-b", "gajar", "Carrots", "Groceries");
  clearPipMemory("user-a");
  assert.equal(loadPipMemory("user-a").length, 0);
  assert.equal(loadPipMemory("user-b").length, 1);
});
