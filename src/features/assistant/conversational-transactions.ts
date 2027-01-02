import type {
  PaymentMethod,
  Transaction,
  TransactionType,
} from "../../types/finance";
import { parseRupeesToPaise } from "../../lib/formatters";
import { detectPipLanguage, type PipConversationIntent } from "./conversation-language";
import type { PipLearnedAlias } from "./pip-personal-memory";
import { normaliseSpokenMoneyAmounts } from "./spoken-numbers";
import { parsePurchasePrice } from "./purchase-planner";

export interface ConversationalTransactionDraft {
  type: TransactionType;
  amountMinor?: number;
  description?: string;
  category?: string;
  date: string;
  paymentMethod: PaymentMethod;
  merchant?: string;
  note?: string;
  loanRecipient?: string;
  loanRepaymentExpectation?: "unknown" | "expected" | "not_expected";
  loanExpectedRepaymentDate?: string;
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
  [/\bidiye\b/gi, "diye"],
  [/\bkharchh\b/gi, "kharch"],
  [/\bgaajar\b/gi, "gajar"],
];

function normaliseText(value: string): string {
  const corrected = COMMON_CORRECTIONS.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value);
  return normaliseSpokenMoneyAmounts(corrected)
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function isReferencedTransactionRequest(input: string): boolean {
  const text = normaliseText(input);
  const asksToAdd = /\b(?:add|save|record|enter|include|log)\b/i.test(text);
  const namesAnEntry = /\b(?:entry|transaction|expense|payment|record)\b/i.test(text);
  const refersBack = /\b(?:provided|mentioned|shared|said|told|earlier|above|previous|specified|same)\b|\b(?:pehle|pichhli|pichhle)\b|पहले|पिछली|पिछले|ऊपर/i.test(text);
  return asksToAdd && namesAnEntry && refersBack;
}

const EXPENSE_INTENT = /\b(spent|spend|expended|expend|expenditure|expense|expenses|paid|pay|bought|purchase|purchased|debited|debit|sent|transferred|transfer|gave|given|lent|loaned|kharch|kharcha|kharch kiya|kharch kiye|kharida|kharidi|kharide|diye|de diye|de diya|diya|di|uda diye|uda diya|uda|lag gaye|lagaye|lagaya|liya|liye|lii|cost me)\b|(?:खर्च|खर्चा|खर्च किए|खर्च किये|खरीदा|खरीदी|खरीदे|दिए|दिया|भेजे|भेजा|उधार|ली|लिया|भुगतान|चुकाया|पैसे दिए|उड़ा दिए|खाया|पीया|पिया|पी)/i;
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
  { category: "Groceries", patterns: /\b(grocery|groceries|vegetable|vegetables|fruit|fruits|milk|kirana|ration|sabzi|sabji|gajar|gaajar|carrot|carrots|aloo|potato|tamatar|tomato|pyaz|onion|bhindi|okra)\b|सब्जी|सब्ज़ी|गाजर|आलू|टमाटर|प्याज|भिंडी|किराना|दूध|फल|राशन/i },
  { category: "Transport", patterns: /\b(auto|rickshaw|ola|uber|cab|taxi|bus|metro|train|fuel|petrol|diesel|transport|travel|rapido)\b|ऑटो|रिक्शा|बस|मेट्रो|ट्रेन|पेट्रोल|डीजल|यात्रा/i },
  { category: "Shopping", patterns: /\b(shopping|clothes|shirt|shoes|dress|purchase|bought|mall|kharida|kharidi|kharide|khareeda|khareedi|khareede)\b|कपड़े|जूते|खरीदारी|खरीदा|खरीदी|खरीदे/i },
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
  const namedMonths: Record<string, string> = { jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03", apr: "04", april: "04", may: "05", jun: "06", june: "06", jul: "07", july: "07", aug: "08", august: "08", sep: "09", sept: "09", september: "09", oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12" };
  const named = text.match(/\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(20\d{2})\b/i);
  if (named) {
    const month = namedMonths[(named[2] ?? "").toLowerCase()];
    const value = `${named[3]}-${month}-${String(Number(named[1])).padStart(2, "0")}`;
    if (month && validIsoDate(value)) return value;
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
  const parsedPrice = parsePurchasePrice(text);
  if (parsedPrice !== null) return parsedPrice;

  const currencyPrefix = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac|lakhs|lacs)?\b/i);
  if (currencyPrefix?.[1]) return amountToMinor(currencyPrefix[1], currencyPrefix[2] ?? "");

  // Indian speech commonly places the currency marker after the number: "46 rs", "46rs".
  const currencySuffix = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac|lakhs|lacs)?\s*(?:₹|rs\.?|inr|rupees?|rup(?:ay|aye)|रुपये|रुपए)(?=\s|$)/i);
  if (currencySuffix?.[1]) return amountToMinor(currencySuffix[1], currencySuffix[2] ?? "");

  const unit = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac|lakhs|lacs)\b/i);
  if (unit?.[1]) return amountToMinor(unit[1], unit[2] ?? "");
  const rupees = text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|rup(?:ay|aye)|रुपये|रुपए)\b/i);
  if (rupees?.[1]) return amountToMinor(rupees[1]);
  const personLoanAmount = text.match(/\b[\p{L}][\p{L} .]{1,35}\s+ko\s+([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?)?\s*(?:udhaar|udhar|diye|diya|bheje|bheja)\b/iu);
  if (personLoanAmount?.[1]) return amountToMinor(personLoanAmount[1]);
  const afterIntent = text.match(/\b(?:spent|paid|pay|bought|earned|received|got|save|saving|budget|target|goal|bachao|bachana|kharch(?:a)?(?:\s+(?:kiya|kiye|ki))?|uda(?:\s+diye)?|diye|de diya|de diye|kharida|kharidi|liya|liye|lii|mila|mili)\s+(?:of\s+)?([\d,]+(?:\.\d{1,2})?)\b/i);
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
  if (/\b(?:loan|lent|lending|udhaar|udhar)\b|उधार/i.test(text)) return "Loans";
  return CATEGORY_RULES.find((item) => item.patterns.test(text))?.category ?? "Other";
}

