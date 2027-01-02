import type {
  Commitment,
  CommitmentFrequency,
  CommitmentKind,
  ExpenseCategory,
  PaymentMethod,
  SavingsGoal,
  Transaction,
} from "../../types/finance";
import { parseRupeesToPaise } from "../../lib/formatters";
import { shiftMonthKey } from "../../lib/dates";
import { EXPENSE_CATEGORIES } from "../../lib/validation";
import { normaliseSpokenMoneyAmounts } from "./spoken-numbers";

export type PipFinanceActionDraft = {
  kind: "budget" | "commitment" | "goal" | "transaction";
  operation: "create" | "update" | "cancel" | "pause" | "resume" | "contribute";
  monthKey: string;
  category?: ExpenseCategory;
  name?: string;
  targetName?: string;
  amountMinor?: number;
  frequency?: CommitmentFrequency;
  commitmentKind?: CommitmentKind;
  dueDate?: string;
  targetDate?: string;
  date?: string;
  recordDate?: string;
  description?: string;
  paymentMethod?: PaymentMethod;
  relativeAmountChange?: boolean;
};

export type PipFinanceActionResult =
  | { kind: "not-action" }
  | { kind: "cancelled" }
  | { kind: "pending"; draft: PipFinanceActionDraft; question: string }
  | { kind: "ready"; draft: PipFinanceActionDraft };

function amountFromMatch(raw: string, unit = ""): number | undefined {
  const parsed = parseRupeesToPaise(raw.replace(/[\s,]/g, ""));
  if (parsed === null) return undefined;
  const multiplier = /^(?:k|thousand)$/i.test(unit) ? 1_000
    : /^(?:lakh|lac|lakhs|lacs)$/i.test(unit) ? 100_000 : 1;
  const amount = parsed * multiplier;
  return Number.isSafeInteger(amount) && amount > 0 ? amount : undefined;
}

function extractCurrencyAmountValues(input: string): number[] {
  const text = normaliseSpokenMoneyAmounts(input).replace(/\bworld\s+rupees?\b/gi, "rupees");
  const groupedNumber = "((?:\\d{1,3}(?:[,\\s]\\d{3})+)|[\\d,]+(?:\\.\\d{1,2})?)";
  const expression = new RegExp("(?:₹|rs\\.?|inr|rupees?|रुपये|रुपए)\\s*" + groupedNumber + "\\s*(k|thousand|lakh|lac|lakhs|lacs)?", "giu");
  const values = new Set<number>();
  for (const match of text.matchAll(expression)) {
    const amount = amountFromMatch(match[1] ?? "", match[2] ?? "");
    if (amount !== undefined) values.add(amount);
  }
  return [...values];
}

function extractAmountMinor(input: string): number | undefined {
  return extractCurrencyAmountValues(input)[0];
}

function extractDate(text: string, today: string): string | undefined {
  const offsetDate = (days: number): string | undefined => {
    const [year, month, day] = today.split("-").map(Number);
    if (year === undefined || month === undefined || day === undefined) return undefined;
    const shifted = new Date(year, month - 1, day + days);
    return shifted.getFullYear() + "-" + String(shifted.getMonth() + 1).padStart(2, "0") + "-" + String(shifted.getDate()).padStart(2, "0");
  };
  if (/\b(day before yesterday|two days ago|parso|parson)\b|परसों/i.test(text)) return offsetDate(-2);
  if (/\b(yesterday|kal)\b|कल/i.test(text)) return offsetDate(-1);
  if (/\b(today|aaj)\b|आज/i.test(text)) return today;
  if (/\btomorrow\b|कल आने वाला/i.test(text)) return offsetDate(1);

  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
  const local = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  const localDate = local?.[1] && local[2] && local[3]
    ? local[3] + "-" + local[2].padStart(2, "0") + "-" + local[1].padStart(2, "0")
    : undefined;
  const monthNumbers: Record<string, string> = {
    jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03",
    apr: "04", april: "04", may: "05", jun: "06", june: "06", jul: "07", july: "07",
    aug: "08", august: "08", sep: "09", sept: "09", september: "09",
    oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12",
  };
  const named = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s+(20\d{2})\b/i);
  const namedMonth = named ? monthNumbers[(named[2] ?? "").toLowerCase()] : undefined;
  const namedDate = named && namedMonth
    ? named[3] + "-" + namedMonth + "-" + String(Number(named[1])).padStart(2, "0")
    : undefined;
  const date = iso ?? localDate ?? namedDate;
  if (!date) return undefined;
  const parts = date.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return undefined;
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() + 1 === month && parsed.getDate() === day ? date : undefined;
}

