import type { Budget, Commitment, Transaction } from "../../types/finance";
import { calculateSavingsOpportunities } from "./purchase-planner";
import { findOutstandingLoans, getLoanOutstandingMinor } from "./loan-tracking";
import { detectRecurringPayments } from "../../lib/financial-intelligence";
import { formatMoney } from "../../lib/formatters";

export interface SavingsLoanOption {
  borrower: string | null;
  outstandingMinor: number;
  date: string;
  expectedRepaymentDate: string | null;
  repaymentExpectation: "unknown" | "expected" | "not_expected";
}
export interface SavingsSubscriptionOption {
  name: string;
  amountMinor: number;
  frequency: Commitment["frequency"];
  monthlyEquivalentMinor: number | null;
  nextDueDate: string | null;
}
export interface SavingsCategoryCut {
  category: string;
  averageMonthlySpendMinor: number;
  suggestedCutPercent: number;
  possibleMonthlySavingMinor: number;
}
export interface TargetedSavingsPlan {
  targetMinor: number;
  loans: SavingsLoanOption[];
  potentialLoanCollectionMinor: number;
  activeSubscriptions: SavingsSubscriptionOption[];
  possibleSubscriptions: SavingsSubscriptionOption[];
  billReviews: Array<{ name: string; amountMinor: number; nextDueDate: string }>;
  categoryCuts: SavingsCategoryCut[];
  budgetWarnings: Array<{ category: string; overByMinor: number }>;
  confirmedSubscriptionMonthlyMinor: number;
  categoryMonthlySavingMinor: number;
  conservativeMonthlySavingMinor: number;
  expandedMonthlySavingMinor: number;
  remainingAfterPotentialLoansMinor: number;
  monthsWithoutLoanCollection: number | null;
  monthsAfterPotentialLoanCollection: number | null;
}

function monthlyEquivalent(amountMinor: number, frequency: Commitment["frequency"] | "detected"): number | null {
  if (!Number.isFinite(amountMinor) || amountMinor <= 0) return null;
  switch (frequency) {
    case "weekly": return Math.round(amountMinor * 52 / 12);
    case "monthly": return amountMinor;
    case "quarterly": return Math.round(amountMinor / 3);
    case "yearly": return Math.round(amountMinor / 12);
    case "custom":
    case "detected":
      return null;
  }
}