function cleanDescription(value: string): string {
  return value
    .replace(/\b(?:today|yesterday|tomorrow|kal|aaj|parso|parson|via|using|cash|upi|gpay|google pay|phonepe|paytm|card|debit card|credit card|bank transfer|neft|imps)\b/gi, " ")
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s+20\d{2}\b/gi, " ")
    .replace(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+20\d{2}\b/gi, " ")
    .replace(/\b(?:i|we|maine|mainee|humne|hum|aaj|ek)\b/gi, " ")
    .replace(/\b(?:have|has|spent|spend|expended|expend|expenditure|paid|pay|bought|buying|purchase|purchased|received|earned|salary came|came|got|kharch(?:a)?|kiya|kiye|diye|de diya|de diye|diya|uda|lagaye|lagaya|liya|liye|lii|kharida|kharidi|kharide|khareeda|khareedi|khareede|hua|hui)\b/gi, " ")
    .replace(/(?:₹\s*[\d,]+(?:\.\d{1,2})?|\b[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|inr|rupees?|rup(?:ay|aye)|रुपये|रुपए))/gi, " ")
    .replace(/\b[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs)?\b/gi, " ")
    .replace(/\b(?:on|for|of|as|a|an|the|my|ek|ka|ki|ke|par|pe|pr|mein|me|ko|se|ke liye)\b/gi, " ")
    .replace(/\b(?:note|optional note):.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .trim();
}

const KNOWN_PURPOSES: Array<{ description: string; patterns: RegExp }> = [
  { description: "tea", patterns: /\b(?:tea|chai|chay)\b|चाय/i },
  { description: "coffee", patterns: /\bcoffee\b|कॉफी/i },
  { description: "carrots", patterns: /\b(?:gajar|gaajar|carrot|carrots)\b|गाजर/i },
  { description: "vegetables", patterns: /\b(?:vegetable|vegetables|sabzi|sabji|tarkari|bhaji)\b|सब्जी|सब्ज़ी/i },
  { description: "fruit", patterns: /\b(?:fruit|fruits|apple|banana|mango|orange)\b|फल|सेब|केला|आम/i },
  { description: "milk", patterns: /\bmilk\b|दूध/i },
  { description: "auto", patterns: /\b(?:auto|rickshaw|rapido)\b|ऑटो|रिक्शा/i },
  { description: "groceries", patterns: /\b(?:grocery|groceries|kirana|ration)\b|किराना|राशन/i },
  { description: "samosa", patterns: /\bsamosa\b|समोसा/i },
  { description: "snacks", patterns: /\b(?:snack|snacks|namkeen)\b|नाश्ता|नमकीन/i },
];

