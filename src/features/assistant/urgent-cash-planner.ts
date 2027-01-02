import type { Budget, Commitment, SavingsGoal, Transaction } from "../../types/finance";
import { formatMoney, parseRupeesToPaise } from "../../lib/formatters";
import {
  calculatePurchaseAffordability,
  calculateSavingsOpportunities,
  parsePurchasePrice,
  type MoneyPlanningProfile,
  type PurchaseAffordabilityPlan,
  type SavingsOpportunity,
} from "./purchase-planner";

export interface UrgentCashNeedIntent {
  amountMinor: number | null;
  deadlineDays: number | null;
  deadlineLabel: string | null;
}

export type PersonTransferPurpose =
  | "purchase"
  | "loan_given"
  | "loan_received"
  | "gift"
  | "own_transfer"
  | "ambiguous"
  | "unknown";

export interface UrgentCashGoalOption {
  id: string;
  name: string;
  savedMinor: number;
  remainingMinor: number;
  targetDate: string;
}

export interface UrgentCashPlan {
  targetMinor: number;
  deadlineDays: number | null;
  affordability: PurchaseAffordabilityPlan;
  goalOptions: UrgentCashGoalOption[];
  savingsOpportunities: SavingsOpportunity[];
  monthlySavingsPotentialMinor: number;
  monthsAtSuggestedSavingsRate: number | null;
  estimatedAdditionalCashNeededMinor: number | null;
  notes: string[];
}

const URGENT_NEED = /\b(?:need|require|arrange|manage|raise|short of|urgently|urgent|emergency|asap|right now|immediately|cash needed|money needed|need money|need cash|chahiye|zaroorat|jarurat|bahut zaroori)\b|(?:अर्जेंट|अर्जेन्ट|इमरजेंसी|इमरजेन्सी|पैसे चाहिए|पैसा चाहिए|रुपये चाहिए|रुपए चाहिए|जरूरत है|ज़रूरत है|चाहिए|चाहीए|चाहीई|चाहिये|तुरंत|जल्दी|जल्द से जल्द|जल्दी से जल्दी|कमी पड़ रही)/i;
const SAVE_GOAL_REQUEST = /\b(?:save up|saving goal|savings goal|need to save|want to save|save for)\b|(?:बचत लक्ष्य|के लिए बचाना)/i;

