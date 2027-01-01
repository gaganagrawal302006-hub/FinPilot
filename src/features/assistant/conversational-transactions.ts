import type {
  PaymentMethod,
  Transaction,
  TransactionType,
} from "../../types/finance";
import { parseRupeesToPaise } from "../../lib/formatters";
import { detectPipLanguage, type PipConversationIntent } from "./conversation-language";

export interface ConversationalTransactionDraft {
  type: TransactionType;
  amountMinor?: number;
  description?: string;
  category?: string;
  date: string;
  paymentMethod: PaymentMethod;
  merchant?: string;
  note?: string;
}

type ParsedTransaction = Omit<Transaction, "id">;
export type ConversationalTransactionResult =
  | { kind: "not-transaction" }
  | { kind: "cancelled" }
  | { kind: "needs-clarification"; question: string }
  | {
      kind: "needs-details";
      draft: ConversationalTransactionDraft;
      missing: "amount" | "description" | "amount-and-description";
      question: string;
    }
  | { kind: "ready"; transaction: ParsedTransaction };

const COMMON_CORRECTIONS: Array<[RegExp, string]> = [
  [/\bspnt\b/gi, "spent"],
  [/\bspended\b/gi, "spent"],
  [/\bexpanse\b/gi, "expense"],
  [/\bexpens\b/gi, "expense"],
  [/\bexpsense\b/gi, "expense"],
  [/\brecived\b/gi, "received"],
  [/\breceved\b/gi, "received"],
  [/\brecie ved\b/gi, "received"],
  [/\bincom\b/gi, "income"],
  [/\bcofee\b/gi, "coffee"],
  [/\bcoffe\b/gi, "coffee"],
  [/\brupes\b/gi, "rupees"],
  [/\brupe\b/gi, "rupee"],
  [/\bkharcha\b/gi, "kharcha"],
];

