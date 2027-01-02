export type PipLanguage = "en" | "hi";
export type PipConversationIntent = "record_expense" | "record_income" | "question" | "other";
export type PipVoiceLanguage = PipLanguage;

const HINDI_CUES = new Set([
  "aaj", "abhi", "acha", "achha", "bacha", "bache", "batao", "btao", "batana",
  "hai", "hain", "ho", "hua", "hui", "ka", "kar", "karo", "ke", "ki", "kitna",
  "kitne", "kitni", "kal", "kharch", "kharcha", "kharchaa", "kitne", "kya",
  "mujhe", "mera", "meri", "mere", "maine", "mein", "mila", "mili",
  "paise", "paisa", "rupaye", "rupay", "se", "tha", "thi",
  "bataiye", "dikhao", "chahiye", "kam", "zyada", "kitni", "bachana", "bachao", "bachat", "bacha", "bach", "skta", "sakta", "sakti", "kaise", "jaldi", "jald", "ksiney", "kisne", "lia", "udhra", "hzar", "jod", "jodna", "jama", "ikhatta",
  "chai", "chay", "gajar", "gaajar", "sabji", "sabzi", "diye", "diya", "udhar", "udhaar",
  "khareeda", "khareedi", "khareede", "paise", "chahta", "chahti", "hoon", "hun", "raha", "rahi",
  "de", "liya", "liye", "lii", "kharch", "kharcha", "uda", "rupaye",
]);

export function detectPipLanguage(input: string): PipLanguage {
  if (/[\u0900-\u097F]/u.test(input)) return "hi";
  const words = input.toLowerCase().match(/[a-z]+/g) ?? [];
  let cues = 0;
  for (const word of words) {
    if (HINDI_CUES.has(word)) cues += 1;
  }
  return cues > 0 ? "hi" : "en";
}

/** A bare loan topic is ambiguous; it must not trigger a generated monthly overview. */
export function isBareLoanTopic(input: string): boolean {
  const topic = input.normalize("NFKC").toLocaleLowerCase("en-IN")
    .replace(/[.,!?;:।]+/gu, " ")
    .replace(/\\s+/g, " ")
    .trim();
  return /^(?:loans?|udhar|udhaar|udhra|karz|karja|उधार|लोन|कर्ज|क़र्ज़)$/u.test(topic);
}

/** A bare loan topic is ambiguous; it must not trigger a generated monthly overview. */
export function isBareLoanTopic(input: string): boolean {
  const topic = input.normalize("NFKC").toLocaleLowerCase("en-IN")
    .replace(/[.,!?;:।]+/gu, " ").replace(/\s+/g, " ").trim();
  return /^(?:loans?|udhar|udhaar|udhra|karz|karja|उधार|लोन|कर्ज|क़र्ज़)$/u.test(topic);
}

export function getSpeechRecognitionLocale(language: PipVoiceLanguage): "en-IN" | "hi-IN" {
  return language === "hi" ? "hi-IN" : "en-IN";
}

/** Local speech packs documented by Chromium use en-US for English and hi-IN for Hindi. */
export function getLocalSpeechRecognitionLocale(language: PipVoiceLanguage): "en-US" | "hi-IN" {
  return language === "hi" ? "hi-IN" : "en-US";
}

const ALLOWED_INTENTS = new Set<PipConversationIntent>([
  "record_expense",
  "record_income",
  "question",
  "other",
]);
const ALLOWED_TOOLS = new Set([
  "monthly_overview",
  "category_comparison",
  "bill_tracker",
  "budget_monitor",
  "savings_planner",
  "spending_forecast",
  "recurring_detector",
  "anomaly_monitor",
]);

export interface ValidatedPipModelIntent {
  intent: PipConversationIntent;
  tool: string;
  language?: PipLanguage;
  normalizedText?: string;
}

function numericTokens(input: string): string[] {
  return input.match(/[0-9]+(?:[,.][0-9]+)*/g) ?? [];
}

/**
 * Parses an untrusted local-model classification. Only intent/tool labels are
 * accepted; numerical values, dates and arbitrary fields are rejected.
 */
export function validateModelIntent(raw: string, originalText?: string): ValidatedPipModelIntent | null {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;

  try {
    const value: unknown = JSON.parse(text.slice(start, end + 1));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    if (Object.keys(record).some((key) => !["intent", "tool", "language", "normalizedText"].includes(key))) return null;
    if (typeof record.intent !== "string" || !ALLOWED_INTENTS.has(record.intent as PipConversationIntent)) return null;
    if (typeof record.tool !== "string" || !ALLOWED_TOOLS.has(record.tool)) return null;
    if (record.language !== undefined && record.language !== "en" && record.language !== "hi") return null;
    if (record.normalizedText !== undefined) {
      if (typeof record.normalizedText !== "string" || !record.normalizedText.trim() || record.normalizedText.length > 2_000) return null;
      if (!originalText || JSON.stringify(numericTokens(originalText)) !== JSON.stringify(numericTokens(record.normalizedText))) return null;
    }
    return { intent: record.intent as PipConversationIntent, tool: record.tool,
      ...(record.language === "en" || record.language === "hi" ? { language: record.language } : {}),
      ...(typeof record.normalizedText === "string" ? { normalizedText: record.normalizedText.trim() } : {}) };
  } catch {
    return null;
  }
}
