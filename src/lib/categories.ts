/**
 * Canonical category labels for comparisons and reporting.
 * Legacy labels remain unchanged in storage; this only normalises calculations.
 */
export function normaliseExpenseCategory(value: string): string {
  const key = value
    .normalize("NFKC")
    .toLocaleLowerCase("en-IN")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  const aliases: Record<string, string> = {
    food: "Food and drinks",
    dining: "Food and drinks",
    "food dining": "Food and drinks",
    "food and dining": "Food and drinks",
    "food drinks": "Food and drinks",
    "food and drinks": "Food and drinks",
    "bills utility": "Bills and utilities",
    "bills utilities": "Bills and utilities",
    "bills and utility": "Bills and utilities",
    "bills and utilities": "Bills and utilities",
    "movies events": "Movies & events",
    "movies and events": "Movies & events",
    transportation: "Transport",
    loan: "Loans",
    loans: "Loans",
    "personal loan": "Loans",
    "personal loans": "Loans",
  };

  return aliases[key] ?? value.trim();
}

export function expenseCategoryKey(value: string): string {
  return normaliseExpenseCategory(value)
    .normalize("NFKC")
    .toLocaleLowerCase("en-IN")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