function normaliseText(value: string): string {
  return COMMON_CORRECTIONS.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value)
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const EXPENSE_INTENT = /\b(spent|spend|expense|expenses|paid|pay|bought|purchase|purchased|debited|debit|kharch|kharcha|kharch kiya|kharida|kharide|diye|de diye|lag gaye|cost me)\b|(?:खर्च|खर्चा|खरीदा|खरीदी|खरीदे|भुगतान|चुकाया|पैसे दिए|खाया|पीया|पिया|पी)/i;
const INCOME_INTENT = /\b(income|received|receive|got|earned|salary|stipend|allowance|credited|credit|refund|gift|kamaya|kamaye|mila|mili|aaye|aayi|paise mile|paisa aaya)\b|(?:कमाई|कमाया|कमाए|मिला|मिली|आया|आई|आयी|सैलरी|वेतन|जमा हुए|क्रेडिट हुआ)/i;
const QUESTION_OR_INTENTION = /\b(how much|how many|how did i|what did i|what have i|where did i|when did i|why did i|did i|have i|show me|tell me|can you tell me|should i|should we|can i|could i|would i|what if|planning to|plan to|want to|need to|going to|will|tomorrow|next week|next month|later today|intend to|budget for|can afford|afford|compare|forecast|predict|will i|kitna kharch|kitne paise)\b|(?:कितना खर्च|कितने पैसे|क्या मैंने|क्या मुझे|मैंने कितना|मैंने कितने|कितना खर्च किया|किस पर खर्च|कब खर्च किया|कैसे बचाऊँ|कितना बचा|करूँगा|करूंगा|करेंगे|करूँगी|दूँगा|दूँगी|करना है|आने वाले)/i;
const PAYMENT_METHODS: Array<[RegExp, PaymentMethod]> = [
  [/\b(upi|gpay|google pay|phonepe|paytm)\b|यूपीआई/i, "upi"],
  [/\b(cash|cash mein|cash me|nakad)\b|नकद|कैश/i, "cash"],
  [/\b(card|debit card|credit card)\b|कार्ड/i, "card"],
  [/\b(bank transfer|neft|imps|rtgs|bank)\b|बैंक ट्रांसफर/i, "bank_transfer"],
];
const CATEGORY_RULES: Array<{ category: string; patterns: RegExp }> = [
  { category: "Food and drinks", patterns: /\b(tea|chai|chay|coffee|snack|snacks|food|breakfast|lunch|dinner|restaurant|cafe|juice|pizza|burger|meal|samosa)\b|चाय|कॉफी|नाश्ता|खाना|समोसा|जूस/i },
  { category: "Groceries", patterns: /\b(grocery|groceries|vegetable|vegetables|fruit|fruits|milk|kirana|ration|sabzi)\b|सब्जी|किराना|दूध|फल|राशन/i },
  { category: "Transport", patterns: /\b(auto|rickshaw|ola|uber|cab|taxi|bus|metro|train|fuel|petrol|diesel|transport|travel|rapido)\b|ऑटो|रिक्शा|बस|मेट्रो|ट्रेन|पेट्रोल|डीजल|यात्रा/i },
  { category: "Shopping", patterns: /\b(shopping|clothes|shirt|shoes|dress|purchase|bought|mall)\b|कपड़े|जूते|खरीदारी/i },
  { category: "Household", patterns: /\b(household|cleaning|repair|furniture|home supplies)\b|घर का सामान|सफाई|मरम्मत/i },
  { category: "Bills and utilities", patterns: /\b(electricity|water bill|gas bill|mobile bill|internet bill|wifi bill|utility)\b|बिजली बिल|पानी का बिल|गैस बिल|मोबाइल बिल|इंटरनेट बिल/i },
  { category: "Health", patterns: /\b(medicine|medicines|doctor|hospital|clinic|medical|pharmacy|health)\b|दवाई|दवा|डॉक्टर|अस्पताल|फार्मेसी/i },
  { category: "Education", patterns: /\b(college|school|course|tuition|book|books|education|exam fee|fees)\b|कॉलेज|स्कूल|कोर्स|ट्यूशन|किताब|फीस|परीक्षा/i },
  { category: "Entertainment", patterns: /\b(movie|movies|cinema|game|gaming|entertainment|ott)\b|फिल्म|मूवी|सिनेमा|गेम/i },
  { category: "Movies & events", patterns: /\b(event|concert|ticket|tickets|show)\b|टिकट|कॉन्सर्ट|कार्यक्रम/i },
  { category: "Subscriptions", patterns: /\b(subscription|netflix|spotify|prime|hotstar)\b|सब्सक्रिप्शन/i },
  { category: "Personal care", patterns: /\b(salon|haircut|grooming|personal care|cosmetic)\b|सैलून|हेयरकट|कॉस्मेटिक/i },
  { category: "Housing", patterns: /\b(rent|housing|hostel|pg rent)\b|किराया|हॉस्टल|पीजी/i },
];
const INCOME_CATEGORIES: Array<{ category: string; patterns: RegExp }> = [
  { category: "Salary", patterns: /\b(salary|paycheck|pay cheque|wage)\b|सैलरी|वेतन/i },
  { category: "Freelance", patterns: /\b(freelance|freelancing|client payment|project payment)\b|फ्रीलांस/i },
  { category: "Allowance", patterns: /\b(allowance|pocket money|pocketmoney)\b|जेब खर्च|पॉकेट मनी/i },
  { category: "Business", patterns: /\b(business|sales|revenue|commission)\b|बिजनेस|बिक्री|कमीशन/i },
  { category: "Refund", patterns: /\b(refund|cashback|cash back|reimbursement)\b|रिफंड|कैशबैक/i },
  { category: "Gift", patterns: /\b(gift|birthday money|present)\b|उपहार|गिफ्ट/i },
];

