import { parseRupeesToPaise } from "./formatters";

export type DocumentDirection = "debit" | "credit" | "unknown";
export type FinancialDocumentKind = "purchase_receipt" | "payment_proof" | "unknown";
export type DocumentPaymentMethod = "cash" | "upi" | "card" | "bank_transfer" | "other";

export interface ParsedFinancialDocument {
  amountMinor: number | null;
  date: string | null;
  merchant: string | null;
  counterparty: string | null;
  direction: DocumentDirection;
  documentKind: FinancialDocumentKind;
  paymentMethod: DocumentPaymentMethod;
  category: string;
  confidence: "high" | "medium" | "low";
}

function parseDate(value: string | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const monthName = raw.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{4})$/);
  let year = 0;
  let month = 0;
  let day = 0;
  if (iso) {
    year = Number(iso[1]); month = Number(iso[2]); day = Number(iso[3]);
  } else if (dmy) {
    day = Number(dmy[1]); month = Number(dmy[2]); year = Number(dmy[3]);
  } else if (monthName) {
    day = Number(monthName[1]);
    month = new Date(Date.parse(monthName[2] + " 1, 2000")).getMonth() + 1;
    year = Number(monthName[3]);
  } else {
    return null;
  }
  if (year < 1900 || year > 2200) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return String(year) + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

