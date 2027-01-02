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
  const m = formatMoney;
  const amount = m(plan.targetMinor);
  const deadline = plan.deadlineDays === null ? "" : plan.deadlineDays === 0
    ? (language === "hi" ? "आज" : "today")
    : plan.deadlineDays === 1
      ? (language === "hi" ? "कल तक" : "by tomorrow")
      : language === "hi" ? plan.deadlineDays + " दिनों के भीतर" : "within " + plan.deadlineDays + " days";
  const lines: string[] = [language === "hi"
    ? "समझ गया — आपको " + amount + (deadline ? " " + deadline : "") + " तक चाहिए। पहले जरूरी खर्च और आपका न्यूनतम रिज़र्व सुरक्षित रखते हैं।"
    : "I understand this is time-sensitive. You need " + amount + (deadline ? " " + deadline : "") + ". Let's protect essential bills and your minimum reserve while we work out the safest route."];

  const planData = plan.affordability;
  if (planData.status === "safe_now") {
    lines.push(language === "hi"
      ? "आपके हाल में अपडेट किए गए उपलब्ध बैलेंस और दर्ज आने वाले भुगतान के आधार पर यह राशि निकालने के बाद भी रिज़र्व सुरक्षित दिखता है। बैंक बैलेंस खुद एक बार जाँच लें।"
      : "Based on your recently updated available-balance snapshot and recorded upcoming payments, this amount appears manageable without dipping below your reserve. Please verify the live bank balance before acting.");
  } else if (planData.status === "wait_for_salary") {
    lines.push(language === "hi"
      ? "इसे अभी निकालने पर रिज़र्व प्रभावित हो सकता है। दर्ज अनुमान के अनुसार अगली सैलरी " + (planData.nextSalaryDate ?? "बाद में") + " को आ सकती है; यह आज की जरूरत का पक्का समाधान नहीं है।"
      : "Taking the full amount now could breach your reserve. Your recorded planning data estimates the next salary on " + (planData.nextSalaryDate ?? "a later date") + "; that does not solve a need due today.");
  } else if (planData.status === "not_safe") {
    lines.push(language === "hi"
      ? "अभी पूरी राशि निकालने से आपका अनुमानित बैलेंस न्यूनतम रिज़र्व से नीचे जा सकता है। रिज़र्व से ऊपर उपलब्ध राशि और आने वाले बिलों को ध्यान में रखकर पहले छोटा गैप भरना बेहतर होगा।"
      : "Taking the full amount now could push your projected balance below your minimum reserve. We should cover the actual gap without risking essential bills.");
  } else if (planData.status === "stale_balance") {
    lines.push(language === "hi"
      ? "आपका उपलब्ध बैलेंस पुराना है। सही निर्णय से पहले Settings → Money planning में आज का बैलेंस अपडेट करना जरूरी है।"
      : "Your available-balance snapshot is stale. Update today's balance in Settings → Money planning before relying on an affordability decision.");
  } else {
    lines.push(language === "hi"
      ? "आपने अभी उपलब्ध बैंक बैलेंस नहीं दिया है, इसलिए मैं यह दावा नहीं करूँगा कि पूरी राशि सुरक्षित रूप से उपलब्ध है।"
      : "I don't have a recent available-balance figure, so I won't pretend the full amount is safely available.");
  }

  if (plan.estimatedAdditionalCashNeededMinor !== null) {
    lines.push(language === "hi"
      ? "रिज़र्व और दर्ज खर्चों के बाद अनुमानित अतिरिक्त जरूरत " + m(plan.estimatedAdditionalCashNeededMinor) + " है। यह रिकॉर्ड पर आधारित अनुमान है।"
      : "After protecting your reserve, the estimated additional amount to arrange is " + m(plan.estimatedAdditionalCashNeededMinor) + ". This is an estimate based on your recorded cash-flow data.");
  }

  if (plan.savingsOpportunities.length) {
    const ideas = plan.savingsOpportunities.slice(0, 3).map((item) =>
      item.category + ": " + m(item.possibleMonthlySavingMinor) + "/month (suggested " + item.suggestedCutPercent + "% reduction from the recent average)",
    );
    lines.push(language === "hi"
      ? "खर्च घटाने के विकल्प: " + ideas.join("; ") + "।"
      : "Flexible-spending options from your recent history: " + ideas.join("; ") + ".");
  }
  if (plan.monthsAtSuggestedSavingsRate !== null) {
    lines.push(language === "hi"
      ? "अगर ये कटौतियाँ लगातार बचत में बदलें, तो अनुमानित जरूरत लगभग " + plan.monthsAtSuggestedSavingsRate + " महीने में पूरी हो सकती है। यह आज की इमरजेंसी के लिए तुरंत मिलने वाला पैसा नहीं है।"
      : "If those reductions turn into consistent savings, the estimated gap could take about " + plan.monthsAtSuggestedSavingsRate + " month(s) to build. This is a planning estimate, not a source of emergency cash today.");
  }

  if (plan.goalOptions.length) {
    const goals = plan.goalOptions.slice(0, 3).map((goal) =>
      goal.name + ": " + m(goal.savedMinor) + " marked saved; " + m(goal.remainingMinor) + " remaining for its target.",
    );
    lines.push(language === "hi"
      ? "आपके सक्रिय लक्ष्य: " + goals.join("; ") + "। इनमें से किसी लक्ष्य की रकम तभी उपयोग करने पर विचार करें जब वह सच में आपके खाते में उपलब्ध हो और आप लक्ष्य की तारीख आगे बढ़ाने को तैयार हों। मैंने कोई रकम नहीं हटाई है।"
      : "Your active goals show: " + goals.join("; ") + ". You could consider temporarily reallocating from a lower-priority goal only if that money is actually accessible and you accept delaying that goal. I have not moved or deducted any money.");
  }

  if (planData.upcomingEvents.length) {
    const events = planData.upcomingEvents.slice(0, 4).map((event) =>
      event.name + " " + m(event.amountMinor) + " on " + event.date + (event.confidence === "estimated" ? " (estimated)" : ""),
    );
    lines.push(language === "hi" ? "आने वाले भुगतान/आय: " + events.join("; ") + "।" : "Upcoming cash-flow items: " + events.join("; ") + ".");
  }

  return lines.join("\n\n");
}
