import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCachedLocalModelDtypeFromUrls } from "../src/features/assistant/local-model-cache.ts";

const modelUrl = (file) =>
  `https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/main/${file}`;

const sharedFiles = [
  modelUrl("config.json"),
  modelUrl("tokenizer.json"),
  modelUrl("tokenizer_config.json"),
];

describe("Pip local model cache detection", () => {
  it("does not treat one cached model file as a complete installation", () => {
    assert.equal(
      getCachedLocalModelDtypeFromUrls([modelUrl("onnx/model_q4.onnx")]),
      null,
    );
    assert.equal(
      getCachedLocalModelDtypeFromUrls([...sharedFiles, modelUrl("onnx/model_q4.onnx")].slice(0, 3)),
      null,
    );
  });

  it("recognizes a complete Q4 installation", () => {
    assert.equal(
      getCachedLocalModelDtypeFromUrls([...sharedFiles, modelUrl("onnx/model_q4.onnx")]),
      "q4",
    );
  });

  it("recognizes a complete Q4F16 installation", () => {
    assert.equal(
      getCachedLocalModelDtypeFromUrls([...sharedFiles, modelUrl("onnx/model_q4f16.onnx")]),
      "q4f16",
    );
  });

  it("prefers the Q4 compatibility fallback when both weight files are cached", () => {
    assert.equal(
      getCachedLocalModelDtypeFromUrls([
        ...sharedFiles,
        modelUrl("onnx/model_q4f16.onnx"),
        modelUrl("onnx/model_q4.onnx"),
      ]),
      "q4",
    );
  });

  it("ignores matching filenames from unrelated model repositories", () => {
    const unrelated = sharedFiles.map((url) => url.replace("Qwen2.5-0.5B-Instruct", "another-model"));
    assert.equal(
      getCachedLocalModelDtypeFromUrls([...unrelated, modelUrl("onnx/model_q4.onnx")]),
      null,
    );
  });
});
