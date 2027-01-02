import { parseRupeesToPaise } from "./formatters";
import type { PaymentMethod, Transaction, TransactionType } from "../types/finance";

export type CategoryConfidence = "high" | "medium" | "low" | "user_confirmed";

export interface CsvColumnMapping {
  dateIndex: number | null;
  descriptionIndex: number | null;
  debitIndex: number | null;
  creditIndex: number | null;
  amountIndex: number | null;
}

export interface ParsedCsvRow {
  rowNumber: number;
  date: string;
  description: string;
  merchant?: string;
  amountMinor: number;
  type: TransactionType;
  category: string;
  categoryConfidence: CategoryConfidence;
  paymentMethod: PaymentMethod;
  possibleDuplicate: boolean;
  needsReview: boolean;
  issue?: string;
}

export interface CsvParseResult {
  ok: boolean;
  errorMessage?: string;
  headers: string[];
  rawRows: string[][];
  mapping: CsvColumnMapping;
  autoDetected: boolean;
  rows: ParsedCsvRow[];
  unsupportedCount: number;
}

/** Splits CSV text into rows while respecting quoted fields and escaped quotes. */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index]!;
    const next = normalized[index + 1];

    if (inQuotes) {
      if (character === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n") {
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function normalizeDateToIso(raw: string): string | null {
  const value = raw.trim();
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    return isValidCalendarDate(year, month, day) ? value : null;
  }

  const dmy = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!dmy) return null;
  const day = Number(dmy[1]);
  const month = Number(dmy[2]);
  const year = Number(dmy[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const MERCHANTS: Array<{ name: string; aliases: string[]; category: string }> = [
  { name: "Swiggy", aliases: ["swiggy"], category: "Food and drinks" },
  { name: "Zomato", aliases: ["zomato"], category: "Food and drinks" },
  { name: "Zepto", aliases: ["zepto"], category: "Groceries" },
  { name: "Blinkit", aliases: ["blinkit"], category: "Groceries" },
  { name: "BigBasket", aliases: ["bigbasket", "bbnow"], category: "Groceries" },
  { name: "DMart", aliases: ["dmart", "d mart"], category: "Groceries" },
  { name: "JioMart", aliases: ["jiomart"], category: "Groceries" },
  { name: "Uber", aliases: ["uber"], category: "Transport" },
  { name: "Ola", aliases: ["ola"], category: "Transport" },
  { name: "Rapido", aliases: ["rapido"], category: "Transport" },
  { name: "Netflix", aliases: ["netflix"], category: "Subscriptions" },
  { name: "Spotify", aliases: ["spotify"], category: "Subscriptions" },
  { name: "YouTube", aliases: ["youtube premium", "youtube"], category: "Subscriptions" },
  { name: "Amazon", aliases: ["amazon", "amzn"], category: "Shopping" },
  { name: "Flipkart", aliases: ["flipkart"], category: "Shopping" },
  { name: "Myntra", aliases: ["myntra"], category: "Shopping" },
  { name: "Airtel", aliases: ["airtel"], category: "Bills and utilities" },
  { name: "Jio", aliases: ["jio"], category: "Bills and utilities" },
  { name: "Google", aliases: ["google one", "google storage"], category: "Subscriptions" },
];

function stripBankNarrative(description: string): string {
  return description
    .replace(/^\s*(?:UPI|IMPS|NEFT|RTGS|POS|CARD|ACH|NACH|ECS|ATM)[\s:/_-]+/i, "")
    .replace(/\b(?:REF|REFERENCE|TXN|TRANSACTION|UTR|RRN|TRACE|ID)[\s:#/_-]*[A-Z0-9-]{5,}\b/gi, "")
    .replace(/\b\d{8,}\b/g, "")
    .replace(/[|*_]+/g, " ")
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findMerchant(description: string): string | undefined {
  const normalized = description.toLowerCase();
  const match = MERCHANTS.find((merchant) =>
    merchant.aliases.some((alias) => normalized.includes(alias)),
  );
  if (match) return match.name;

  const cleaned = stripBankNarrative(description);
  if (!cleaned || /^(?:payment|purchase|transfer|debit|credit|pos|upi)$/i.test(cleaned)) return undefined;
  return cleaned.slice(0, 80);
}

function categorise(description: string, type: TransactionType): {
  category: string;
  confidence: CategoryConfidence;
  merchant?: string;
} {
  const merchant = findMerchant(description);
  if (type === "income") {
    if (/salary|payroll|wage|stipend/i.test(description)) return { category: "Salary", confidence: "high", merchant };
    if (/freelance|contract payment/i.test(description)) return { category: "Freelance", confidence: "high", merchant };
    if (/refund|reversal/i.test(description)) return { category: "Refund", confidence: "high", merchant };
    if (/interest|dividend/i.test(description)) return { category: "Other income", confidence: "medium", merchant };
    return { category: "Other income", confidence: "low", merchant };
  }

  const knownMerchant = MERCHANTS.find((item) =>
    item.aliases.some((alias) => description.toLowerCase().includes(alias)),
  );
  if (knownMerchant) return { category: knownMerchant.category, confidence: "high", merchant: knownMerchant.name };

  const rules: Array<{ pattern: RegExp; category: string }> = [
    { pattern: /tea|coffee|snack|restaurant|cafe|food court|dining|bakery|pizza|domino|mcdonald|kfc|starbucks/i, category: "Food and drinks" },
    { pattern: /grocery|kirana|supermarket|vegetable|dairy|milk|provision store/i, category: "Groceries" },
    { pattern: /uber|ola|rapido|auto|metro|petrol|fuel|bus|train|railway|parking|toll/i, category: "Transport" },
    { pattern: /electric|electricity|water bill|gas bill|broadband|internet|mobile recharge|postpaid|prepaid|utility/i, category: "Bills and utilities" },
    { pattern: /rent|house rent|maintenance|society charges/i, category: "Housing" },
    { pattern: /subscription|ott|streaming|membership|cloud storage/i, category: "Subscriptions" },
    { pattern: /pharmacy|medical|hospital|clinic|diagnostic|medicine/i, category: "Health" },
    { pattern: /school|college|university|tuition|course fee|exam fee|books/i, category: "Education" },
    { pattern: /movie|cinema|theatre|concert|event ticket|game/i, category: "Entertainment" },
    { pattern: /shopping|clothing|apparel|footwear|electronics|retail/i, category: "Shopping" },
    { pattern: /salon|barber|personal care|cosmetic/i, category: "Personal care" },
    { pattern: /household|furniture|home decor|cleaning/i, category: "Household" },
  ];
  const rule = rules.find((item) => item.pattern.test(description));
  if (rule) return { category: rule.category, confidence: "medium", merchant };
  return { category: "Other", confidence: "low", merchant };
}

function inferPaymentMethod(description: string): PaymentMethod {
  if (/\bupi\b|gpay|google pay|phonepe|paytm|bhim/i.test(description)) return "upi";
  if (/\b(?:card|visa|mastercard|rupay|pos)\b/i.test(description)) return "card";
  if (/\b(?:neft|imps|rtgs|bank transfer|ach|wire transfer)\b/i.test(description)) return "bank_transfer";
  if (/\b(?:cash|atm withdrawal)\b/i.test(description)) return "cash";
  return "other";
}

function canonicalDescription(description: string, merchant?: string): string {
  const value = (merchant ?? stripBankNarrative(description)).toLowerCase();
  return value.replace(/[^a-z0-9]+/g, " ").trim();
}

function duplicateSignature(
  date: string,
  amountMinor: number,
  type: TransactionType,
  description: string,
  merchant?: string,
): string {
  return `${date}|${type}|${amountMinor}|${canonicalDescription(description, merchant)}`;
}

function isZeroAmountCell(raw: string): boolean {
  const cleaned = raw.trim()
    .replace(/[\s,₹]/g, "")
    .replace(/^[+-]/, "")
    .replace(/^\(|\)$/g, "")
    .replace(/(?:DR|DEBIT|CR|CREDIT)$/i, "");
  return /^0+(?:\.0{1,2})?$/.test(cleaned);
}

function parseAmountCell(raw: string): { amountMinor: number | null; type?: TransactionType } {
  const value = raw.trim();
  if (!value) return { amountMinor: null };
  const isParenthesised = /^\(.*\)$/.test(value);
  const hasNegativeSign = /^-/.test(value) || isParenthesised || /\b(?:DR|DEBIT)\s*$/i.test(value);
  const hasPositiveSign = /^\+/.test(value) || /\b(?:CR|CREDIT)\s*$/i.test(value);
  const cleaned = value
    .replace(/^\+|-|\(|\)/g, "")
    .replace(/\b(?:DR|DEBIT|CR|CREDIT)\s*$/i, "")
    .trim();
  const amountMinor = parseRupeesToPaise(cleaned);
  if (amountMinor === null) return { amountMinor: null };
  return { amountMinor, type: hasNegativeSign ? "expense" : hasPositiveSign ? "income" : undefined };
}

export function detectColumns(headers: string[]): CsvColumnMapping {
  const lower = headers.map((header) => header.replace(/^\uFEFF/, "").trim().toLowerCase());
  const findIdx = (patterns: RegExp[]) => {
    const index = lower.findIndex((header) => patterns.some((pattern) => pattern.test(header)));
    return index >= 0 ? index : null;
  };

  return {
    dateIndex: findIdx([/^date$/, /txn\s*date/, /transaction\s*date/, /value\s*date/, /posting\s*date/]),
    descriptionIndex: findIdx([/description/, /narration/, /particular/, /remark/, /merchant/, /detail/, /transaction\s*info/]),
    debitIndex: findIdx([/debit/, /withdrawal/, /dr\b/, /spent/, /paid\s*out/]),
    creditIndex: findIdx([/credit/, /deposit/, /cr\b/, /received/, /paid\s*in/]),
    amountIndex: findIdx([/^amount$/, /txn\s*amount/, /transaction\s*amount/, /value/]),
  };
}

export function evaluateCsvWithMapping(
  headers: string[],
  dataRows: string[][],
  mapping: CsvColumnMapping,
  existingTransactions: readonly Transaction[],
  autoDetected: boolean,
): CsvParseResult {
  const hasAmountSource = mapping.amountIndex !== null
    || mapping.debitIndex !== null
    || mapping.creditIndex !== null;
  if (mapping.dateIndex === null || !hasAmountSource) {
    return {
      ok: true, headers, rawRows: dataRows, mapping, autoDetected: false,
      rows: [], unsupportedCount: 0,
    };
  }

  const parsedRows: ParsedCsvRow[] = [];
  let unsupportedCount = 0;
  const existingSignatures = new Set(existingTransactions.map((transaction) => {
    const merchant = transaction.merchant;
    return duplicateSignature(transaction.date, transaction.amountMinor, transaction.type, transaction.description, merchant);
  }));
  const seenInCsv = new Set<string>();

  dataRows.forEach((columns, index) => {
    const rowNumber = index + 2;
    const date = normalizeDateToIso(columns[mapping.dateIndex!] ?? "");
    const rawDescription = mapping.descriptionIndex !== null
      ? columns[mapping.descriptionIndex] ?? ""
      : "Imported bank entry";
    const description = rawDescription.trim() || "Imported bank entry";

    let amountMinor: number | null = null;
    let type: TransactionType = "expense";

    if (mapping.debitIndex !== null || mapping.creditIndex !== null) {
      const debitCell = mapping.debitIndex !== null ? columns[mapping.debitIndex] ?? "" : "";
      const creditCell = mapping.creditIndex !== null ? columns[mapping.creditIndex] ?? "" : "";
      const debit = parseAmountCell(debitCell);
      const credit = parseAmountCell(creditCell);
      const debitHasAmount = debit.amountMinor !== null;
      const creditHasAmount = credit.amountMinor !== null;
      const debitIsInvalid = Boolean(debitCell.trim()) && !debitHasAmount && !isZeroAmountCell(debitCell);
      const creditIsInvalid = Boolean(creditCell.trim()) && !creditHasAmount && !isZeroAmountCell(creditCell);
      if ((debitHasAmount && creditHasAmount) || debitIsInvalid || creditIsInvalid) {
        unsupportedCount += 1;
        return;
      }
      if (debit.amountMinor !== null) {
        amountMinor = debit.amountMinor;
        type = "expense";
      } else if (credit.amountMinor !== null) {
        amountMinor = credit.amountMinor;
        type = "income";
      }
    }

    if (amountMinor === null && mapping.amountIndex !== null) {
      const parsedAmount = parseAmountCell(columns[mapping.amountIndex] ?? "");
      amountMinor = parsedAmount.amountMinor;
      type = parsedAmount.type ?? (/salary|payroll|refund|deposit|credit|received/i.test(description) ? "income" : "expense");
    }

    if (!date || amountMinor === null) {
      unsupportedCount += 1;
      return;
    }

    const classification = categorise(description, type);
    const signature = duplicateSignature(date, amountMinor, type, description, classification.merchant);
    const possibleDuplicate = existingSignatures.has(signature) || seenInCsv.has(signature);
    seenInCsv.add(signature);

    const needsReview = classification.confidence === "low" || possibleDuplicate;
    parsedRows.push({
      rowNumber,
      date,
      description,
      merchant: classification.merchant,
      amountMinor,
      type,
      category: classification.category,
      categoryConfidence: classification.confidence,
      paymentMethod: inferPaymentMethod(description),
      possibleDuplicate,
      needsReview,
      issue: possibleDuplicate
        ? "Possible repeated transaction; check before importing"
        : classification.confidence === "low"
          ? "Category needs your review"
          : undefined,
    });
  });

  return {
    ok: true,
    headers,
    rawRows: dataRows,
    mapping,
    autoDetected,
    rows: parsedRows,
    unsupportedCount,
  };
}

export function parseBankStatementCsv(
  text: string,
  existingTransactions: readonly Transaction[],
): CsvParseResult {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) {
    return {
      ok: false,
      errorMessage: "This file looks empty or does not have a header row and transaction rows. Please pick a standard CSV bank statement.",
      headers: [], rawRows: [],
      mapping: { dateIndex: null, descriptionIndex: null, debitIndex: null, creditIndex: null, amountIndex: null },
      autoDetected: false, rows: [], unsupportedCount: 0,
    };
  }

  const headers = matrix[0]!;
  const dataRows = matrix.slice(1);
  if (headers.length < 2) {
    return {
      ok: false,
      errorMessage: "We couldn't find comma-separated columns in this file. Check that it is saved as a standard .csv file.",
      headers, rawRows: dataRows,
      mapping: { dateIndex: null, descriptionIndex: null, debitIndex: null, creditIndex: null, amountIndex: null },
      autoDetected: false, rows: [], unsupportedCount: 0,
    };
  }

  const mapping = detectColumns(headers);
  const hasAmount = mapping.amountIndex !== null || mapping.debitIndex !== null || mapping.creditIndex !== null;
  const autoDetected = mapping.dateIndex !== null && hasAmount;
  return evaluateCsvWithMapping(headers, dataRows, mapping, existingTransactions, autoDetected);
}


/**
 * Reads a text-based statement PDF after PDF.js has preserved each positioned
 * text cell as a tab-separated value. Rows still go through the same mapping,
 * categorisation, duplicate detection and user review pipeline as CSV imports.
 */
export function parseBankStatementPdfText(
  text: string,
  existingTransactions: readonly Transaction[],
): CsvParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^---\s*page\s+\d+\s*---$/i.test(line))
    .map((line) => line.split(/\t+/).map((cell) => cell.trim()));

  const headerIndex = lines.findIndex((cells) => {
    const headers = cells.map((cell) => cell.toLowerCase());
    const dateIndex = headers.findIndex((header) => /date/.test(header));
    const descriptionIndex = headers.findIndex((header) => /description|narration|particular|remark|merchant|details?|transaction info/.test(header));
    const amountIndex = headers.findIndex((header) => /^amount$|transaction amount|txn amount|^value$/.test(header));
    const debitIndex = headers.findIndex((header) => /debit|withdrawal|^dr$|spent|paid out/.test(header));
    const creditIndex = headers.findIndex((header) => /credit|deposit|^cr$|received|paid in/.test(header));
    return dateIndex >= 0 && descriptionIndex >= 0 && (amountIndex >= 0 || debitIndex >= 0 || creditIndex >= 0);
  });

  const emptyMapping: CsvColumnMapping = {
    dateIndex: null,
    descriptionIndex: null,
    debitIndex: null,
    creditIndex: null,
    amountIndex: null,
  };
  if (headerIndex < 0) {
    return {
      ok: false,
      errorMessage: "FinPilot could not confidently identify the date, description and amount columns in this PDF. Try a text-based statement with a clear table header, or export the statement as CSV.",
      headers: [],
      rawRows: [],
      mapping: emptyMapping,
      autoDetected: false,
      rows: [],
      unsupportedCount: 0,
    };
  }

  const headers = lines[headerIndex] ?? [];
  const mapping = detectColumns(headers);
  const rawRows = lines.slice(headerIndex + 1).filter((cells) => {
    const values = cells.map((cell) => cell.toLowerCase());
    const isRepeatedHeader = values.some((value) => /^(date|transaction date|description|narration|particulars?|debit|credit|amount)$/.test(value));
    return !isRepeatedHeader && cells.some(Boolean);
  });
  if (mapping.dateIndex === null || (mapping.amountIndex === null && mapping.debitIndex === null && mapping.creditIndex === null)) {
    return {
      ok: false,
      errorMessage: "The PDF table header could not be mapped safely. Please use the column-mapping review with a CSV export instead.",
      headers,
      rawRows,
      mapping,
      autoDetected: false,
      rows: [],
      unsupportedCount: 0,
    };
  }

  const result = evaluateCsvWithMapping(headers, rawRows, mapping, existingTransactions, true);
  if (result.rows.length === 0) {
    return {
      ...result,
      ok: false,
      errorMessage: "A table was found in the PDF, but no transaction rows could be read confidently. Use a CSV export or enter the missing records manually.",
    };
  }
  return result;
}
