import { parseRupeesToPaise } from "../../lib/formatters";
import type { Transaction } from "../../types/finance";

export interface LoanRepaymentIntent {
  recipient: string;
  amountMinor: number;
  date: string;
}

export function isLoanExpense(transaction: Transaction): boolean {
  return transaction.type === "expense" && transaction.category === "Loans";
}

export function isLoanRepayment(transaction: Transaction): boolean {
  return transaction.type === "income"
    && (transaction.category === "Loan repayments" || Boolean(transaction.relatedLoanTransactionId));
}

/** Loan principal still owed, calculated from immutable repayment entries. */
export function getLoanOutstandingMinor(
  loan: Transaction,
  transactions: readonly Transaction[],
): number {
  if (!isLoanExpense(loan)) return 0;
  const repaidMinor = transactions.reduce((sum, transaction) => {
    return transaction.relatedLoanTransactionId === loan.id && isLoanRepayment(transaction)
      ? sum + transaction.amountMinor
      : sum;
  }, 0);
  return Math.max(0, loan.amountMinor - repaidMinor);
}

export function findOutstandingLoans(transactions: readonly Transaction[]): Transaction[] {
  return transactions
    .filter((transaction) => isLoanExpense(transaction)
      && getLoanOutstandingMinor(transaction, transactions) > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Recognises questions about money the user lent and has not yet collected. */
export function isOutstandingLoanQuestion(input: string): boolean {
  const text = input.normalize("NFKC").toLocaleLowerCase("en-IN");
  const loanTopic = /\b(?:loan|loans|borrower|borrowers|borrowed|borrow|lend|lent|loaned|udhaar|udhar|udhraa?|udhra|karz|karja)\b|उधार|लोन|कर्ज|क़र्ज़/i.test(text);
  const lookupIntent = /\b(?:who|whom|whose|who all|who took|which person|what person|name|borrower|any person|anyone|someone|outstanding|unpaid|not returned|has(?:n't| not) returned|have(?:n't| not) returned|repayment|collection|left|remaining|balance|owed to me|owe me|borrowed from me|lent to|given a loan|given loan|loan given|still due|due back|kisne|kis ney|ksiney|kise|kisko|kis ko|kaun|kon|kin log|kitna|kitne|kitni|liya|lia|liye|li thi|liya tha|liya hai|wapas|wapis|baaki|baki)\b|किसने|कौन|किस व्यक्ति|किसने लिया|कितना|कितने|कितनी|नाम|बकाया|बाकी|वापस|लौटाया|कितना बाकी|मुझे लौटाना/i.test(text);
  return loanTopic && lookupIntent;
}

export function findOpenLoansForRecipient(
  transactions: readonly Transaction[],
  recipient: string,
): Transaction[] {
  const key = recipient.normalize("NFKC").trim().toLocaleLowerCase("en-IN");
  if (!key) return [];
  return transactions
    .filter((transaction) => isLoanExpense(transaction)
      && transaction.loanRecipient?.normalize("NFKC").trim().toLocaleLowerCase("en-IN") === key
      && getLoanOutstandingMinor(transaction, transactions) > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function parseAmountMinor(text: string): number | null {
  const match = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|\b([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees?|rup(?:ay|aye))\b/i)
    ?? text.match(/\b(?:returned|repaid|paid\s+back|gave\s+back|mujhe|wapas)\s+(?:₹\s*)?([\d,]+(?:\.\d{1,2})?)\b/i);
  const raw = match?.[1] ?? match?.[2];
  return raw ? parseRupeesToPaise(raw.replace(/,/g, "")) : null;
}

function parseTransactionDate(text: string, today: string): string {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
  if (iso) return iso;
  const local = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (local) return `${local[3]}-${String(Number(local[2])).padStart(2, "0")}-${String(Number(local[1])).padStart(2, "0")}`;
  const monthNames: Record<string, string> = {
    jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03",
    apr: "04", april: "04", may: "05", jun: "06", june: "06", jul: "07", july: "07",
    aug: "08", august: "08", sep: "09", sept: "09", september: "09",
    oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12",
  };
  const named = text.match(/\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(20\d{2})\b/i);
  if (named) {
    const month = monthNames[(named[2] ?? "").toLowerCase()];
    if (month) return `${named[3]}-${month}-${String(Number(named[1])).padStart(2, "0")}`;
  }
  if (/\b(today|aaj)\b|आज/i.test(text)) return today;
  if (/\b(yesterday|kal)\b|कल/i.test(text)) {
    const [year, month, day] = today.split("-").map(Number);
    const date = new Date(year ?? 2027, (month ?? 1) - 1, (day ?? 1) - 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  return today;
}

/**
 * Detects a person repaying an existing loan. It intentionally requires a clear
 * counterparty and amount; the caller must match the recipient to an open loan.
 */
export function parseLoanRepaymentIntent(input: string, today: string): LoanRepaymentIntent | null {
  const text = input.normalize("NFKC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  if (!text) return null;

  const hindi = text.match(/^([\p{L}][\p{L} .'-]{1,39}?)\s+ne\s+(?:mujhe|hum(?:e|ko)|mere)\b/iu);
  const englishReturned = text.match(/^([\p{L}][\p{L} .'-]{1,39}?)\s+(?:returned|repaid|paid\s+back|gave\s+back)\b/iu);
  const englishReceived = text.match(/\b(?:received|got|collected)\s+(?:₹|rs\.?\s*)?[\d,]+(?:\.\d{1,2})?\s+(?:back\s+)?from\s+([\p{L}][\p{L} .'-]{1,39})/iu);
  const explicitLoanRepayment = /\b(?:loan\s+repayment|repaid\s+my\s+loan|returned\s+the\s+loan|paid\s+back|returned|repaid|gave\s+back)\b|(?:उधार.*वापस|पैसे वापस|लौटा दिए|वापस दिए)/iu.test(text);
  const looksLikeHindiReturn = Boolean(hindi) && /\b(?:diye|diya|bheje|bheja|wapas|lauta|lautaye|lautaya)\b|(?:दिए|दिया|लौटा|वापस)/iu.test(text);
  if (!explicitLoanRepayment && !looksLikeHindiReturn && !englishReceived) return null;

  const recipient = (hindi?.[1] ?? englishReturned?.[1] ?? englishReceived?.[1] ?? "").trim().replace(/[,.!?]+$/g, "");
  const amountMinor = parseAmountMinor(text);
  if (!recipient || amountMinor === null || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) return null;
  if (/^(?:i|we|he|she|they|my|the|someone)$/i.test(recipient)) return null;
  return { recipient, amountMinor, date: parseTransactionDate(text, today) };
}
