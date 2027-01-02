import type { Commitment, CommitmentHistoryEntry, Transaction } from "../../types/finance";
import { normaliseExpenseCategory } from "../../lib/categories";

export interface CommitmentPaymentCandidate {
  transaction: Transaction;
  score: number;
  reasons: string[];
}

function normaliseIdentity(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function identitiesMatch(left: string, right: string): boolean {
  const a = normaliseIdentity(left);
  const b = normaliseIdentity(right);
  return a.length >= 4 && b.length >= 4 && (a === b || a.includes(b) || b.includes(a));
}

/**
 * Finds existing expenses that a user may confirm against a commitment.
 * This only ranks candidates; it never marks a bill paid automatically.
 */
export function getCommitmentPaymentCandidates(
  commitment: Commitment,
  commitments: readonly Commitment[],
  transactions: readonly Transaction[],
  monthKey: string,
): CommitmentPaymentCandidate[] {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(monthKey)) return [];
  const alreadyPaid = (commitment.history ?? []).some(
    (entry) => entry.status === "paid" && entry.date.slice(0, 7) === monthKey,
  );
  if (alreadyPaid) return [];

  const linkedTransactionIds = new Set(
    commitments.flatMap((item) => (item.history ?? [])
      .map((entry) => entry.transactionId)
      .filter((id): id is string => typeof id === "string" && id.length > 0)),
  );
  const commitmentLabels = [commitment.name, commitment.merchant ?? ""].filter(Boolean);

  return transactions
    .filter((transaction) =>
      transaction.type === "expense"
      && transaction.date.slice(0, 7) === monthKey
      && transaction.amountMinor > 0
      && !transaction.possibleDuplicate
      && !linkedTransactionIds.has(transaction.id),
    )
    .map((transaction) => {
      const categoryMatches = normaliseExpenseCategory(transaction.category)
        === normaliseExpenseCategory(commitment.category);
      const merchantMatches = [transaction.merchant ?? "", transaction.description]
        .some((transactionLabel) => commitmentLabels.some((label) => identitiesMatch(label, transactionLabel)));
      const amountDifferenceMinor = Math.abs(transaction.amountMinor - commitment.expectedAmountMinor);
      const amountToleranceMinor = Math.max(10_000, Math.round(commitment.expectedAmountMinor * 0.25));
      const amountIsClose = amountDifferenceMinor <= amountToleranceMinor;
      const reasons: string[] = [];
      if (merchantMatches) reasons.push("name matches");
      if (categoryMatches) reasons.push("same category");
      if (amountIsClose) reasons.push("amount is close");

      return {
        transaction,
        score: (merchantMatches ? 5 : 0) + (categoryMatches ? 3 : 0) + (amountIsClose ? 2 : 0),
        reasons,
        amountDifferenceMinor,
      };
    })
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) =>
      b.score - a.score
      || a.amountDifferenceMinor - b.amountDifferenceMinor
      || b.transaction.date.localeCompare(a.transaction.date),
    )
    .map(({ amountDifferenceMinor: _amountDifferenceMinor, ...candidate }) => candidate);
}

/** Build a paid-history entry from an existing, user-selected expense. */
export function buildCommitmentPaymentEntry(
  commitment: Commitment,
  transaction: Transaction,
  entryId: string,
): CommitmentHistoryEntry | null {
  if (
    !entryId.trim()
    || transaction.type !== "expense"
    || transaction.amountMinor <= 0
    || !/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)
  ) return null;

  return {
    id: entryId,
    date: transaction.date,
    billedMinor: transaction.amountMinor,
    status: "paid",
    transactionId: transaction.id,
    amountChanged: transaction.amountMinor !== commitment.expectedAmountMinor,
  };
}
