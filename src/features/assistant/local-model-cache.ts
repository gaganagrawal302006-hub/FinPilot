export type LocalModelDtype = "q4" | "q4f16";

const MODEL_REPOSITORY_PATH = "onnx-community/Qwen2.5-0.5B-Instruct";
const MODEL_REPOSITORY_PATH_LOWER = MODEL_REPOSITORY_PATH.toLowerCase();

function getModelPath(url: string): string | null {
  try {
    return decodeURIComponent(new URL(url).pathname).toLowerCase();
  } catch {
    return null;
  }
}

function isTargetModelUrl(url: string): boolean {
  const pathname = getModelPath(url);
  if (!pathname) return false;
  return pathname.includes(MODEL_REPOSITORY_PATH_LOWER)
    || pathname.includes("models--onnx-community--qwen2.5-0.5b-instruct");
}

/**
 * Resolves a complete cached model from CacheStorage request URLs.
 * A single cached file is not enough: config, tokenizer metadata and ONNX
 * weights must all be present before the UI calls the model installed.
 */
export function getCachedLocalModelDtypeFromUrls(urls: string[]): LocalModelDtype | null {
  const modelPaths = urls
    .filter(isTargetModelUrl)
    .map(getModelPath)
    .filter((path): path is string => path !== null);

  const hasAsset = (assetPath: string) => modelPaths.some((path) => path.endsWith(assetPath));
  const hasSharedAssets = hasAsset("/config.json")
    && hasAsset("/tokenizer.json")
    && hasAsset("/tokenizer_config.json");

  if (!hasSharedAssets) return null;

  // Prefer Q4 when both files exist. This commonly means Q4 was used as the
  // compatibility fallback after a Q4F16 initialization attempt.
  if (hasAsset("/onnx/model_q4.onnx")) return "q4";
  if (hasAsset("/onnx/model_q4f16.onnx")) return "q4f16";
  return null;
}

/** Returns the dtype of a fully cached Pip model, or null for missing/partial data. */
export async function getCachedLocalModelDtype(): Promise<LocalModelDtype | null> {
  if (typeof caches === "undefined") return null;
  try {
    const urls: string[] = [];
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName);
      for (const request of await cache.keys()) {
        if (isTargetModelUrl(request.url)) urls.push(request.url);
      }
    }
    return getCachedLocalModelDtypeFromUrls(urls);
  } catch {
    return null;
  }
}

/** Deletes only cached requests for Pip's selected model, preserving other browser caches. */
export async function deleteCachedLocalModel(): Promise<void> {
  if (typeof caches === "undefined") return;
  for (const cacheName of await caches.keys()) {
    const cache = await caches.open(cacheName);
    for (const request of await cache.keys()) {
      if (isTargetModelUrl(request.url)) await cache.delete(request);
    }
  }
}

interface WebGpuNavigator extends Navigator {
  gpu?: {
    requestAdapter: () => Promise<{
      features?: { has: (feature: string) => boolean };
    } | null>;
  };
}

/** Uses the smaller Q4F16 model only when the current WebGPU adapter advertises shader-f16. */
export async function getPreferredLocalModelDtype(): Promise<LocalModelDtype> {
  if (typeof navigator === "undefined") return "q4";
  try {
    const adapter = await (navigator as WebGpuNavigator).gpu?.requestAdapter();
    return adapter?.features?.has("shader-f16") ? "q4f16" : "q4";
  } catch {
    return "q4";
  }
}

export interface LocalModelStorageEstimate {
  persistent: boolean | null;
  availableBytes: number | null;
}

/**
 * Requests persistent origin storage after an explicit download action and
 * reports the browser's best-effort free-space estimate. Browsers may deny it.
 */
export async function prepareLocalModelStorage(): Promise<LocalModelStorageEstimate> {
  if (typeof navigator === "undefined" || !navigator.storage) {
    return { persistent: null, availableBytes: null };
  }

  let persistent: boolean | null = null;
  let availableBytes: number | null = null;

  try {
    const storage = navigator.storage;
    if (typeof storage.persisted === "function") {
      persistent = await storage.persisted();
    }
    if (persistent !== true && typeof storage.persist === "function") {
      persistent = await storage.persist();
    }
  } catch {
    persistent = null;
  }

  try {
    const estimate = await navigator.storage.estimate();
    if (typeof estimate.quota === "number") {
      availableBytes = Math.max(0, estimate.quota - (estimate.usage ?? 0));
    }
  } catch {
    availableBytes = null;
  }

  return { persistent, availableBytes };
}