function normaliseName(value: string): string {
  return value.toLocaleLowerCase("en-IN").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sameService(name: string, merchant: string | undefined, candidateName: string): boolean {
  const candidate = normaliseName(candidateName);
  if (candidate.length < 3) return false;
  return [name, merchant ?? ""].some((value) => {
    const service = normaliseName(value);
    return service.length >= 3 && (service === candidate || service.includes(candidate) || candidate.includes(service));
  });
}

function formatDate(date: string | null, language: "en" | "hi"): string {
  if (!date) return "";
  const parsed = new Date(date + "T12:00:00");
  if (!Number.isFinite(parsed.getTime())) return date;
  return parsed.toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

export function buildTargetedSavingsPlan(
  targetMinor: number,
  transactions: readonly Transaction[],
  commitments: readonly Commitment[],
  budgets: readonly Budget[],
  monthKey: string,
  today: string,
): TargetedSavingsPlan {
  const safeTarget = Number.isSafeInteger(targetMinor) && targetMinor > 0 ? targetMinor : 0;

  const loans = findOutstandingLoans(transactions).map((loan) => ({
    borrower: loan.loanRecipient?.trim() || null,
    outstandingMinor: getLoanOutstandingMinor(loan, transactions),
    date: loan.date,
    expectedRepaymentDate: loan.loanExpectedRepaymentDate ?? null,
    repaymentExpectation: loan.loanRepaymentExpectation ?? "unknown",
  })).sort((a, b) => {
    const priority = (item: SavingsLoanOption) => item.repaymentExpectation === "expected"
      ? item.expectedRepaymentDate && item.expectedRepaymentDate <= today ? 0 : 1
      : item.repaymentExpectation === "unknown" ? 2 : 3;
    return priority(a) - priority(b)
      || (a.expectedRepaymentDate ?? a.date).localeCompare(b.expectedRepaymentDate ?? b.date);
  });
  const potentialLoanCollectionMinor = loans
    .filter((loan) => loan.repaymentExpectation !== "not_expected")
    .reduce((sum, loan) => sum + loan.outstandingMinor, 0);

  const activeCommitments = commitments.filter((item) => item.status === "active" && item.expectedAmountMinor > 0);
  const activeSubscriptions = activeCommitments
    .filter((item) => item.kind === "subscription")
    .map((item) => ({
      name: item.name,
      amountMinor: item.expectedAmountMinor,
      frequency: item.frequency,
      monthlyEquivalentMinor: monthlyEquivalent(item.expectedAmountMinor, item.frequency),
      nextDueDate: item.nextDueDate || null,
    }))
    .sort((a, b) => (b.monthlyEquivalentMinor ?? 0) - (a.monthlyEquivalentMinor ?? 0));

  const activeSubscriptionNames = activeCommitments.filter((item) => item.kind === "subscription");
  const possibleSubscriptions = detectRecurringPayments(transactions)
    .filter((candidate) => candidate.suggestedKind === "subscription")
    .filter((candidate) => !activeSubscriptionNames.some((item) => sameService(item.name, item.merchant, candidate.merchant)))
    .map((candidate) => ({
      name: candidate.merchant,
      amountMinor: candidate.expectedAmountMinor,
      frequency: candidate.frequency,
      monthlyEquivalentMinor: monthlyEquivalent(candidate.expectedAmountMinor, candidate.frequency),
      nextDueDate: candidate.nextExpectedDate,
    }))
    .sort((a, b) => (b.monthlyEquivalentMinor ?? 0) - (a.monthlyEquivalentMinor ?? 0));

  const savings = calculateSavingsOpportunities(transactions, budgets, monthKey);
  const hasNamedSubscriptionOptions = activeSubscriptions.length > 0 || possibleSubscriptions.length > 0;
  const categoryCuts = savings.opportunities
    .filter((item) => !(hasNamedSubscriptionOptions && item.category.toLocaleLowerCase("en-IN") === "subscriptions"))
    .map((item) => ({
      category: item.category,
      averageMonthlySpendMinor: item.averageMonthlySpendMinor,
      suggestedCutPercent: item.suggestedCutPercent,
      possibleMonthlySavingMinor: item.possibleMonthlySavingMinor,
    }))
    .sort((a, b) => b.possibleMonthlySavingMinor - a.possibleMonthlySavingMinor);
  const budgetWarnings = savings.budgetWarnings.sort((a, b) => b.overByMinor - a.overByMinor);

  const billReviews = activeCommitments
    .filter((item) => item.kind === "bill"
      && /mobile|phone|internet|broadband|data plan|recharge|electricity|power|gas|water/i.test(item.name + " " + (item.merchant ?? "")))
    .map((item) => ({ name: item.name, amountMinor: item.expectedAmountMinor, nextDueDate: item.nextDueDate }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const confirmedSubscriptionMonthlyMinor = activeSubscriptions.reduce(
    (sum, item) => sum + (item.monthlyEquivalentMinor ?? 0), 0,
  );
  const categoryMonthlySavingMinor = categoryCuts.reduce((sum, item) => sum + item.possibleMonthlySavingMinor, 0);
  const conservativeMonthlySavingMinor = confirmedSubscriptionMonthlyMinor + categoryMonthlySavingMinor;
  const possibleSubscriptionMonthlyMinor = possibleSubscriptions.reduce(
    (sum, item) => sum + (item.monthlyEquivalentMinor ?? 0), 0,
  );
  const expandedMonthlySavingMinor = conservativeMonthlySavingMinor + possibleSubscriptionMonthlyMinor;
  const remainingAfterPotentialLoansMinor = Math.max(0, safeTarget - potentialLoanCollectionMinor);
  const monthsWithoutLoanCollection = conservativeMonthlySavingMinor > 0
    ? Math.ceil(safeTarget / conservativeMonthlySavingMinor)
    : null;
  const monthsAfterPotentialLoanCollection = remainingAfterPotentialLoansMinor === 0
    ? 0
    : conservativeMonthlySavingMinor > 0
      ? Math.ceil(remainingAfterPotentialLoansMinor / conservativeMonthlySavingMinor)
      : null;

  return {
    targetMinor: safeTarget,
    loans,
    potentialLoanCollectionMinor,
    activeSubscriptions,
    possibleSubscriptions,
    billReviews,
    categoryCuts,
    budgetWarnings,
    confirmedSubscriptionMonthlyMinor,
    categoryMonthlySavingMinor,
    conservativeMonthlySavingMinor,
    expandedMonthlySavingMinor,
    remainingAfterPotentialLoansMinor,
    monthsWithoutLoanCollection,
    monthsAfterPotentialLoanCollection,
  };
}

export function buildTargetedSavingsPlanReply(
  plan: TargetedSavingsPlan,
  language: "en" | "hi" = "en",
  today = new Date().toISOString().slice(0, 10),
): string {
  const lines: string[] = [];
  const formatMonths = (months: number | null) => months === null
    ? (language === "hi" ? "पर्याप्त रिकॉर्ड नहीं" : "not enough recorded savings options to estimate")
    : months === 0
      ? (language === "hi" ? "उधार पूरा मिलने पर लक्ष्य पूरा हो सकता है" : "the target could be covered if the full eligible loan balance is collected")
      : (language === "hi" ? "लगभग " + months + " महीने" : "about " + months + (months === 1 ? " month" : " months"));

  if (language === "hi") {
    lines.push("आपका लक्ष्य " + formatMoney(plan.targetMinor) + " बचाना है। रिकॉर्ड के आधार पर सबसे तेज़ व्यावहारिक रास्ता:");
    if (plan.loans.length) {
      lines.push("1. **दिया हुआ उधार वापस लेने की कोशिश करें (एक बार मिलने वाली रकम, पक्की नहीं):**");
      for (const loan of plan.loans) {
        const borrower = loan.borrower ?? "उधार लेने वाले का नाम दर्ज नहीं";
        const timing = loan.expectedRepaymentDate
          ? (loan.expectedRepaymentDate < today ? "वापसी की दर्ज तारीख निकल चुकी है: " : "दर्ज वापसी तारीख: ") + formatDate(loan.expectedRepaymentDate, language)
          : loan.repaymentExpectation === "expected" ? "वापसी की उम्मीद दर्ज है, तारीख नहीं।" : "वापसी की पक्की तारीख/पुष्टि दर्ज नहीं है।";
        const notExpected = loan.repaymentExpectation === "not_expected" ? " इसे वापस मिलने वाली रकम न मानें।" : "";
        lines.push("• " + borrower + " — " + formatMoney(loan.outstandingMinor) + " बाकी। " + timing + notExpected);
      }
      if (plan.potentialLoanCollectionMinor > 0) {
        lines.push("संभावित कुल वसूली: " + formatMoney(plan.potentialLoanCollectionMinor) + "। इसे बचत में तभी जोड़ें जब पैसा सच में आपके खाते/हाथ में आ जाए।");
      }
    } else {
      lines.push("1. अभी किसी बकाया दिए हुए उधार का रिकॉर्ड नहीं मिला।");
    }

    if (plan.activeSubscriptions.length) {
      lines.push("2. **जो सब्सक्रिप्शन इस्तेमाल नहीं करते, उन्हें अगली renewal से पहले pause/cancel करने पर विचार करें:**");
      for (const item of plan.activeSubscriptions) {
        const monthly = item.monthlyEquivalentMinor === null ? "" : " (लगभग " + formatMoney(item.monthlyEquivalentMinor) + "/माह के बराबर)";
        lines.push("• " + item.name + " — " + formatMoney(item.amountMinor) + " " + item.frequency + monthly + (item.nextDueDate ? "; अगली तारीख " + formatDate(item.nextDueDate, language) : "") + "।");
      }
    }
    if (plan.possibleSubscriptions.length) {
      lines.push("संभावित recurring subscription जिन्हें पहले जाँचें (अभी पक्की नहीं):");
      for (const item of plan.possibleSubscriptions) {
        lines.push("• " + item.name + " — लगभग " + formatMoney(item.amountMinor) + " " + item.frequency + " भुगतान; अगली संभावित तारीख " + formatDate(item.nextDueDate, language) + "। पहले merchant/app में पुष्टि करें।");
      }
    }

    if (plan.categoryCuts.length) {
      lines.push("3. **इन वैकल्पिक खर्चों पर छोटी सीमा लगाएँ:**");
      for (const item of plan.categoryCuts) {
        lines.push("• " + item.category + " — औसत खर्च " + formatMoney(item.averageMonthlySpendMinor) + "/माह; लगभग " + item.suggestedCutPercent + "% कम करने पर करीब " + formatMoney(item.possibleMonthlySavingMinor) + "/माह बच सकते हैं।");
      }
      lines.push("ये पिछले तीन पूरे महीनों के रिकॉर्ड पर आधारित अनुमान हैं, गारंटी नहीं। खाना, पढ़ाई, इलाज, जरूरी बिल या बीमा जैसी ज़रूरतें बिना सोचे न घटाएँ।");
    }

    if (plan.budgetWarnings.length) {
      lines.push("मौजूदा महीने की बजट सीमाएँ पार हुई हैं:");
      for (const item of plan.budgetWarnings) lines.push("• " + item.category + " — तय सीमा से " + formatMoney(item.overByMinor) + " ऊपर। अगर यह खर्च वैकल्पिक है, तो इस महीने इस श्रेणी में नई खरीद रोकें/कम करें।");
    }

    if (plan.billReviews.length) {
      lines.push("4. **बिल कम करने के विकल्प जाँचें, जरूरी सेवा बंद न करें:**");
      for (const item of plan.billReviews) {
        lines.push("• " + item.name + " — दर्ज राशि " + formatMoney(item.amountMinor) + "; अगली देय तारीख " + formatDate(item.nextDueDate, language) + "। कम कीमत वाला plan या बेहतर tariff compare करें।");
      }
    }

    lines.push("5. **एक बार की अतिरिक्त रकम के विकल्प:** pending refund/reimbursement पूछें, इस्तेमाल न होने वाली चीज़ बेचें, या संभव हो तो छोटा paid/freelance काम करें। इनके लिए मैंने कोई रकम अनुमान से नहीं जोड़ी।");
    if (plan.conservativeMonthlySavingMinor > 0) {
      lines.push("दर्ज सब्सक्रिप्शन और खर्च-कटौती से संभावित बचत करीब " + formatMoney(plan.conservativeMonthlySavingMinor) + "/माह है। उधार की संभावित वसूली के बिना लक्ष्य में " + formatMonths(plan.monthsWithoutLoanCollection) + " लग सकते हैं।");
      if (plan.potentialLoanCollectionMinor > 0) {
        lines.push("अगर सूची का पूरा eligible उधार वापस मिल जाए, तो बची रकम " + formatMoney(plan.remainingAfterPotentialLoansMinor) + " होगी और इसी मासिक गति से " + formatMonths(plan.monthsAfterPotentialLoanCollection) + " लग सकते हैं। उधार लौटने की तारीख निश्चित नहीं होती।");
      }
    } else {
      lines.push("मौजूदा रिकॉर्ड से नियमित मासिक बचत का भरोसेमंद अनुमान नहीं बन पाया। कुछ सप्ताह खर्च दर्ज करें और वास्तविक उपलब्ध बैलेंस/समय-सीमा बताएं, फिर योजना और सटीक होगी।");
    }
    if (plan.possibleSubscriptions.length && plan.expandedMonthlySavingMinor > plan.conservativeMonthlySavingMinor) {
      lines.push("संभावित subscriptions की पुष्टि होने पर अतिरिक्त बचत का विकल्प भी हो सकता है; उसे अभी पक्की बचत में शामिल नहीं किया है।");
    }
    lines.push("मैंने कोई subscription cancel नहीं की और कोई loan collection दर्ज नहीं की।");
  } else {
    lines.push("Your target is " + formatMoney(plan.targetMinor) + ". Here is the fastest practical route supported by your records:");
    if (plan.loans.length) {
      lines.push("1. **Follow up on money you lent (one-time collection, not guaranteed):**");
      for (const loan of plan.loans) {
        const borrower = loan.borrower ?? "Borrower name not recorded";
        const timing = loan.expectedRepaymentDate
          ? (loan.expectedRepaymentDate < today ? "Recorded repayment date has passed: " : "Recorded repayment date: ") + formatDate(loan.expectedRepaymentDate, language)
          : loan.repaymentExpectation === "expected" ? "Repayment is expected, but no date is recorded." : "No confirmed repayment date/expectation is recorded.";
        const notExpected = loan.repaymentExpectation === "not_expected" ? " Do not count this as money expected back." : "";
        lines.push("• " + borrower + " — " + formatMoney(loan.outstandingMinor) + " outstanding. " + timing + notExpected);
      }
      if (plan.potentialLoanCollectionMinor > 0) {
        lines.push("Potential collection from eligible outstanding loans: " + formatMoney(plan.potentialLoanCollectionMinor) + ". Count it as savings only after the money actually reaches you.");
      }
    } else {
      lines.push("1. No outstanding loans you gave are recorded right now.");
    }

    if (plan.activeSubscriptions.length) {
      lines.push("2. **Review subscriptions you no longer use; pause/cancel before the next renewal:**");
      for (const item of plan.activeSubscriptions) {
        const monthly = item.monthlyEquivalentMinor === null ? "" : " (about " + formatMoney(item.monthlyEquivalentMinor) + "/month equivalent)";
        lines.push("• " + item.name + " — " + formatMoney(item.amountMinor) + " " + item.frequency + monthly + (item.nextDueDate ? "; next due " + formatDate(item.nextDueDate, language) : "") + ".");
      }
    }
    if (plan.possibleSubscriptions.length) {
      lines.push("Possible recurring subscriptions to verify first (not confirmed yet):");
      for (const item of plan.possibleSubscriptions) {
        lines.push("• " + item.name + " — around " + formatMoney(item.amountMinor) + " per " + item.frequency + "; next possible date " + formatDate(item.nextDueDate, language) + ". Confirm with the merchant/app before cancelling.");
      }
    }

    if (plan.categoryCuts.length) {
      lines.push("3. **Set smaller limits on these flexible categories:**");
      for (const item of plan.categoryCuts) {
        lines.push("• " + item.category + " — average " + formatMoney(item.averageMonthlySpendMinor) + "/month; trimming about " + item.suggestedCutPercent + "% could free roughly " + formatMoney(item.possibleMonthlySavingMinor) + "/month.");
      }
      lines.push("These are estimates from the previous three complete months, not guarantees. Protect essentials such as food, education, healthcare, essential bills and insurance.");
    }

    if (plan.budgetWarnings.length) {
      lines.push("Current-month budget limits already exceeded:");
      for (const item of plan.budgetWarnings) lines.push("• " + item.category + " is " + formatMoney(item.overByMinor) + " above its recorded limit. If this is flexible spending, pause or reduce new purchases in that category for the rest of the month.");
    }

    if (plan.billReviews.length) {
      lines.push("4. **Compare cheaper plans for bills without cancelling essential services:**");
      for (const item of plan.billReviews) {
        lines.push("• " + item.name + " — recorded amount " + formatMoney(item.amountMinor) + "; next due " + formatDate(item.nextDueDate, language) + ". Compare a lower plan or tariff.");
      }
    }

    lines.push("5. **Other one-time options:** check pending refunds/reimbursements, sell an unused item, or take a small paid/freelance task if practical. I have not invented an amount for these.");
    if (plan.conservativeMonthlySavingMinor > 0) {
      lines.push("The recorded subscriptions and spending cuts could free about " + formatMoney(plan.conservativeMonthlySavingMinor) + "/month. Without loan collections, the target could take " + formatMonths(plan.monthsWithoutLoanCollection) + ".");
      if (plan.potentialLoanCollectionMinor > 0) {
        lines.push("If all eligible outstanding loans were collected, the remaining target would be " + formatMoney(plan.remainingAfterPotentialLoansMinor) + "; at the same monthly pace that could take " + formatMonths(plan.monthsAfterPotentialLoanCollection) + ". Loan repayment is not guaranteed.");
      }
    } else {
      lines.push("Your records do not yet support a reliable monthly savings estimate. Track a few more weeks of spending and share a current available balance/deadline to make the plan more precise.");
    }
    if (plan.possibleSubscriptions.length && plan.expandedMonthlySavingMinor > plan.conservativeMonthlySavingMinor) {
      lines.push("Verifying the possible subscriptions could reveal additional savings; they are not included in the conservative estimate yet.");
    }
    lines.push("I have not cancelled any subscription or recorded any loan collection.");
  }

  return lines.join("\n\n");
}
