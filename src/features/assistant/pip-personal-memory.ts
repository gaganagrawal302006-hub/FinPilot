export interface PipLearnedAlias {
  phrase: string;
  description: string;
  category: string;
}

const MEMORY_PREFIX = "finpilot_pip_phrase_memory_v1";
const MEMORY_LIMIT = 24;

function storageKey(userId: string): string {
  return MEMORY_PREFIX + ":" + userId;
}

function normalisePhrase(value: string): string {
  return value.trim().toLocaleLowerCase("en-IN").replace(/\s+/g, " ").slice(0, 48);
}

export function loadPipMemory(userId: string): PipLearnedAlias[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is PipLearnedAlias =>
      Boolean(item)
      && typeof item === "object"
      && typeof (item as PipLearnedAlias).phrase === "string"
      && typeof (item as PipLearnedAlias).description === "string"
      && typeof (item as PipLearnedAlias).category === "string"
    ).slice(0, MEMORY_LIMIT);
  } catch {
    return [];
  }
}

export function rememberPipAlias(
  userId: string,
  phrase: string,
  description: string,
  category: string,
): PipLearnedAlias[] {
  const cleanPhrase = normalisePhrase(phrase);
  const cleanDescription = description.trim().slice(0, 120);
  const cleanCategory = category.trim().slice(0, 48);
  if (!cleanPhrase || !cleanDescription || !cleanCategory) return loadPipMemory(userId);
  const next = [
    { phrase: cleanPhrase, description: cleanDescription, category: cleanCategory },
    ...loadPipMemory(userId).filter((item) => normalisePhrase(item.phrase) !== cleanPhrase),
  ].slice(0, MEMORY_LIMIT);
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // Storage may be unavailable or full; personal phrase memory is optional.
  }
  return next;
}

export function clearPipMemory(userId: string): void {
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Clearing optional browser memory must never block core finance features.
  }
}
