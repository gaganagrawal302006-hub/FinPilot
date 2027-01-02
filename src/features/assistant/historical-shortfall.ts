import type { Transaction } from "../../types/finance";

export interface ShortfallMatch {
  transaction: Transaction;
  counterparty: string | null;
}

const SHORTFALL_INTENT = /\b(?:short|shortfall|missing|lagging|less by|kam pad|kam pad rahe|kam pad raha|kami|short ho|kam hain|kam hai)\b|(?:कम पड़|कम पड़ रहे|कम पड़ रहा|कम हैं|कम है|कमी|पैसे गायब)/i;
const AMOUNT = /(?:₹\s*|rs\.?\s*|inr\s*)([\d,]+(?:\.\d{1,2})?)|\b([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees?)\b/i;

function possibleCounterparty(transaction: Transaction): string | null {
  const description = transaction.description.trim();
  const combined = [description, transaction.merchant ?? "", transaction.note ?? ""].join(" ");
  const explicit = combined.match(/(?:to|sent to|paid to|transferred to|receiver|vishal)\s+([A-Za-z][A-Za-z .'-]{1,35})/i);
  if (explicit?.[1]) return explicit[1].trim().replace(/[.,;]+$/, "");
  if ((transaction.paymentMethod === "upi" || /person-to-person payment/i.test(transaction.note ?? "")) && transaction.category === "Other"
    && /^[\p{L}][\p{L} .'-]{1,35}$/u.test(description)
    && !/^(?:payment|upi|transfer|other|expense|transaction)$/i.test(description)) {
    return description;
  }
  return null;
}

export function isShortfallQuestion(question: string): boolean {
  return SHORTFALL_INTENT.test(question);
}

export function findShortfallMatch(
  question: string,
  transactions: readonly Transaction[],
  today: string,
): ShortfallMatch | null {
  if (!isShortfallQuestion(question)) return null;
  const amountMatch = question.match(AMOUNT);
  const amount = (amountMatch?.[1] ?? amountMatch?.[2])?.replace(/,/g, "");
  const shortfallMinor = amount ? Math.round(Number(amount) * 100) : null;
  const todayMs = Date.parse(today + "T12:00:00Z");
  const candidates = transactions
    .filter((transaction) => {
      if (transaction.type !== "expense" || (transaction.paymentMethod !== "upi" && !/person-to-person payment/i.test(transaction.note ?? ""))) return false;
      const dateMs = Date.parse(transaction.date + "T12:00:00Z");
      const ageDays = (todayMs - dateMs) / 86_400_000;
      if (!Number.isFinite(dateMs) || ageDays < 0 || ageDays > 365) return false;
      if (shortfallMinor !== null && transaction.amountMinor < shortfallMinor) return false;
      return Boolean(possibleCounterparty(transaction));
    })
    .map((transaction) => ({
      transaction,
      counterparty: possibleCounterparty(transaction),
    }))
    .sort((a, b) => b.transaction.date.localeCompare(a.transaction.date));

  return candidates[0] ?? null;
}