function extractCategory(text: string): ExpenseCategory | undefined {
  const normalized = text.toLowerCase();
  const synonyms: Array<[RegExp, ExpenseCategory]> = [
    [/\b(food|dining|eating out)\b|खाना|खाने/, "Food and drinks"],
    [/\b(grocery|groceries|kirana)\b|किराना/, "Groceries"],
    [/\b(transport|travel|commute)\b|यात्रा|आवागमन/, "Transport"],
    [/\b(shopping|clothes)\b|खरीदारी/, "Shopping"],
    [/\b(household|home supplies)\b/, "Household"],
    [/\b(utility|utilities|electricity|water|internet|mobile)\b/, "Bills and utilities"],
    [/\b(health|medical|medicine)\b/, "Health"],
    [/\b(education|college|course|books)\b/, "Education"],
    [/\b(entertainment|gaming)\b/, "Entertainment"],
    [/\b(movie|movies|cinema)\b/, "Movies & events"],
    [/\b(subscription|subscriptions|ott|streaming)\b/, "Subscriptions"],
    [/\b(personal care|salon|grooming)\b/, "Personal care"],
    [/\b(housing|rent|hostel)\b/, "Housing"],
  ];
  for (const [pattern, category] of synonyms) if (pattern.test(normalized)) return category;
  return EXPENSE_CATEGORIES.find((category) => normalized.includes(category.toLowerCase()));
}

function extractFrequency(text: string): CommitmentFrequency | undefined {
  if (/\bweekly|every week\b|साप्ताहिक/i.test(text)) return "weekly";
  if (/\bmonthly|every month\b|मासिक/i.test(text)) return "monthly";
  if (/\bquarterly|every 3 months\b/i.test(text)) return "quarterly";
  if (/\byearly|annually|every year\b/i.test(text)) return "yearly";
  if (/\bcustom|every \d+ days?\b/i.test(text)) return "custom";
  return undefined;
}

