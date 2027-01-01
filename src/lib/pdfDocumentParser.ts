import { parseRupeesToPaise } from "./formatters";

export interface ParsedBillDetails {
  merchant: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  totalDueMinor: number | null;
  confidence: "high" | "medium" | "insufficient_data";
}

function normalizeDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let year: number;
  let month: number;
  let day: number;

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const dmy = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!dmy) return null;
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  }

  if (year < 1900 || year > 2200) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null;
  return String(year) + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

function labelledDate(text: string, label: RegExp): string | null {
  const match = text.match(label);
  return normalizeDate(match?.[1]);
}

function labelledAmount(text: string): number | null {
  const patterns = [
    /\bamount\s+due\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\btotal\s+due\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\bbalance\s+due\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\bnet\s+payable\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\bamount\s+payable\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\bpayable\s+amount\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\bgrand\s+total\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\binvoice\s+total\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    /\btotal\s+amount\b\s*[:\-]?\s*(?:₹|INR|Rs\.?|Rupees)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
  ];
  const lines = text.split(/\n+/);
  for (const pattern of patterns) {
    for (const line of lines) {
      const match = line.match(pattern);
      if (!match?.[1]) continue;
      const amount = parseRupeesToPaise(match[1]);
      if (amount !== null && amount > 0) return amount;
    }
  }
  return null;
}

function extractInvoiceNumber(text: string): string | null {
  const match = text.match(/\b(?:invoice|bill|reference)\s*(?:no\.?|number|#|id)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/_-]{2,})/i);
  return match?.[1]?.slice(0, 60) ?? null;
}

function extractMerchant(text: string): string | null {
  return text.split(/\n+/)
    .map((line) => line.trim())
    .find((line) =>
      line.length >= 2
      && line.length <= 80
      && !/^(invoice|bill|tax invoice|receipt|statement|date|due date|amount due|total due)/i.test(line),
    ) ?? null;
}

/**
 * Extracts only explicitly labelled bill fields from selectable PDF text.
 * It returns suggestions for user review; it never creates a bill itself.
 */
export function parseBillDetailsFromText(rawText: string): ParsedBillDetails {
  const text = rawText.replace(/\r/g, "\n").replace(/[ \t]+/g, " ");
  const totalDueMinor = labelledAmount(text);
  const dueDate = labelledDate(
    text,
    /(?:due\s+date|payment\s+due|pay\s+by|last\s+date\s+to\s+pay)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/i,
  );
  const invoiceDate = labelledDate(
    text,
    /(?:invoice\s+date|bill\s+date|statement\s+date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/i,
  );
  return {
    merchant: extractMerchant(text),
    invoiceNumber: extractInvoiceNumber(text),
    invoiceDate,
    dueDate,
    totalDueMinor,
    confidence: totalDueMinor === null
      ? "insufficient_data"
      : dueDate === null ? "medium" : "high",
  };
}