function extractDate(text: string): string | null {
  const labelled = text.match(/(?:transaction\s+date|payment\s+date|invoice\s+date|bill\s+date|date)\s*[:#-]?\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}[\s-]+[A-Za-z]{3,9}[\s,-]+\d{4})/i);
  if (labelled?.[1]) return parseDate(labelled[1]);
  const bare = text.match(/\b(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/);
  return bare?.[1] ? parseDate(bare[1]) : null;
}

function extractAmount(text: string): number | null {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const labels = [
    /\bgrand\s+total\b\s*[:#-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /\b(?:amount\s+paid|paid\s+amount|total\s+amount|transaction\s+amount|net\s+amount)\b\s*[:#-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /^\s*total\b\s*[:#-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /^\s*amount\b\s*[:#-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const pattern of labels) {
    for (const line of lines) {
      const value = line.match(pattern)?.[1];
      if (!value) continue;
      const parsed = parseRupeesToPaise(value.replace(/,/g, ""));
      if (parsed !== null && parsed > 0) return parsed;
    }
  }

  const currencyMatches = [...text.matchAll(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/gi)]
    .map((match) => parseRupeesToPaise((match[1] ?? "").replace(/,/g, "")))
    .filter((value): value is number => value !== null && value > 0);
  const unique = [...new Set(currencyMatches)];
  return unique.length === 1 ? unique[0] ?? null : null;
}

function extractCounterparty(text: string): string | null {
  const patterns = [
    /(?:paid\s+to|sent\s+to|transferred\s+to|receiver|beneficiary|to)\s*[:#-]\s*([A-Za-z][A-Za-z .'-]{1,45})/i,
    /(?:paid\s+to|sent\s+to|transferred\s+to)\s+([A-Za-z][A-Za-z .'-]{1,45})/i,
    /(?:received\s+from|credited\s+by|from)\s*[:#-]?\s*([A-Za-z][A-Za-z .'-]{1,45})/i,
  ];
  for (const pattern of patterns) {
    const value = text.match(pattern)?.[1]?.split(/\n|  /)[0]?.trim();
    if (value) return value.replace(/[.,:;]+$/, "").slice(0, 50);
  }
  return null;
}

function extractMerchant(text: string, counterparty: string | null, paymentProof: boolean): string | null {
  const labelled = text.match(/(?:merchant|store|shop|vendor|seller|billed\s+by)\s*[:#-]\s*([^\n]{2,70})/i)?.[1]?.trim();
  if (labelled) return labelled.slice(0, 70);
  if (paymentProof) return null;
  const ignored = /^(?:tax\s+invoice|invoice|receipt|bill|gstin|date|time|cashier|customer|phonepe|google\s*pay|gpay|upi|payment\s+successful)\b/i;
  const firstUseful = text.split(/\n+/).map((line) => line.trim()).find((line) =>
    line.length >= 2 && line.length <= 70 && !ignored.test(line)
    && !/^[\d\s₹.,:/-]+$/.test(line)
  );
  if (firstUseful && firstUseful.toLowerCase() !== (counterparty ?? "").toLowerCase()) return firstUseful;
  return null;
}

function inferCategory(text: string): string {
  if (/\b(?:grocery|groceries|vegetable|vegetables|sabzi|supermarket|kirana|gajar|carrot|milk|atta|rice|dal)\b|सब्जी|गाजर|दूध|किराना/i.test(text)) return "Groceries";
  if (/\b(?:restaurant|cafe|food|tea|chai|coffee|snack|swiggy|zomato)\b|चाय|कॉफी|खाना/i.test(text)) return "Food and drinks";
  if (/\b(?:petrol|diesel|fuel|metro|bus|taxi|auto|rickshaw)\b|पेट्रोल|डीजल|ऑटो/i.test(text)) return "Transport";
  if (/\b(?:electricity|water bill|gas bill|mobile recharge|internet bill)\b|बिजली|पानी का बिल/i.test(text)) return "Bills and utilities";
  if (/\b(?:medicine|pharmacy|hospital|doctor)\b|दवा|डॉक्टर/i.test(text)) return "Health";
  if (/\b(?:shirt|clothes|shoes|electronics|shopping)\b|कपड़े|जूते/i.test(text)) return "Shopping";
  return "Other";
}

export function parseFinancialDocumentText(rawText: string): ParsedFinancialDocument {
  const text = rawText.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").slice(0, 30_000);
  const lower = text.toLowerCase();
  const paymentProof = /\b(?:phonepe|google\s*pay|gpay|paytm|upi|utr|rrn|transaction\s+id|payment\s+successful|paid\s+to|sent\s+to|received\s+from|transfer)\b/i.test(text);
  const purchaseReceipt = /\b(?:tax\s+invoice|invoice\s*(?:no|number|#)|receipt|bill\s*(?:no|number|#)|gstin|grand\s+total|items?\s+total)\b/i.test(text);
  const documentKind: FinancialDocumentKind = purchaseReceipt && !/\b(?:phonepe|google\s*pay|gpay|paytm|transaction\s+id|utr|rrn)\b/i.test(text)
    ? "purchase_receipt"
    : paymentProof ? "payment_proof"
    : purchaseReceipt ? "purchase_receipt" : "unknown";

  const direction: DocumentDirection = /\b(?:received\s+from|credited|credit\s+to|money\s+received|cashback\s+received|refund\s+received)\b/i.test(text)
    ? "credit"
    : /\b(?:paid\s+to|sent\s+to|debited|debit\s+from|payment\s+successful|money\s+sent|transferred\s+to)\b/i.test(text)
      ? "debit"
      : documentKind === "purchase_receipt" ? "debit" : "unknown";

  const counterparty = extractCounterparty(text);
  const paymentMethod: DocumentPaymentMethod = /\b(?:phonepe|google\s*pay|gpay|paytm|upi|utr|rrn)\b/i.test(text)
    ? "upi"
    : /\b(?:credit\s+card|debit\s+card|visa|mastercard|card\s+payment)\b/i.test(text)
      ? "card"
      : /\b(?:neft|imps|rtgs|bank\s+transfer)\b/i.test(text) ? "bank_transfer" : "other";

  const amountMinor = extractAmount(text);
  const date = extractDate(text);
  const merchant = extractMerchant(text, counterparty, documentKind === "payment_proof");
  const category = inferCategory((merchant ?? "") + "\n" + text);
  const confidence: ParsedFinancialDocument["confidence"] = amountMinor !== null && date && (merchant || counterparty)
    ? "high"
    : amountMinor !== null && (date || merchant || counterparty) ? "medium" : "low";

  return { amountMinor, date, merchant, counterparty, direction, documentKind, paymentMethod, category, confidence };
}