function cleanName(value: string | undefined): string | undefined {
  const clean = value
    ?.replace(/\b(?:new|a|an|the|my|savings|recurring|category|amount|transaction|expense|income|entry|payment|purchase|of|for)\b/gi, " ")
    .replace(/\b(?:today|yesterday|tomorrow|day before yesterday|two days ago|previous day|last day|old|previous|earlier|last)(?:'s)?\b/gi, " ")
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s+20\d{2}\b/gi, " ")
    .replace(/(?:₹|rs\.?|inr)\s*[\d,.]+(?:\s*(?:k|thousand|lakh|lac|lakhs|lacs))?/gi, " ")
    .replace(/\b(?:weekly|monthly|quarterly|yearly|annually|due|on|by|target|amount|of|to)\b.*$/i, " ")
    .replace(/\b20\d{2}-\d{2}-\d{2}\b.*$/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .trim();
  return clean && clean.length >= 2 ? clean.slice(0, 80) : undefined;
}

function findActionStart(text: string, today: string, activeMonth: string): PipFinanceActionDraft | null {
  const q = text.trim();
  if (/^(cancel|stop|never mind|nevermind|रद्द|रहने दो)$/i.test(q)) return null;

  const budgetAction = /\b(set|create|add|update|change|increase|reduce|raise|lower)\b.*\b(budget|spending limit|limit)\b|\b(budget|spending limit)\b.*\b(set|to|of|increase|reduce|raise|lower|change)\b|बजट.*(?:बनाओ|रखो|बढ़ाओ|घटाओ|बदलो)/i.test(q);
  if (budgetAction && !/\?|\b(how much|what is|show|check|compare|how to)\b/i.test(q)) {
    const nextMonth = /\bnext month\b|अगले महीने/i.test(q);
    const relativeAmountChange = /\b(increase|raise|reduce|lower)\b.*\bby\b/i.test(q);
    return {
      kind: "budget",
      operation: /\b(create|add|set)\b|बनाओ|रखो/i.test(q) ? "create" : "update",
      monthKey: nextMonth ? shiftMonthKey(activeMonth, 1) : activeMonth,
      category: extractCategory(q),
      amountMinor: relativeAmountChange ? undefined : extractAmountMinor(q),
      relativeAmountChange,
    };
  }

  const goalAction = /\b(create|add|set|start|update|change|increase|reduce|raise|lower|contribute|put)\b.*\b(goal|savings goal|emergency fund)\b|\b(goal|savings goal)\b.*\b(create|add|set|update|change|target|contribute)\b|लक्ष्य.*(?:बनाओ|जोड़ो|बदलो)|बचत.*(?:लक्ष्य|जोड़ो)/i.test(q);
  if (goalAction && !/\?|\b(how much|what is|show|check|track|can i reach)\b/i.test(q)) {
    const operation = /\b(contribute|put|add)\b.*\b(to|towards|into)\b/i.test(q) && /\b(goal|savings|fund)\b/i.test(q)
      ? "contribute"
      : /\b(update|change|increase|reduce|raise|lower)\b/i.test(q) ? "update" : "create";
    const name = cleanName(
      q.match(/\b(?:goal|fund)\s+(?:for|named|called)\s+(.+?)(?=\s+(?:of|to|by|with|target|₹|rs\b)|$)/i)?.[1]
      ?? q.match(/\b(?:create|add|start|set)\s+(?:a|an|new)?\s*(.+?)\s+(?:savings\s+)?goal\b/i)?.[1],
    );
    const targetName = cleanName(
      q.match(/\b(?:contribute|add)\b.*?\b(?:to|towards|into)\s+(?:my\s+)?(.+?)\s+(?:savings\s+)?goal\b/i)?.[1]
      ?? q.match(/\b(?:update|change|increase|reduce|raise|lower|contribute|add)\b\s+(?:my\s+)?(.+?)\s+(?:savings\s+)?goal\b/i)?.[1]
      ?? q.match(/\b(?:update|change|contribute|add)\b.*?\b(?:goal|fund)\s+(?:for|named|called)\s+(.+?)(?=\s+(?:by|to|with|target|₹|rs\b)|$)/i)?.[1],
    );
    const relativeAmountChange = operation === "update" && /\b(increase|raise|reduce|lower)\b.*\bby\b/i.test(q);
    return {
      kind: "goal",
      operation,
      monthKey: activeMonth,
      name: operation === "create" ? name : undefined,
      targetName: operation === "create" ? undefined : targetName ?? name,
      amountMinor: relativeAmountChange ? undefined : extractAmountMinor(q),
      relativeAmountChange,
      targetDate: extractDate(q, today),
    };
  }

  const hindiRecordUpdate = /(?:रिकॉर्ड|एंट्री|एंटी|लेन.?देन).{0,40}(?:अपडेट|बदल|सुधार)|(?:अपडेट|बदल|सुधार).{0,40}(?:रिकॉर्ड|एंट्री|एंटी|लेन.?देन)/iu.test(q);
  const transactionUpdate = /\b(update|edit|change|correct|fix|modify|amend|revise)\b.*\b(transaction|expense|income|payment|purchase|entry|record)\b/i.test(q)
    || /\b(transaction|expense|income|payment|purchase|entry|record)\b.*\b(update|edit|change|correct|fix|modify|amend|revise)\b/i.test(q)
    || hindiRecordUpdate;
  if (transactionUpdate && !/\?|\b(how much|what is|show|check|compare|should i)\b/i.test(q)) {
    const hindiTargetRaw = q.match(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?\s*(?:की|का|के)\s*([\p{L}\p{M}]+)/iu)?.[1];
    const hindiTarget = hindiTargetRaw
      ? ({ "कॉफी": "coffee", "चाय": "tea", "गाजर": "carrots", "सब्ज़ी": "vegetables", "सब्जी": "vegetables", "दूध": "milk" }[hindiTargetRaw] ?? hindiTargetRaw)
      : undefined;
    const itemBeforeRecord = q.match(/([\p{L}\p{M}][\p{L}\p{M} .'-]{1,35}?)\s+(?:की\s*)?(?:entry|record|एंट्री|एंटी|रिकॉर्ड)\s*(?:को\s*)?(?:update|edit|change|correct|fix|modify|amend|revise|अपडेट|बदल|सुधार)/iu)?.[1];
    const rawTarget = q.match(/\b(?:update|edit|change|correct|fix|modify|amend|revise)\s+(?:the\s+|my\s+)?(.+?)\s+(?:transaction|expense|income|payment|purchase|entry|record)\b/i)?.[1]
      ?? hindiTarget
      ?? itemBeforeRecord
      ?? q.match(/\b(?:for|of|about)\s+(.+?)(?=\s+(?:to|on|date|category|amount|payment method)\b|$)/i)?.[1];
    const categoryText = q.match(/\bcategory\b.*?\b(?:to|as|into)\s+(.+?)(?=$|[,.])/i)?.[1];
    const descriptionText = q.match(/\bdescription\b.*?\b(?:to|as)\s+(.+?)(?=$|[,.])/i)?.[1];
    const methodText = q.match(/\bpayment method\b.*?\b(?:to|as)\s+(cash|upi|card|bank transfer|other)\b/i)?.[1]?.toLowerCase();
    const methodMap: Record<string, PaymentMethod> = {
      cash: "cash", upi: "upi", card: "card", "bank transfer": "bank_transfer", other: "other",
    };
    const dateAlternation = "(?:20\\d{2}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\s*,?\\s+20\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]20\\d{2}|day before yesterday|two days ago|yesterday|tomorrow|today)";
    const newDateText = q.match(new RegExp("\\bdate\\s+(?:to|as)\\s+(" + dateAlternation + ")\\b", "i"))?.[1]
      ?? q.match(new RegExp("\\b(?:move|shift|change)\\b.*?\\bto\\s+(" + dateAlternation + ")\\b", "i"))?.[1];
    const recordDateText = q.match(new RegExp("\\b(?:on|dated|from)\\s+(" + dateAlternation + ")\\b", "i"))?.[1]
      ?? q.match(/\b(day before yesterday|two days ago|yesterday|tomorrow|today|kal|aaj|parso|parson)\b/i)?.[1]
      ?? (!newDateText ? q.match(new RegExp("\\b(" + dateAlternation + ")\\b", "i"))?.[1] : undefined);
    const amountAfterChange = q.match(/\b(?:to|now|amount to)\s*((?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:k|thousand|lakh|lac|lakhs|lacs))?)/i)?.[1];
    const amountValues = extractCurrencyAmountValues(q);
    const amountMinor = amountAfterChange
      ? extractAmountMinor(amountAfterChange)
      : hindiRecordUpdate && amountValues.length === 1
        ? amountValues[0]
        : undefined;
    return {
      kind: "transaction", operation: "update", monthKey: activeMonth,
      targetName: cleanName(rawTarget),
      amountMinor,
      category: categoryText ? extractCategory(categoryText) : undefined,
      date: newDateText ? extractDate(newDateText, today) : undefined,
      recordDate: recordDateText ? extractDate(recordDateText, today) : undefined,
      description: descriptionText ? cleanName(descriptionText) : undefined,
      paymentMethod: methodText ? methodMap[methodText] : undefined,
    };
  }

  const commitmentAction = /\b(add|create|track|set|update|change|increase|reduce|raise|lower|cancel|pause|resume|stop)\b.*\b(bill|subscription|commitment|recurring payment)\b|\b(cancel|pause|resume|update|increase|reduce|raise|lower)\b.*\b(netflix|spotify|youtube|prime|bill|subscription)\b|\b(bill|subscription|commitment)\b.*\b(add|create|update|change|increase|reduce|raise|lower|cancel|pause|resume)\b/i.test(q);
  if (commitmentAction && !/\?| \b(which|what|show|list|how much|when is)\b/i.test(q)) {
    const operation = /\b(cancel|stop)\b|रद्द/i.test(q) ? "cancel"
      : /\bpause\b/i.test(q) ? "pause"
      : /\bresume\b/i.test(q) ? "resume"
      : /\b(update|change|increase|reduce|raise|lower)\b/i.test(q) ? "update" : "create";
    const kind: CommitmentKind = /\b(subscription|netflix|spotify|youtube premium|prime|hotstar)\b/i.test(q) ? "subscription"
      : /\b(other recurring|recurring payment)\b/i.test(q) ? "other" : "bill";
    const name = cleanName(
      q.match(/\b(?:add|create|track|set)\s+(?:a|an|the|new)?\s*(.+?)\s+(?:bill|subscription|commitment|recurring payment)\b/i)?.[1]
      ?? q.match(/\b(?:bill|subscription|commitment)\s+(?:named|called|for)\s+(.+?)(?=\s+(?:of|to|by|with|₹|rs\b)|$)/i)?.[1]
      ?? q.match(/\b(netflix|spotify|youtube premium|amazon prime|hotstar)\b/i)?.[1],
    );
    const targetName = cleanName(
      q.match(/\b(?:cancel|stop|pause|resume|update|change|increase|reduce|raise|lower)\s+(?:my\s+)?(.+?)\s+(?:bill|subscription|commitment)\b/i)?.[1]
      ?? q.match(/\b(netflix|spotify|youtube premium|amazon prime|hotstar)\b/i)?.[1],
    );
    return {
      kind: "commitment",
      operation,
      monthKey: activeMonth,
      name: operation === "create" ? name : undefined,
      targetName: operation === "create" ? undefined : targetName,
      amountMinor: operation === "update" && /\b(increase|raise|reduce|lower)\b.*\bby\b/i.test(q) ? undefined : extractAmountMinor(q),
      relativeAmountChange: operation === "update" && /\b(increase|raise|reduce|lower)\b.*\bby\b/i.test(q),
      commitmentKind: kind,
      category: extractCategory(q),
      frequency: extractFrequency(q),
      dueDate: extractDate(q, today),
    };
  }
  return null;
}

function mergeDraft(base: PipFinanceActionDraft, input: string, today: string): PipFinanceActionDraft {
  const amountMinor = extractAmountMinor(input);
  const date = extractDate(input, today);
  const category = extractCategory(input);
  const frequency = extractFrequency(input);
  const simpleAnswer = input.trim().replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "").slice(0, 80);
  const canUseAsName = simpleAnswer.length >= 2 && simpleAnswer.length <= 60
    && simpleAnswer.split(/\s+/).length <= 5
    && !amountMinor && !date && !category && !frequency
    && !/\b(i|we|want|need|please|thanks|thank|okay|ok|sure|done|got|spent|paid|bought|received|earned|transferred|update|change|create|add|set|show|tell|explain|where|which|what|how|why|yes|no|haan|nahi)\b/i.test(simpleAnswer)
    && !/[?？]/.test(simpleAnswer)
    && !/^(हाँ|नहीं|शुक्रिया|धन्यवाद|ठीक है|दिखाओ|बताओ|कहाँ|किस|क्या|कैसे|कितना|कितनी)/.test(simpleAnswer);
  const targetDate = base.kind === "transaction" && !base.targetName ? date : undefined;
  const transactionDate = base.kind === "transaction" && base.targetName ? date : undefined;
  const transactionName = base.kind === "transaction" && !base.targetName
    ? cleanName(input.replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ").replace(/\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/g, " ").replace(/\b(?:on|dated)\b/gi, " "))
    : undefined;
  return {
    ...base,
    ...(amountMinor !== undefined ? { amountMinor } : {}),
    ...(date && base.kind === "goal" ? { targetDate: date } : {}),
    ...(date && base.kind === "commitment" ? { dueDate: date } : {}),
    ...(targetDate ? { recordDate: targetDate } : {}),
    ...(transactionDate ? { date: transactionDate } : {}),
    ...(category ? { category } : {}),
    ...(frequency ? { frequency } : {}),
    ...(transactionName && !base.targetName ? { targetName: transactionName } : {}),
    ...(canUseAsName && base.kind !== "budget" && base.kind !== "transaction" && !base.name && base.operation === "create" ? { name: simpleAnswer } : {}),
    ...(canUseAsName && base.kind !== "budget" && base.kind !== "transaction" && base.operation !== "create" && !base.targetName ? { targetName: simpleAnswer } : {}),
  };
}

type MissingField = "category" | "amount" | "newTotal" | "name" | "frequency" | "dueDate" | "targetDate" | "targetName" | "amountOrTarget";

function missingField(draft: PipFinanceActionDraft): MissingField | null {
  if (draft.kind === "transaction") {
    if (!draft.targetName && !draft.recordDate) return "targetName";
    return draft.amountMinor === undefined && !draft.category && !draft.date && !draft.description && !draft.paymentMethod
      ? "amountOrTarget" : null;
  }
  if (draft.kind === "budget") return !draft.category ? "category" : draft.amountMinor === undefined ? draft.relativeAmountChange ? "newTotal" : "amount" : null;
  if (draft.kind === "commitment") {
    if (draft.operation === "create") return !draft.name ? "name" : draft.amountMinor === undefined ? "amount" : !draft.frequency ? "frequency" : !draft.dueDate ? "dueDate" : null;
    if (!draft.targetName) return "targetName";
    if (draft.operation === "update" && draft.amountMinor === undefined && draft.relativeAmountChange) return "newTotal";
    if (draft.operation === "update" && draft.amountMinor === undefined && !draft.dueDate && !draft.frequency) return "amountOrTarget";
    return null;
  }
  if (draft.operation === "create") return !draft.name ? "name" : draft.amountMinor === undefined ? "amountOrTarget" : !draft.targetDate ? "targetDate" : null;
  if (!draft.targetName) return "targetName";
  if (draft.operation === "contribute" && draft.amountMinor === undefined) return "amount";
  if (draft.operation === "update" && draft.amountMinor === undefined && draft.relativeAmountChange) return "newTotal";
  if (draft.operation === "update" && draft.amountMinor === undefined && !draft.targetDate) return "amountOrTarget";
  return null;
}

function questionFor(field: MissingField, language: "en" | "hi", kind: PipFinanceActionDraft["kind"]): string {
  if (language === "hi") {
    const questions: Record<MissingField, string> = {
      category: "किस खर्च की श्रेणी के लिए बजट बनाना है? जैसे Groceries या Transport.",
      amount: "कितनी राशि रखनी है? ₹ में बताएं।",
      newTotal: "नई कुल मासिक सीमा या नया लक्ष्य कितना होना चाहिए? कृपया पूरी राशि ₹ में बताएं, केवल बढ़ोतरी या कमी नहीं।",
      name: kind === "commitment" ? "इस बिल या सब्सक्रिप्शन का नाम क्या है?" : kind === "transaction" ? "किस लेन-देन को बदलना है? उसका विवरण या व्यापारी का नाम बताएं।" : "इस बचत लक्ष्य का नाम क्या रखें?",
      frequency: "यह भुगतान कितनी बार होता है: weekly, monthly, quarterly या yearly?",
      dueDate: "इसकी अगली देय तारीख क्या है? कृपया YYYY-MM-DD में बताएं।",
      targetDate: "आप इस बचत लक्ष्य को किस तारीख तक पूरा करना चाहते हैं? YYYY-MM-DD में बताएं।",
      targetName: kind === "transaction" ? "किस लेन-देन को बदलना है? उसका विवरण या व्यापारी का नाम और जरूरत हो तो तारीख बताएं।" : "कौन सा पहले से मौजूद बिल या बचत लक्ष्य बदलना है? उसका नाम बताएं।",
      amountOrTarget: "कौन सी राशि या तारीख बदलनी है? नई राशि ₹ में या नई तारीख YYYY-MM-DD में बताएं。",
    };
    return questions[field];
  }
  const questions: Record<MissingField, string> = {
    category: "Which spending category should this budget cover? For example, Groceries or Transport.",
    amount: "What amount should I use? Please give the amount in rupees.",
    newTotal: "What should the new total limit or target be? Give the full amount in rupees, not just the increase or decrease.",
    name: kind === "commitment" ? "What should I call this bill or subscription?" : kind === "transaction" ? "Which transaction should I update? Give its description or merchant name." : "What should I call this savings goal?",
    frequency: "How often is this payment due: weekly, monthly, quarterly or yearly?",
    dueDate: "What is its next due date? Please use YYYY-MM-DD.",
    targetDate: "By what date do you want to reach this savings goal? Please use YYYY-MM-DD.",
    targetName: kind === "transaction" ? "Which transaction should I update? Give its description or merchant name, and its date if there are similar entries." : "Which existing bill or savings goal should I update? Tell me its name.",
    amountOrTarget: "Which amount or date should I change? Give the new amount in rupees or the new date as YYYY-MM-DD.",
  };
  return questions[field];
}

function isQuestionOrIndependentTransaction(text: string): boolean {
  return /[?？]/.test(text)
    || /^\s*(where|which|what|how|why|show|list|compare|explain|can you|could you|tell me|i spent|we spent|i paid|we paid|i bought|we bought|i received|we received|i earned|we earned)\b/i.test(text)
    || /^\s*(कहाँ|किस|क्या|कैसे|कितना|कितनी|दिखाओ|बताओ|समझाओ|आज|कल).*(?:₹|rs\.?|रुपये|रुपए|खर्च|दिया|खरीदा|मिला|कमाया)/i.test(text)
    || /\b(i|we)\s+(spent|paid|bought|received|earned|transferred)\b/i.test(text);
}

export function parsePipFinanceAction(
  input: string,
  today: string,
  activeMonth: string,
  pending: PipFinanceActionDraft | null = null,
  language: "en" | "hi" = "en",
): PipFinanceActionResult {
  const text = input.trim();
  if (!text) return { kind: "not-action" };
  if (pending && /^(cancel|stop|never mind|nevermind|रद्द|रहने दो)$/i.test(text)) return { kind: "cancelled" };
  const parsed = findActionStart(text, today, activeMonth);
  if (pending && !parsed && isQuestionOrIndependentTransaction(text)) return { kind: "not-action" };
  const draft = parsed && pending?.kind === "transaction" && parsed.kind === "transaction"
    ? {
      ...pending,
      ...parsed,
      targetName: pending.targetName ?? parsed.targetName,
      amountMinor: parsed.amountMinor ?? pending.amountMinor,
      category: parsed.category ?? pending.category,
      date: parsed.date ?? pending.date,
      recordDate: parsed.recordDate ?? pending.recordDate,
      description: parsed.description ?? pending.description,
      paymentMethod: parsed.paymentMethod ?? pending.paymentMethod,
    }
    : parsed ?? (pending ? mergeDraft(pending, text, today) : null);
  if (!draft) return { kind: "not-action" };
  const resolved = { ...draft, monthKey: draft.kind === "budget" ? (draft.monthKey || activeMonth) : activeMonth };
  if (resolved.kind === "transaction" && !/\b(?:to|now|amount to)\s*(?:₹|rs\.?|inr)/i.test(text)) {
    const amounts = extractCurrencyAmountValues(text);
    if (amounts.length > 1) {
      return {
        kind: "pending",
        draft: resolved,
        question: language === "hi"
          ? "मुझे अलग-अलग नई राशियाँ सुनाई दीं। कॉफी के रिकॉर्ड में कौन सी एक नई राशि रखनी है?"
          : "I heard different amounts. Which single new amount should I use for the coffee transaction?",
      };
    }
    if (resolved.amountMinor === undefined && amounts.length === 1) resolved.amountMinor = amounts[0];
  }
  const missing = missingField(resolved);
  if (missing) return { kind: "pending", draft: resolved, question: questionFor(missing, language, resolved.kind) };
  return { kind: "ready", draft: resolved };
}

export function findCommitmentTarget(draft: PipFinanceActionDraft, commitments: readonly Commitment[]): Commitment | null {
  const target = (draft.targetName ?? draft.name ?? "").toLowerCase().trim();
  if (!target) return null;
  const matches = commitments.filter((item) => item.status !== "cancelled"
    && [item.name, item.merchant ?? ""].some((label) => {
      const normalized = label.toLowerCase().trim();
      return normalized.length >= 2 && (normalized === target || normalized.includes(target) || target.includes(normalized));
    }));
  return matches.length === 1 ? matches[0] ?? null : null;
}

export function findTransactionTarget(draft: PipFinanceActionDraft, transactions: readonly Transaction[]): Transaction | null {
  const target = (draft.targetName ?? "").toLowerCase().trim();
  const dateCandidates = transactions.filter((item) => !draft.recordDate || item.date === draft.recordDate);
  if (!target) return draft.recordDate && dateCandidates.length === 1 ? dateCandidates[0] ?? null : null;
  const candidates = dateCandidates.filter((item) => {
    const description = item.description.toLowerCase();
    const merchant = (item.merchant ?? "").toLowerCase();
    return description.includes(target) || merchant.includes(target)
      || target.includes(description) || (merchant.length > 0 && target.includes(merchant));
  });
  const exact = candidates.filter((item) =>
    item.description.toLowerCase() === target || (item.merchant ?? "").toLowerCase() === target,
  );
  if (exact.length === 1) return exact[0] ?? null;
  if (exact.length > 1) return null;
  return candidates.length === 1 ? candidates[0] ?? null : null;
}

export function findGoalTarget(draft: PipFinanceActionDraft, goals: readonly SavingsGoal[]): SavingsGoal | null {
  const target = (draft.targetName ?? draft.name ?? "").toLowerCase().trim();
  if (!target) return null;
  const matches = goals.filter((item) => item.status === "active" && item.name.toLowerCase().includes(target));
  return matches.length === 1 ? matches[0] ?? null : null;
}
