import type { Transaction } from "../../types/finance";
import { parseRupeesToPaise } from "../../lib/formatters";
import { normaliseSpokenMoneyAmounts } from "./spoken-numbers";

export interface ShortfallMatch {
  transaction: Transaction;
  counterparty: string | null;
}

const SHORTFALL_INTENT = /\b(?:short|shortfall|missing|lagging|less by|kam pad|kam pad rahe|kam pad raha|kami|short ho|kam hain|kam hai)\b|(?:कम पड़|कम पड़ रहे|कम पड़ रहा|कम हैं|कम है|कमी|पैसे गायब)/i;
const SAVINGS_INTENT = /\b(?:save|saving|savings|put aside|set aside|build savings|save up|reach my savings target|bach|bacha|bachaa|bachat|bachana|bachane|bachao|bach sakta|bach sakti|bacha skta|bacha sakta|bacha sakti|jama kar|jald se jald|jod|jodna|jod paana|jama|jama karna|ikhatta|ikhatta karna)\b|(?:बचत|बचाना|बचाने|बचाऊँ|बचाऊं|बचा सकता|बचा सकती|बचा सकूं|जमा करना|जल्दी बचा|जोड़ना|जोड़ सकूं|इकट्ठा करना)/i;
const AMOUNT = /(?:₹\s*|rs\.?\s*|inr\s*)([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|hazaar|hazar|hajar|हजार|हज़ार|lakh|lac|लाख)?|([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|hazaar|hazar|hajar|हजार|हज़ार|lakh|lac|लाख)\b|\b([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|rup(?:ay|aye)|रुपये|रुपए)\b/i;

function possibleCounterparty(transaction: Transaction): string | null {
  const note = transaction.note ?? "";
  if (/user confirmed transaction purpose:/i.test(note)) return null;
  const description = transaction.description.trim();
  const combined = [description, transaction.merchant ?? "", note].join(" ");
  const explicit = combined.match(/(?:to|sent to|paid to|transferred to|receiver)\s+([\p{L}][\p{L} .'-]{1,35})/iu);
  if (explicit?.[1]) return explicit[1].trim().replace(/[.,;]+$/, "");
  if ((transaction.paymentMethod === "upi" || /person-to-person payment/i.test(note)) && transaction.category === "Other"
    && /^[\p{L}][\p{L} .'-]{1,35}$/u.test(description)
    && !/^(?:payment|upi|transfer|other|expense|transaction)$/i.test(description)) {
    return description;
  }
  return null;
}
export function isShortfallQuestion(question: string): boolean {
  return SHORTFALL_INTENT.test(question);
}
export function isSavingsPlanningRequest(question: string): boolean {
  return SAVINGS_INTENT.test(question)
    && !/\b(?:create|add|set|start|update|change)\b.*\b(?:savings?\s+goal|goal)\b|(?:बचत|बचाने).{0,16}(?:लक्ष्य|गोल).{0,12}(?:बनाओ|जोड़ो|बदलो)/i.test(question);
}
export function getSavingsTargetMinor(question: string): number | null {
  const text = normaliseSpokenMoneyAmounts(question);
  const match = text.match(AMOUNT)
    ?? text.match(/\b(?:save|saving|savings|put aside|set aside|bach|bacha|bachaa|bachao|bachana|bachane|jod|jodna|jama|ikhatta|बचत|बचाना|बचाने|बचा|जोड़ना|जमा|इकट्ठा)\s+(?:about\s+|around\s+|लगभग\s+)?([\d,]+(?:\.\d{1,2})?)\b/i)
    ?? text.match(/\b([\d,]+(?:\.\d{1,2})?)\s+(?:(?:kaise|jaldi|jald|soon|quickly|asap|कैसे|जल्दी|जल्द)\s+){0,4}(?:bach|bacha|bachaa|bachana|bachane|jod|jodna|jama|ikhatta|save|saving|put aside|set aside|बचत|बचाने|बचा|जोड़ना|जमा|इकट्ठा)\b/i)
    ?? text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?=(?:rupees?|rs\.?|inr|रुपये|रुपए|की बचत|बचाने|बचत|बचा|bach|bacha|save|saving))/i);
  if (!match) return null;
  const raw = (match[1] ?? match[3] ?? match[5])?.replace(/,/g, "");
  if (!raw) return null;
  const unit = (match[2] ?? match[4] ?? "").toLowerCase();
  const base = parseRupeesToPaise(raw);
  if (base === null) return null;
  const multiplier = /^(?:k|thousand|hazaar|hazar|hajar|हजार|हज़ार)$/iu.test(unit) ? 1_000
    : /^(?:lakh|lac|लाख)$/iu.test(unit) ? 100_000 : 1;
  const value = base * multiplier;
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
function isRecent(transaction: Transaction, today: string): boolean {
  const todayMs = Date.parse(today + "T12:00:00Z");
  const dateMs = Date.parse(transaction.date + "T12:00:00Z");
  const ageDays = (todayMs - dateMs) / 86_400_000;
  return Number.isFinite(dateMs) && ageDays >= 0 && ageDays <= 365;
}
export function findPendingPersonOutflow(transactions: readonly Transaction[], today: string): ShortfallMatch | null {
  return transactions
    .filter((transaction) => transaction.type === "expense"
      && (transaction.paymentMethod === "upi" || /person-to-person payment/i.test(transaction.note ?? ""))
      && transaction.category === "Other" && isRecent(transaction, today))
    .map((transaction) => ({ transaction, counterparty: possibleCounterparty(transaction) }))
    .filter((item): item is ShortfallMatch => Boolean(item.counterparty))
    .sort((a, b) => b.transaction.date.localeCompare(a.transaction.date))[0] ?? null;
}
export function findShortfallMatch(question: string, transactions: readonly Transaction[], today: string): ShortfallMatch | null {
  if (!isShortfallQuestion(question)) return null;
  const targetMinor = getSavingsTargetMinor(question);
  return transactions
    .filter((transaction) => transaction.type === "expense"
      && (transaction.paymentMethod === "upi" || /person-to-person payment/i.test(transaction.note ?? ""))
      && isRecent(transaction, today)
      && (targetMinor === null || transaction.amountMinor >= targetMinor)
      && Boolean(possibleCounterparty(transaction)))
    .map((transaction) => ({ transaction, counterparty: possibleCounterparty(transaction) }))
    .filter((item): item is ShortfallMatch => Boolean(item.counterparty))
    .sort((a, b) => b.transaction.date.localeCompare(a.transaction.date))[0] ?? null;
}