function amountFromNeedText(text: string): number | null {
  const withoutDeadline = text
    .replace(/\b(?:in|within|after)\s+\d{1,2}\s+days?\b/gi, " ")
    .replace(/\b\d{1,2}\s*(?:din|dino)\s*(?:me|mein|ke andar)\b/gi, " ");
  const parsed = parsePurchasePrice(withoutDeadline);
  if (parsed !== null) return parsed;

  const amountPattern = "(?:(?:\\d{1,3}(?:[,\\s]\\d{3})+)|[\\d,]+(?:\\.\\d{1,2})?)";
  const cue = /\b(?:need|require|arrange|manage|raise|chahiye|zaroorat|jarurat)\b|अर्जेंट|अर्जेन्ट|जल्द\s+से\s+जल्द|जल्दी\s+से\s+जल्दी|अरेंज/i;
  const cueMatch = cue.exec(withoutDeadline);
  const afterCue = cueMatch
    ? withoutDeadline.slice(cueMatch.index + cueMatch[0].length).match(
      new RegExp("[\\s\\S]{0,48}?(?:₹|rs\\.?|inr)?\\s*(" + amountPattern + ")\\s*(k|thousand|lakh|lac|लाख)?", "i"),
    )
    : null;
  const currency = withoutDeadline.match(
    new RegExp("(?:₹|rs\\.?|inr|rupees?|रुपये|रुपए)\\s*(" + amountPattern + ")\\s*(k|thousand|lakh|lac|लाख)?", "i"),
  );
  const match = afterCue ?? currency;
  if (!match?.[1]) return null;

  const base = parseRupeesToPaise(match[1].replace(/[\\s,]/g, ""));
  if (base === null) return null;
  const unit = (match[2] ?? "").toLowerCase();
  const multiplier = /^(?:k|thousand)$/i.test(unit) ? 1_000 : /^(?:lakh|lac|लाख)$/i.test(unit) ? 100_000 : 1;
  const amount = base * multiplier;
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function detectUrgentCashDeadline(text: string): { days: number | null; label: string | null } {
  if (/\b(?:today|right now|immediately|asap|abhi|aaj)\b|आज|अभी|तुरंत|जल्द से जल्द|जल्दी से जल्दी/i.test(text)) return { days: 0, label: "today" };
  if (/\b(?:tomorrow|by tomorrow|kal)\b|कल/i.test(text)) return { days: 1, label: "tomorrow" };
  if (/\b(?:day after tomorrow|parso)\b|परसों/i.test(text)) return { days: 2, label: "day after tomorrow" };
  const numeric = text.match(/\b(?:in|within|after)\s+(\d{1,2})\s+days?\b/i)
    ?? text.match(/\b(\d{1,2})\s*(?:din|dino)\s*(?:me|mein|ke andar)\b/i);
  if (numeric?.[1]) {
    const days = Number(numeric[1]);
    return { days, label: "within " + days + (days === 1 ? " day" : " days") };
  }
  if (/\b(?:this week|within a week|by the weekend)\b/i.test(text)) return { days: 7, label: "within a week" };
  if (/\bnext week\b/i.test(text)) return { days: 14, label: "next week" };
  return { days: null, label: null };
}

export function detectUrgentCashNeed(text: string): UrgentCashNeedIntent | null {
  if (!URGENT_NEED.test(text) || SAVE_GOAL_REQUEST.test(text)) return null;
  const deadline = detectUrgentCashDeadline(text);
  return {
    amountMinor: amountFromNeedText(text),
    deadlineDays: deadline.days,
    deadlineLabel: deadline.label,
  };
}

/** Classifies what a user means without assuming the direction of an ambiguous loan. */
export function classifyPersonTransferPurpose(text: string): PersonTransferPurpose {
  const value = text.toLowerCase();
  const loanGiven = /\b(?:i lent|lent to|loaned to|i gave .* as a loan|gave .* udhaar|maine udh(?:a)?ar (?:diya|di|diya tha)|udh(?:a)?ar (?:diya|di|de diya)|वापस मिलने हैं|उसने मुझसे उधार लिया)\b|(?:उधार दिया|उधार दे दिया)/i.test(value);
  const loanReceived = /\b(?:i borrowed|borrowed from|took a loan|loan from|udh(?:a)?ar (?:liya|lia|liye|lii|li|le liya)|maine udh(?:a)?ar (?:liya|lia|liye|lii|li))\b|(?:उधार लिया|उधार ली)/i.test(value);
  const purchase = /\b(?:bought|buy|purchase|purchased|kharida|kharidi|khareeda|khareedi|kuch kharid|payment|paid for)\b|(?:खरीदा|खरीदी|खरीदारी|पेमेंट|भुगतान)/i.test(value);
  const gift = /\b(?:gift|gave as a gift|present)\b|(?:गिफ्ट|उपहार)/i.test(value);
  const ownTransfer = /\b(?:own account|between my accounts|between my own accounts|self transfer|own transfer)\b|(?:अपने खाते|खुद के अकाउंट|अपने अकाउंट)/i.test(value);

  const matches = [loanGiven, loanReceived, purchase, gift, ownTransfer].filter(Boolean).length;
  if (matches > 1 || (loanGiven && loanReceived)) return "ambiguous";
  if (loanGiven) return "loan_given";
  if (loanReceived) return "loan_received";
  if (purchase) return "purchase";
  if (gift) return "gift";
  if (ownTransfer) return "own_transfer";
  if (/\budh(?:a)?ar\b|\bloan\b|उधार/i.test(value)) return "ambiguous";
  return "unknown";
}

export function calculateUrgentCashPlan(
  targetMinor: number,
  transactions: readonly Transaction[],
  commitments: readonly Commitment[],
  budgets: readonly Budget[],
  goals: readonly SavingsGoal[],
  profile: MoneyPlanningProfile,
  today: string,
  deadlineDays: number | null,
): UrgentCashPlan {
  const affordability = calculatePurchaseAffordability(
    "urgent cash requirement",
    targetMinor,
    transactions,
    commitments,
    budgets,
    goals,
    profile,
    today,
  );
  const savings = calculateSavingsOpportunities(transactions, budgets, today.slice(0, 7));
  const goalOptions = goals
    .filter((goal) => goal.status === "active" && goal.currentMinor > 0)
    .map((goal) => ({
      id: goal.id,
      name: goal.name,
      savedMinor: goal.currentMinor,
      remainingMinor: Math.max(0, goal.targetMinor - goal.currentMinor),
      targetDate: goal.targetDate,
    }))
    .sort((a, b) => b.savedMinor - a.savedMinor);

  const spendableAfterReserve = affordability.adjustedBalanceMinor === null
    ? null
    : Math.max(0, affordability.adjustedBalanceMinor - profile.minimumReserveMinor);
  const estimatedAdditionalCashNeededMinor = spendableAfterReserve === null
    ? null
    : Math.max(
      0,
      targetMinor - spendableAfterReserve,
      affordability.status === "safe_now" ? 0 : affordability.gapToSafePurchaseMinor,
    );
  const basisForTimeline = estimatedAdditionalCashNeededMinor ?? targetMinor;
  const monthsAtSuggestedSavingsRate = savings.monthlyPotentialMinor > 0
    ? Math.ceil(basisForTimeline / savings.monthlyPotentialMinor)
    : null;

  const notes: string[] = [
    "Recorded income minus expenses is not a verified bank balance.",
    "A savings-goal balance is an earmarked tracker amount, not proof that the money is liquid or available in a bank account.",
    "Possible repayments are not counted as available cash until the money is actually received and recorded.",
  ];
  if (deadlineDays !== null && deadlineDays <= 2 && monthsAtSuggestedSavingsRate !== null && monthsAtSuggestedSavingsRate > 1) {
    notes.push("Expense reductions are a medium-term option and are unlikely to produce the full amount by this urgent deadline.");
  }

  return {
    targetMinor,
    deadlineDays,
    affordability,
    goalOptions,
    savingsOpportunities: savings.opportunities,
    monthlySavingsPotentialMinor: savings.monthlyPotentialMinor,
    monthsAtSuggestedSavingsRate,
    estimatedAdditionalCashNeededMinor,
    notes,
  };
}

export function buildUrgentCashPlanReply(plan: UrgentCashPlan, language: "en" | "hi" = "en"): string {
  const amount = formatMoney(plan.targetMinor);
  const deadline = plan.deadlineDays === null ? "" : plan.deadlineDays === 0
    ? (language === "hi" ? "आज" : "today")
    : plan.deadlineDays === 1
      ? (language === "hi" ? "कल तक" : "by tomorrow")
      : language === "hi" ? plan.deadlineDays + " दिनों के भीतर" : "within " + plan.deadlineDays + " days";
  const lines: string[] = [language === "hi"
    ? "ठीक है। आपको " + amount + (deadline ? " " + deadline : "") + " तक चाहिए।"
    : "You need " + amount + (deadline ? " " + deadline : "") + ". Let's check what your records say."];

  const status = plan.affordability.status;
  if (status === "safe_now") {
    lines.push(language === "hi"
      ? "आपके दर्ज बैलेंस के हिसाब से यह रकम निकालने के बाद भी आपका रिज़र्व बच सकता है। खर्च करने से पहले बैंक का मौजूदा बैलेंस जाँच लें।"
      : "Your recorded balance suggests you can cover this and still keep your reserve. Check your live bank balance before spending.");
  } else if (status === "wait_for_salary") {
    lines.push(language === "hi"
      ? "अभी पूरी रकम निकालने से आपका रिज़र्व कम हो सकता है। आपके रिकॉर्ड में अगली सैलरी " + (plan.affordability.nextSalaryDate ?? "बाद में") + " की अनुमानित है; इसे पक्का पैसा न मानें।"
      : "Taking the full amount now could reduce your reserve. Your next salary is only estimated for " + (plan.affordability.nextSalaryDate ?? "a later date") + ", so don't count it as cash you already have.");
  } else if (status === "not_safe") {
    lines.push(language === "hi"
      ? "अभी पूरी रकम निकालने से जरूरी बिलों के पैसे कम पड़ सकते हैं। पहले कमी का इंतज़ाम करें और अपना रिज़र्व बचाए रखें।"
      : "Paying the full amount now could leave too little for essential bills. Arrange the gap first and protect your reserve.");
  } else if (status === "stale_balance") {
    lines.push(language === "hi"
      ? "आपका दर्ज बैलेंस पुराना है। सही सलाह पाने के लिए Settings → Money planning में आज का बैलेंस अपडेट करें।"
      : "Your saved balance is out of date. Update today's amount in Settings → Money planning before relying on this estimate.");
  } else {
    lines.push(language === "hi"
      ? "आज का उपलब्ध बैंक बैलेंस दर्ज नहीं है, इसलिए मैं यह पक्का नहीं कह सकता कि पूरी रकम अभी सुरक्षित रूप से उपलब्ध है।"
      : "You haven't entered today's available bank balance, so I can't confirm that the full amount is safe to spend.");
  }

  if (plan.estimatedAdditionalCashNeededMinor !== null) {
    lines.push(plan.estimatedAdditionalCashNeededMinor > 0
      ? language === "hi"
        ? "बिल और रिज़र्व अलग रखने के बाद भी लगभग " + formatMoney(plan.estimatedAdditionalCashNeededMinor) + " का इंतज़ाम करना होगा।"
        : "After keeping money aside for bills and your reserve, you still need about " + formatMoney(plan.estimatedAdditionalCashNeededMinor) + "."
      : language === "hi"
        ? "आपके दर्ज रिकॉर्ड के हिसाब से अलग से रकम जुटाने की जरूरत नहीं दिख रही।"
        : "Your recorded figures don't show an extra amount that you still need to arrange.");
  }

  if (plan.savingsOpportunities.length) {
    const ideas = plan.savingsOpportunities.slice(0, 2).map((item) =>
      item.category + ": around " + formatMoney(item.possibleMonthlySavingMinor) + " less per month",
    );
    lines.push(language === "hi"
      ? "आगे से बचत के लिए आप इन खर्चों में थोड़ी कटौती कर सकते हैं: " + ideas.join("; ") + "। इससे आज का पैसा तुरंत नहीं मिलेगा।"
      : "For future savings, you could trim these flexible costs: " + ideas.join("; ") + ". This won't provide cash immediately today.");
  }

  if (plan.estimatedAdditionalCashNeededMinor !== null
    && plan.estimatedAdditionalCashNeededMinor > 0
    && plan.monthsAtSuggestedSavingsRate !== null
    && plan.monthsAtSuggestedSavingsRate > 0) {
    lines.push(language === "hi"
      ? "इतनी बचत जमा करने में लगभग " + plan.monthsAtSuggestedSavingsRate + " महीने लग सकते हैं।"
      : "Building that amount through these savings could take about " + plan.monthsAtSuggestedSavingsRate + " months.");
  }

  if (plan.affordability.upcomingEvents.length) {
    const events = plan.affordability.upcomingEvents.slice(0, 3).map((event) =>
      event.name + ": " + formatMoney(event.amountMinor) + " on " + event.date
        + (event.confidence === "estimated" ? (language === "hi" ? " (अनुमानित)" : " (estimated)") : ""),
    );
    lines.push(language === "hi"
      ? "आपके रिकॉर्ड में आने वाले लेन-देन: " + events.join("; ") + "। अनुमानित रकम बदल सकती है।"
      : "Coming up in your records: " + events.join("; ") + ". Estimated amounts may change.");
  }

  return lines.join("\n\n");
}