function localDateOffset(today: string, days: number): string {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(year ?? 2027, (month ?? 1) - 1, (day ?? 1) + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validIsoDate(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) return undefined;
  return value;
}

function extractDate(text: string, today: string): string {
  if (/\b(day before yesterday|two days ago|parso)\b|परसों/i.test(text)) return localDateOffset(today, -2);
  if (/\b(yesterday|kal)\b|कल/i.test(text)) return localDateOffset(today, -1);
  if (/\b(today|aaj)\b|आज/i.test(text)) return today;
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
  if (iso && validIsoDate(iso)) return iso;
  const local = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (local) {
    const day = String(local[1]).padStart(2, "0");
    const month = String(local[2]).padStart(2, "0");
    const value = `${local[3]}-${month}-${day}`;
    if (validIsoDate(value)) return value;
  }
  return today;
}

function amountToMinor(raw: string, unit = ""): number | undefined {
  const cleaned = raw.replace(/,/g, "");
  const parsed = parseRupeesToPaise(cleaned);
  if (parsed === null) return undefined;
  const multiplier = /^(k|thousand)$/i.test(unit) ? 1_000 : /^(lakh|lac|lakhs|lacs)$/i.test(unit) ? 100_000 : 1;
  const amount = parsed * multiplier;
  return Number.isSafeInteger(amount) && amount > 0 ? amount : undefined;
}

function extractAmount(text: string): number | undefined {
  const currency = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac|lakhs|lacs)?\b/i);
  if (currency?.[1]) return amountToMinor(currency[1], currency[2] ?? "");
  const unit = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac|lakhs|lacs)\b/i);
  if (unit?.[1]) return amountToMinor(unit[1], unit[2] ?? "");
  const rupees = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|rup(?:ay|aye)|रुपये|रुपए)\b/i);
  if (rupees?.[1]) return amountToMinor(rupees[1]);
  const afterIntent = text.match(/\b(?:spent|paid|pay|bought|earned|received|got|salary(?:\s+of)?|income(?:\s+of)?|kharch(?:a)?|kharch kiya|kharida|mila|mili)\s+(?:of\s+)?([\d,]+(?:\.\d{1,2})?)\b/i);
  if (afterIntent?.[1]) return amountToMinor(afterIntent[1]);
  return undefined;
}

function extractPaymentMethod(text: string): PaymentMethod {
  for (const [pattern, method] of PAYMENT_METHODS) if (pattern.test(text)) return method;
  return "other";
}

function getCategory(type: TransactionType, text: string): string {
  if (type === "income") {
    return INCOME_CATEGORIES.find((item) => item.patterns.test(text))?.category ?? "Other income";
  }
  return CATEGORY_RULES.find((item) => item.patterns.test(text))?.category ?? "Other";
}

