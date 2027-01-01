import { parseRupeesToPaise } from "./formatters";
import type { PaymentMethod, Transaction, TransactionType } from "../types/finance";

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
  amountMinor: number;
  type: TransactionType;
  category: string;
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

/** Splits CSV text into rows while respecting quoted fields and commas inside quotes. */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]!;
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeDateToIso(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const d = Number.parseInt(dmy[1]!, 10);
    const m = Number.parseInt(dmy[2]!, 10);
    const y = Number.parseInt(dmy[3]!, 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }
  return null;
}

function inferCategory(desc: string, type: TransactionType): string {
  if (type === "income") {
    if (/salary|payroll|stipend/i.test(desc)) return "Salary";
    if (/refund/i.test(desc)) return "Refund";
    return "Other income";
  }
  if (/tea|coffee|snack|restaurant|swiggy|zomato|cafe/i.test(desc))
    return "Food and drinks";
  if (/grocery|kirana|mart|bigbasket|vegetable|milk/i.test(desc))
    return "Groceries";
  if (/uber|ola|auto|metro|petrol|fuel|bus|train/i.test(desc))
    return "Transport";
  if (/internet|fibernet|electric|bescom|water|recharge|bill/i.test(desc))
    return "Bills and utilities";
  if (/rent|maintenance/i.test(desc)) return "Housing";
  if (/netflix|spotify|stream|subscription/i.test(desc))
    return "Subscriptions";
  return "Other";
}

function inferPaymentMethod(desc: string): PaymentMethod {
  if (/upi/i.test(desc)) return "upi";
  if (/card|visa|mastercard|pos/i.test(desc)) return "card";
  if (/neft|imps|rtgs|transfer|ach/i.test(desc)) return "bank_transfer";
  if (/cash|atm/i.test(desc)) return "cash";
  return "bank_transfer";
}

export function detectColumns(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase());
  const findIdx = (patterns: RegExp[]) => {
    const idx = lower.findIndex((h) => patterns.some((p) => p.test(h)));
    return idx >= 0 ? idx : null;
  };

  return {
    dateIndex: findIdx([/^date$/, /txn\s*date/, /transaction\s*date/, /value\s*date/]),
    descriptionIndex: findIdx([
      /description/,
      /narration/,
      /particular/,
      /remark/,
      /merchant/,
      /detail/,
    ]),
    debitIndex: findIdx([/debit/, /withdrawal/, /dr\b/, /spent/]),
    creditIndex: findIdx([/credit/, /deposit/, /cr\b/, /received/]),
    amountIndex: findIdx([/^amount$/, /txn\s*amount/, /value/]),
  };
}

export function evaluateCsvWithMapping(
  headers: string[],
  dataRows: string[][],
  mapping: CsvColumnMapping,
  existingTransactions: readonly Transaction[],
  autoDetected: boolean
): CsvParseResult {
  const hasAmountSource =
    mapping.amountIndex !== null ||
    mapping.debitIndex !== null ||
    mapping.creditIndex !== null;

  if (mapping.dateIndex === null || !hasAmountSource) {
    return {
      ok: true,
      headers,
      rawRows: dataRows,
      mapping,
      autoDetected: false,
      rows: [],
      unsupportedCount: 0,
    };
  }

  const parsedRows: ParsedCsvRow[] = [];
  let unsupportedCount = 0;

  const existingSignatures = new Set(
    existingTransactions.map(
      (tx) =>
        `${tx.date}|${tx.amountMinor}|${tx.description.trim().toLowerCase()}`
    )
  );
  const seenInCsv = new Set<string>();

  dataRows.forEach((cols, idx) => {
    const rowNumber = idx + 2;
    const rawDate = cols[mapping.dateIndex!] ?? "";
    const isoDate = normalizeDateToIso(rawDate);
    const rawDesc =
      mapping.descriptionIndex !== null
        ? cols[mapping.descriptionIndex] ?? ""
        : "Imported bank entry";
    const description = rawDesc.trim() || "Imported bank entry";

    let amountMinor: number | null = null;
    let type: TransactionType = "expense";

    if (mapping.debitIndex !== null || mapping.creditIndex !== null) {
      const debitVal =
        mapping.debitIndex !== null ? cols[mapping.debitIndex] ?? "" : "";
      const creditVal =
        mapping.creditIndex !== null ? cols[mapping.creditIndex] ?? "" : "";
      const debitMinor = debitVal ? parseRupeesToPaise(debitVal) : null;
      const creditMinor = creditVal ? parseRupeesToPaise(creditVal) : null;
      if (debitMinor && !creditMinor) {
        amountMinor = debitMinor;
        type = "expense";
      } else if (creditMinor && !debitMinor) {
        amountMinor = creditMinor;
        type = "income";
      }
    }

    if (amountMinor === null && mapping.amountIndex !== null) {
      const rawAmt = (cols[mapping.amountIndex] ?? "").trim();
      if (rawAmt.startsWith("-")) {
        amountMinor = parseRupeesToPaise(rawAmt.slice(1));
        type = "expense";
      } else if (rawAmt.startsWith("+")) {
        amountMinor = parseRupeesToPaise(rawAmt.slice(1));
        type = "income";
      } else {
        amountMinor = parseRupeesToPaise(rawAmt);
        type = /salary|credit|refund|deposit/i.test(description)
          ? "income"
          : "expense";
      }
    }

    if (!isoDate || amountMinor === null) {
      unsupportedCount += 1;
      return;
    }

    const sig = `${isoDate}|${amountMinor}|${description.toLowerCase()}`;
    const possibleDuplicate =
      existingSignatures.has(sig) || seenInCsv.has(sig);
    seenInCsv.add(sig);

    const category = inferCategory(description, type);
    const needsReview = category === "Other" || possibleDuplicate;

    parsedRows.push({
      rowNumber,
      date: isoDate,
      description,
      amountMinor,
      type,
      category,
      paymentMethod: inferPaymentMethod(description),
      possibleDuplicate,
      needsReview,
      issue: possibleDuplicate
        ? "Looks similar to an existing entry"
        : category === "Other"
        ? "Category needs a quick check"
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
  existingTransactions: readonly Transaction[]
): CsvParseResult {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) {
    return {
      ok: false,
      errorMessage:
        "This file looks empty or does not have a header row and transaction rows. Please pick a standard CSV bank statement.",
      headers: [],
      rawRows: [],
      mapping: {
        dateIndex: null,
        descriptionIndex: null,
        debitIndex: null,
        creditIndex: null,
        amountIndex: null,
      },
      autoDetected: false,
      rows: [],
      unsupportedCount: 0,
    };
  }

  const headers = matrix[0]!;
  const dataRows = matrix.slice(1);
  if (headers.length < 2) {
    return {
      ok: false,
      errorMessage:
        "We couldn't find comma-separated columns in this file. Check that it is saved as a standard .csv file.",
      headers,
      rawRows: dataRows,
      mapping: {
        dateIndex: null,
        descriptionIndex: null,
        debitIndex: null,
        creditIndex: null,
        amountIndex: null,
      },
      autoDetected: false,
      rows: [],
      unsupportedCount: 0,
    };
  }

  const mapping = detectColumns(headers);
  const hasAmount =
    mapping.amountIndex !== null ||
    mapping.debitIndex !== null ||
    mapping.creditIndex !== null;
  const autoDetected = mapping.dateIndex !== null && hasAmount;

  return evaluateCsvWithMapping(
    headers,
    dataRows,
    mapping,
    existingTransactions,
    autoDetected
  );
}