function extractPurpose(text: string, type: TransactionType, learnedAliases: readonly PipLearnedAlias[] = []): { description?: string; category?: string; merchant?: string; note?: string } {
  const note = text.match(/\b(?:note|optional note)\s*:\s*(.+)$/i)?.[1]?.trim();
  const atMerchant = text.match(/\b(?:at|from)\s+([a-z0-9 .&'-]{2,60})$/i)?.[1]?.trim();
  const personTransfer = text.match(/\b(?:sent|transferred|gave|given|lent|loaned|paid)\s+(?:₹?\s*[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|rupees?)?\s*)?(?:to)\s+([\p{L}][\p{L} .'-]{1,35})/iu)?.[1]
    ?? text.match(/\b(?:i\s+)?(?:gave|lent|paid|sent)\s+([\p{L}][\p{L} .'-]{1,35})\s+(?:₹?\s*[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|rupees?)?)/iu)?.[1]
    ?? text.match(/\b([\p{L}][\p{L} .'-]{1,35})\s+ko\s+(?:₹?\s*[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|rupees?)?\s*)?(?:diye|diya|bheje|bheja|udhaar|udhar)\b/iu)?.[1];
  const learned = learnedAliases.find((item) => {
    const phrase = item.phrase.toLocaleLowerCase("en-IN");
    const startIndex = text.indexOf(phrase);
    if (startIndex < 0) return false;
    const before = startIndex > 0 ? text[startIndex - 1] : "";
    const after = text[startIndex + phrase.length] ?? "";
    return (!before || !/[\p{L}\p{N}]/u.test(before)) && (!after || !/[\p{L}\p{N}]/u.test(after));
  });
  const known = type === "expense" ? KNOWN_PURPOSES.find((item) => item.patterns.test(text)) : undefined;
  const trailingPurpose = text.match(/([\p{L}\p{M}][\p{L}\p{M}'-]*(?:\s+[\p{L}\p{M}][\p{L}\p{M}'-]*){0,3})\s+(?:par|pe|pr|mein|me)\b/iu)?.[1];
  const afterPreposition = text.match(/\b(?:on|for|ke liye)\s+(.+?)(?=\s+(?:via|using|by|at|from|note:)\b|$)/i)?.[1];
  const customPhrase = [trailingPurpose, afterPreposition]
    .map((value) => value ? cleanDescription(value) : "")
    .find((value) => value.split(/\s+/).filter(Boolean).length > 1 && !/[\d₹]/.test(value) && !/\b(?:rs\.?|inr|rupees?|rup(?:ay|aye))\b/i.test(value));
  const incomeSource = type === "income" ? text.match(/\bfrom\s+([\p{L}][\p{L} .'-]{1,35})$/iu)?.[1] : undefined;
  const genericItemCandidate = cleanDescription(text);
  const vagueGenericDescription = /^(?:some money|money|some amount|amount|somewhere|some place|a place|place|jagah|kuch|something|anything|stuff|things|expense|income|payment|purchase|transaction|item|cheez|kuch paisa|kuch paise)$/i;
  const genericItem = vagueGenericDescription.test(genericItemCandidate) ? "" : genericItemCandidate;
  const cleanedAfterPreposition = afterPreposition ? cleanDescription(afterPreposition) : "";
  const isVehiclePurchase = type === "expense" && /\b(?:car|vehicle|automobile)\b/i.test(text) && /\b(?:bought|purchase|purchased|buy|kharida|kharidi|khareeda|khareedi)\b/i.test(text);
  const purpose = isVehiclePurchase ? "car purchase" : learned?.description ?? personTransfer ?? incomeSource ?? customPhrase ?? known?.description ?? trailingPurpose ?? (cleanedAfterPreposition || genericItem) ?? "";
  const description = isVehiclePurchase ? "car purchase" : cleanDescription(purpose);
  return {
    ...(description ? { description: description.slice(0, 120) } : {}),
    ...(learned?.category ? { category: learned.category } : {}),
    ...(atMerchant ? { merchant: atMerchant.replace(/\b(?:yesterday|today|aaj|kal)\b.*$/i, "").trim() } : {}),
    ...(note ? { note: note.slice(0, 240) } : personTransfer ? { note: "Person-to-person payment; purpose needs confirmation. Confirm whether this was a loan, purchase, gift or own-account transfer." } : {}),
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
      ? (draft.type === "expense"
        ? `₹${(draft.amountMinor / 100).toLocaleString("en-IN")} किस चीज़ या जगह पर खर्च किए थे? जैसे: चाय, सब्ज़ी या ऑटो।`
        : `₹${(draft.amountMinor / 100).toLocaleString("en-IN")} कहाँ से मिले थे? जैसे: सैलरी, गिफ्ट या रिफंड।`)
      : (draft.type === "expense"
        ? `Where or what was the ₹${(draft.amountMinor / 100).toLocaleString("en-IN")} spent on? For example, tea, vegetables or transport.`
        : `Where did the ₹${(draft.amountMinor / 100).toLocaleString("en-IN")} come from? For example, salary, a gift or a refund.`),
  };
}



/** Extract a seller detail that clearly refers to the previously saved vehicle purchase. */
export function parsePipMerchantFollowUp(input: string): string | null {
  const text = input.trim().replace(/[’‘]/g, "'");
  if (!text || /(?:₹|\b(?:rs\.?|inr)\s*\d|\b\d[\d,]*\s*(?:rupees?|rupaye|रुपये|रुपए)\b)/i.test(text)) return null;
  const match = text.match(/\b(?:from|at)\s+(?:the\s+)?([\p{L}][\p{L} .&'-]{1,58})[.!?]*$/iu);
  if (!match?.[1]) return null;
  const prefix = text.slice(0, match.index ?? 0);
  const refersToSavedItem = /\b(?:bought|purchased|got)\s+(?:it|the car|the vehicle)\b/i.test(prefix)
    || /^\s*(?:from|at)\b/i.test(text)
    || /\bit\s+(?:was|is|came)\s+(?:from|at)\b/i.test(text);
  if (!refersToSavedItem) return null;
  let merchant = match[1].trim().replace(/^the\s+/i, "").replace(/[,.!?]+$/g, "").trim();
  if (!merchant || merchant.length > 60) return null;
  merchant = merchant
    .replace(/\bmarutis?\b/gi, "Maruti")
    .replace(/\b(?:soroon|sooroon|sorun|soroom|sooroom|shoroom|shorron|show\s*room)\b/gi, "showroom")
    .replace(/\bshowroom\b/gi, "showroom")
    .replace(/\s+/g, " ")
    .trim();
  if (/\bmaruti\b/i.test(merchant) && /\bshowroom\b/i.test(merchant)) {
    return /\bsuzuki\b/i.test(merchant) ? "Maruti Suzuki showroom" : "Maruti showroom";
  }
  return merchant.split(/\s+/).map((part) => part ? part[0]!.toLocaleUpperCase("en-IN") + part.slice(1) : part).join(" ");
}
export function parseConversationalTransaction(
  input: string,
  pending: ConversationalTransactionDraft | null,
  today: string,
  intentHint?: PipConversationIntent,
  learnedAliases: readonly PipLearnedAlias[] = [],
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
  const isQuestionOrPlan = QUESTION_OR_INTENTION.test(text) || /[?؟]\s*$/.test(text);
  const hasExplicitTransactionVerb = expense !== income;
  const explicitIntent = !isQuestionOrPlan && (
    hasExplicitTransactionVerb || (!pending && hintedType !== undefined && intentHint !== "question" && intentHint !== "other")
  );
  const isPendingReply = Boolean(pending && !isQuestionOrPlan && !hasExplicitTransactionVerb);

  if (explicitIntent || isPendingReply) {
    const rupeeAmounts = text.match(/₹\s*[\d,]+(?:\.\d{1,2})?/g) ?? [];
    const withoutRupeeAmounts = text.replace(/₹\s*[\d,]+(?:\.\d{1,2})?/g, " ");
    const labelledAmounts = withoutRupeeAmounts.match(/(?:rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?|[\d,]+(?:\.\d{1,2})?\s*(?:k|thousand|lakh|lac|lakhs|lacs|rs\.?|inr|rupees?|rupaye|रुपये|रुपए)\b/gi) ?? [];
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
    const purpose = extractPurpose(text, type, learnedAliases);
    const keyword = text.match(/\b(salary|stipend|allowance|refund|gift|freelance|business)\b|सैलरी|वेतन|रिफंड|उपहार/i)?.[0];
    const description = purpose.description ?? (type === "income" && keyword ? cleanDescription(keyword) : undefined);
    draft = {
      type,
      ...(amountMinor ? { amountMinor } : {}),
      ...(description ? { description } : {}),
      category: purpose.category ?? getCategory(type, text),
      date: extractDate(text, today),
      paymentMethod: extractPaymentMethod(text),
      ...(purpose.merchant ? { merchant: purpose.merchant } : {}),
      ...(purpose.note ? { note: purpose.note } : {}),
      ...(type === "expense" && getCategory(type, text) === "Loans" && purpose.description
        ? { loanRecipient: purpose.description, loanRepaymentExpectation: "unknown" as const }
        : {}),
    };
  } else if (isPendingReply && pending) {
    const amountMinor = extractAmount(text);
    const acknowledgement = /^(thanks|thank you|thx|ok|okay|yes|no|cool|done|got it|alright|धन्यवाद|ठीक है|हाँ|नहीं)$/i.test(text);
    const unrelatedSentence = /^(?:i|we|you|he|she|they|it)\s+(?:like|love|think|feel|am|are|was|were|have|has|want|need|can|could|should|will|would|watched|listened|saw|read|went|know|remember|agree|understand)\b/i.test(text)
      || /^(?:मैं|हम|आप|तुम|मुझे)\s+(?:पसंद|लगता|लगती|सोच|देख|सुना|समझ)/u.test(text);
    if (acknowledgement || unrelatedSentence) return needsDetails(pending, language);
    const purpose = extractPurpose(text, pending.type, learnedAliases);
    const candidateDescription = purpose.description ?? (!pending.description && !amountMinor ? cleanDescription(text) : undefined);
    const description = candidateDescription && candidateDescription.split(/\s+/).length <= 8 ? candidateDescription : undefined;
    draft = {
      ...pending,
      ...(amountMinor ? { amountMinor } : {}),
      ...(description ? { description } : {}),
      ...(purpose.description ? { category: purpose.category ?? getCategory(pending.type, text) } : {}),
      ...(purpose.merchant ? { merchant: purpose.merchant } : {}),
      ...(purpose.note ? { note: purpose.note } : {}),
      ...(/\b(today|aaj|yesterday|kal|day before yesterday)\b|आज|कल|परसों/i.test(text)
        ? { date: extractDate(text, today) } : {}),
      ...(extractPaymentMethod(text) !== "other" ? { paymentMethod: extractPaymentMethod(text) } : {}),
    };
  } else {
    return { kind: "not-transaction" };
  }

  if (draft.category === "Loans" && draft.date > today) {
    return { kind: "needs-clarification", question: language === "hi" ? "आपने उधार देने की तारीख भविष्य की बताई है। क्या यह नियोजित उधार है या तारीख गलत है? पुष्टि होने तक मैं इसे खर्च के रूप में सेव नहीं करूँगा।" : "That loan date is in the future. Is this a planned loan, or is the date incorrect? I won’t save it as a completed expense until you clarify." };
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
        ...(draft.loanRecipient ? { loanRecipient: draft.loanRecipient, loanRepaymentExpectation: draft.loanRepaymentExpectation ?? "unknown" } : {}),
      },
    };
  }
  return needsDetails(draft, language);
}


export interface ConversationalTransactionBatch {
  transactions: Array<Extract<ConversationalTransactionResult, { kind: "ready" }>["transaction"]>;
  pendingDrafts: ConversationalTransactionDraft[];
}

function startsTransactionClause(value: string): boolean {
  const text = value.trim();
  return /^(?:(?:(?:i|we|maine|humne)\s+)?(?:spent|spend|paid|pay|bought|purchased|debited|sent|transferred|gave|given|lent|loaned|kharch(?:a)?|kharch kiya|kharch kiye|diye|de diya|received|receive|got|earned|salary|stipend|allowance|credited|refund|gift|kamaya|kamaye|mila|mili|aaye|aayi|खर्च|खर्चा|खर्च किए|खर्च किये|दिए|दिया|भेजे|भेजा|मिला|मिली|आया|आई)\b|(?:₹|rs\.?|inr)\s*[\d,]+|[\d,]+(?:\.\d{1,2})?\s*(?:(?:k|thousand|lakh|lac|lakhs|lacs|rs\.?|inr|rupees?|rupaye|रुपये|रुपए)\s*)?(?:on|for|at|from|to|par|pe|pr|ko|mein|me)\b)/iu.test(text)
    || /^[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|inr|rupees?|rupaye|रुपये|रुपए)\b/iu.test(text)
    || /^[\p{L}\p{M}][\p{L}\p{M}\s'-]{0,28}\s+(?:₹\s*[\d,]+|[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|inr|rupees?|rupaye|रुपये|रुपए)\b).*(?:spent|paid|kharch|diye|diya|खर्च|दिए|दिया)/iu.test(text);
}

function hasDatePhrase(value: string): boolean {
  return /\b(?:today|yesterday|day before yesterday|aaj|kal|parso|parson|20\d{2}-\d{2}-\d{2})\b|आज|कल|परसों/i.test(value);
}

/**
 * Splits a clearly itemised message into separate entries. Each clause is still passed
 * through the single-entry parser, so uncertain or incomplete details are not guessed.
 * Returns null when the message is not confidently a multi-entry transaction report.
 */
export function parseConversationalTransactionBatch(
  input: string,
  today: string,
  intentHint?: PipConversationIntent,
  learnedAliases: readonly PipLearnedAlias[] = [],
): ConversationalTransactionBatch | null {
  const text = normaliseText(input);
  if (!text || QUESTION_OR_INTENTION.test(text) || /[?؟]\s*$/.test(text)) return null;

  const separator = /,\s*(?:and\s+)?|;\s*|\s+(?:and|plus|aur|और|तथा)\s+/giu;
  const clauses: string[] = [];
  let cursor = 0;
  for (const match of text.matchAll(separator)) {
    const index = match.index ?? 0;
    const nextStart = index + match[0].length;
    if (!startsTransactionClause(text.slice(nextStart))) continue;
    clauses.push(text.slice(cursor, index).trim());
    cursor = nextStart;
  }
  clauses.push(text.slice(cursor).trim());
  const usableClauses = clauses.filter(Boolean);
  if (usableClauses.length < 2) return null;

  const firstExpense = EXPENSE_INTENT.test(usableClauses[0] ?? "");
  const firstIncome = INCOME_INTENT.test(usableClauses[0] ?? "");
  let inheritedType: TransactionType | undefined = firstExpense !== firstIncome
    ? firstIncome ? "income" : "expense"
    : intentHint === "record_income" ? "income"
    : intentHint === "record_expense" ? "expense"
    : undefined;
  if (!inheritedType) return null;

  const sharedDate = text.match(/\b(?:day before yesterday|yesterday|today|parso|parson|aaj|kal|20\d{2}-\d{2}-\d{2})\b|आज|कल|परसों/i)?.[0];
  const sharedPaymentMethod = extractPaymentMethod(text);
  const hasSharedPaymentMethod = sharedPaymentMethod !== "other";
  const transactions: ConversationalTransactionBatch["transactions"] = [];
  const pendingDrafts: ConversationalTransactionDraft[] = [];

  for (const clause of usableClauses) {
    const clauseExpense = EXPENSE_INTENT.test(clause);
    const clauseIncome = INCOME_INTENT.test(clause);
    if (clauseExpense !== clauseIncome) inheritedType = clauseIncome ? "income" : "expense";

    const hasExplicitType = clauseExpense !== clauseIncome;
    const prefix = hasExplicitType ? "" : inheritedType === "income" ? "I received " : "I spent ";
    const datePrefix = sharedDate && !hasDatePhrase(clause) ? sharedDate + " " : "";
    const paymentSuffix = hasSharedPaymentMethod && extractPaymentMethod(clause) === "other"
      ? " via " + (sharedPaymentMethod === "bank_transfer" ? "bank transfer" : sharedPaymentMethod)
      : "";
    const statement = (prefix + datePrefix + clause + paymentSuffix).trim();
    const result = parseConversationalTransaction(statement, null, today, undefined, learnedAliases);

    if (result.kind === "ready") transactions.push(result.transaction);
    else if (result.kind === "needs-details") pendingDrafts.push(result.draft);
    else return null;
  }

  if (transactions.length + pendingDrafts.length < 2) return null;
  return { transactions, pendingDrafts };
}

export function getConversationalTransactionFollowUp(
  draft: ConversationalTransactionDraft,
  language: "en" | "hi",
): string {
  const result = needsDetails(draft, language);
  return result.kind === "needs-details" ? result.question : "What else should I know about this entry?";
}