function cleanDescription(value: string): string {
  return value
    .replace(/^(?:my|the|a|an)\s+/i, "")
    .replace(/\b(?:today|yesterday|kal|aaj|via|using|by|cash|upi|gpay|google pay|phonepe|paytm|card|debit card|credit card|bank transfer|neft|imps)\b.*$/i, "")
    .replace(/\b(?:i|we)\s+(?:have\s+)?(?:spent|paid|bought|received|got|earned)\b/i, "")
    .replace(/\b(?:spent|spend|paid|bought|purchase|purchased|received|earned|salary came|came|got|kharch(?:a)? kiya|kharch kiya|kiya|hua|hui)\b/gi, "")
    .replace(/^(?:on|for|of|as|ka|ki|ke|mein|me)\s+/i, "")
    .replace(/[₹]?\s*[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs)?/gi, "")
    .replace(/\b(?:note|optional note):.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .trim();
}

function extractPurpose(text: string, type: TransactionType): { description?: string; merchant?: string; note?: string } {
  const note = text.match(/\b(?:note|optional note)\s*:\s*(.+)$/i)?.[1]?.trim();
  const atMerchant = text.match(/\b(?:at|from)\s+([a-z0-9 .&'-]{2,60})$/i)?.[1]?.trim();
  const onFor = text.match(/\b(?:on|for)\s+(.+?)(?=\s+(?:via|using|by|at|from|note:)|$)/i)?.[1];
  let purpose = onFor ?? "";
  if (!purpose) {
    const vocab = type === "income"
      ? ["salary", "stipend", "freelance", "allowance", "pocket money", "business", "refund", "gift", "सैलरी", "वेतन", "रिफंड", "उपहार"]
      : ["tea", "chai", "chay", "coffee", "snack", "food", "groceries", "grocery", "auto", "rickshaw", "transport", "bus", "metro", "fuel", "petrol", "rent", "shopping", "medicine", "college", "book", "movie", "subscription", "bill", "चाय", "कॉफी", "नाश्ता", "खाना", "ऑटो", "रिक्शा", "किराया", "सब्जी", "दवाई", "किताब"];
    const lower = text.toLowerCase();
    purpose = vocab.find((word) => lower.includes(word.toLowerCase())) ?? "";
  }
  if (!purpose && atMerchant) purpose = text.slice(0, text.toLowerCase().indexOf(" at "));
  const description = cleanDescription(purpose);
  return {
    ...(description ? { description: description.slice(0, 120) } : {}),
    ...(atMerchant ? { merchant: atMerchant.replace(/\b(?:yesterday|today|aaj|kal)\b.*$/i, "").trim() } : {}),
    ...(note ? { note: note.slice(0, 240) } : {}),
  };
}

function needsDetails(draft: ConversationalTransactionDraft, language: "en" | "hi"): ConversationalTransactionResult {
  if (!draft.amountMinor && !draft.description) {
    return {
      kind: "needs-details", draft, missing: "amount-and-description",
      question: language === "hi"
        ? "कितनी राशि थी और वह किस लिए थी? जैसे: किराने के लिए ₹120।"
        : "What was the amount, and what was it for? For example, ₹120 for groceries.",
    };
  }
  if (!draft.amountMinor) {
    return {
      kind: "needs-details", draft, missing: "amount",
      question: language === "hi"
        ? `${draft.description} के लिए कितने रुपये थे? जैसे: ₹500।`
        : `How much was the ${draft.description} ${draft.type === "expense" ? "expense" : "income"}? For example, ₹500.`,
    };
  }
  return {
    kind: "needs-details", draft, missing: "description",
    question: language === "hi"
      ? `₹${(draft.amountMinor / 100).toLocaleString("en-IN")} किस लिए थे? जैसे: खाना, यात्रा या बिल।`
      : `What was the ₹${(draft.amountMinor / 100).toLocaleString("en-IN")} for? For example, food, transport or a bill.`,
  };
}

export function parseConversationalTransaction(
  input: string,
  pending: ConversationalTransactionDraft | null,
  today: string,
  intentHint?: PipConversationIntent,
): ConversationalTransactionResult {
  const text = normaliseText(input);
  if (!text) return { kind: "not-transaction" };
  if (pending && /^(cancel|never mind|nevermind|stop|don't save|do not save|रद्द करो|मत सेव करो)$/i.test(text)) {
    return { kind: "cancelled" };
  }

  const language = detectPipLanguage(input);
  const expense = EXPENSE_INTENT.test(text);
  const income = INCOME_INTENT.test(text);
  const hintedType = intentHint === "record_expense" ? "expense" : intentHint === "record_income" ? "income" : undefined;
  const isQuestionOrPlan = QUESTION_OR_INTENTION.test(text);
  const hasExplicitTransactionVerb = expense !== income;
  const explicitIntent = !isQuestionOrPlan && (
    hasExplicitTransactionVerb || (!pending && hintedType !== undefined && intentHint !== "question" && intentHint !== "other")
  );
  const isPendingReply = Boolean(pending && intentHint !== "question" && !isQuestionOrPlan && !hasExplicitTransactionVerb);

  if (explicitIntent || isPendingReply) {
    const rupeeAmounts = text.match(/₹\s*[\d,]+(?:\.\d{1,2})?/g) ?? [];
    const withoutRupeeAmounts = text.replace(/₹\s*[\d,]+(?:\.\d{1,2})?/g, " ");
    const labelledAmounts = withoutRupeeAmounts.match(/(?:rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?|[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs|rupees?|rupaye|रुपये|रुपए)\b/gi) ?? [];
    const dateFreeText = text
      .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ")
      .replace(/\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/g, " ");
    const numericValues = dateFreeText.match(/\b\d[\d,]*(?:\.\d{1,2})?\b/g) ?? [];
    const amountOccurrences = rupeeAmounts.length + labelledAmounts.length;
    const multipleUnlabelledValues = amountOccurrences === 0
      && numericValues.length > 1
      && /\b(?:and|plus|aur)\b|और|तथा/i.test(text);
    if (amountOccurrences > 1 || multipleUnlabelledValues) {
      return { kind: "needs-clarification", question: language === "hi" ? "मुझे एक से अधिक राशियाँ मिली हैं। कृपया एक बार में एक ही आय या खर्च बताएं, ताकि गलत एंट्री सेव न हो।" : "I found more than one amount. Please tell me one income or expense at a time so I do not save the wrong entry." };
    }
  }
  let draft: ConversationalTransactionDraft;

  if (explicitIntent) {
    const type: TransactionType = hintedType ?? (income ? "income" : "expense");
    const amountMinor = extractAmount(text);
    const purpose = extractPurpose(text, type);
    const keyword = text.match(/\b(salary|stipend|allowance|refund|gift|freelance|business)\b|सैलरी|वेतन|रिफंड|उपहार/i)?.[0];
    const description = purpose.description ?? (type === "income" && keyword ? cleanDescription(keyword) : undefined);
    draft = {
      type,
      ...(amountMinor ? { amountMinor } : {}),
      ...(description ? { description } : {}),
      category: getCategory(type, text),
      date: extractDate(text, today),
      paymentMethod: extractPaymentMethod(text),
      ...(purpose.merchant ? { merchant: purpose.merchant } : {}),
      ...(purpose.note ? { note: purpose.note } : {}),
    };
  } else if (isPendingReply && pending) {
    const amountMinor = extractAmount(text);
    const acknowledgement = /^(thanks|thank you|thx|ok|okay|yes|no|cool|done|got it|alright|धन्यवाद|ठीक है|हाँ|नहीं)$/i.test(text);
    const unrelatedSentence = /^(?:i|we|you|he|she|they|it)\\s+(?:like|love|think|feel|am|are|was|were|have|has|want|need|can|could|should|will|would|watched|listened|saw|read|went|know|remember|agree|understand)\\b/i.test(text)
      || /^(?:मैं|हम|आप|तुम|मुझे)\\s+(?:पसंद|लगता|लगती|सोच|देख|सुना|समझ)/u.test(text);
    if (acknowledgement || unrelatedSentence) return needsDetails(pending, language);
    const purpose = extractPurpose(text, pending.type);
    const candidateDescription = purpose.description ?? (!pending.description && !amountMinor ? cleanDescription(text) : undefined);
    const description = candidateDescription && candidateDescription.split(/\\s+/).length <= 8 ? candidateDescription : undefined;
    draft = {
      ...pending,
      ...(amountMinor ? { amountMinor } : {}),
      ...(description ? { description } : {}),
      ...(purpose.description ? { category: getCategory(pending.type, text) } : {}),
      ...(purpose.merchant ? { merchant: purpose.merchant } : {}),
      ...(purpose.note ? { note: purpose.note } : {}),
      ...(/\b(today|aaj|yesterday|kal|day before yesterday)\b|आज|कल|परसों/i.test(text)
        ? { date: extractDate(text, today) } : {}),
      ...(extractPaymentMethod(text) !== "other" ? { paymentMethod: extractPaymentMethod(text) } : {}),
    };
  } else {
    return { kind: "not-transaction" };
  }

  if (draft.amountMinor && draft.description) {
    const description = draft.description.slice(0, 120);
    return {
      kind: "ready",
      transaction: {
        type: draft.type,
        amountMinor: draft.amountMinor,
        currency: "INR",
        description,
        ...(draft.merchant ? { merchant: draft.merchant } : {}),
        category: draft.category ?? getCategory(draft.type, text),
        date: draft.date,
        paymentMethod: draft.paymentMethod,
        source: "manual",
        verificationStatus: "user_entered",
        hasReceipt: false,
        ...(draft.note ? { note: draft.note } : {}),
      },
    };
  }
  return needsDetails(draft, language);
}
