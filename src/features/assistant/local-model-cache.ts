const MODEL_REPOSITORY_PATH = "onnx-community/Qwen2.5-0.5B-Instruct";
const MODEL_REPOSITORY_PATH_LOWER = MODEL_REPOSITORY_PATH.toLowerCase();

function isTargetModelRequest(request: Request): boolean {
  try {
    const pathname = decodeURIComponent(new URL(request.url).pathname).toLowerCase();
    return pathname.includes(MODEL_REPOSITORY_PATH_LOWER)
      || pathname.includes("models--onnx-community--qwen2.5-0.5b-instruct");
  } catch {
    return false;
  }
}

/** Checks CacheStorage for files belonging to the optional Pip model. */
export async function hasCachedLocalModel(): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  try {
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName);
      for (const request of await cache.keys()) {
        if (isTargetModelRequest(request)) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/** Deletes only cached requests for Pip's selected model, preserving other browser caches. */
export async function deleteCachedLocalModel(): Promise<void> {
  if (typeof caches === "undefined") return;
  for (const cacheName of await caches.keys()) {
    const cache = await caches.open(cacheName);
    for (const request of await cache.keys()) {
      if (isTargetModelRequest(request)) await cache.delete(request);
    }
  }
}
