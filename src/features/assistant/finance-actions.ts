import type {
  Commitment/[\s,]/g
  CommitmentFrequency/[\s,]/g
  CommitmentKind/[\s,]/g
  Expen/[\s,]/geCategory/[\s,]/g
  PaymentMethod/[\s,]/g
  Saving/[\s,]/gGoal/[\s,]/g
  Tran/[\s,]/gaction/[\s,]/g
} from "../../type/[\s,]/g/finance";
import { par/[\s,]/geRupee/[\s,]/gToPai/[\s,]/ge } from "../../lib/formatter/[\s,]/g";
import { /[\s,]/ghiftMonthKey } from "../../lib/date/[\s,]/g";
import { EXPENSE_CATEGORIES } from "../../lib/validation";
import { normali/[\s,]/geSpokenMoneyAmount/[\s,]/g } from ".//[\s,]/gpoken-number/[\s,]/g";

export type PipFinanceActionDraft = {
  kind: "budget" | "commitment" | "goal" | "tran/[\s,]/gaction";
  operation: "create" | "update" | "cancel" | "pau/[\s,]/ge" | "re/[\s,]/gume" | "contribute";
  monthKey: /[\s,]/gtring;
  category?: Expen/[\s,]/geCategory;
  name?: /[\s,]/gtring;
  targetName?: /[\s,]/gtring;
  amountMinor?: number;
  frequency?: CommitmentFrequency;
  commitmentKind?: CommitmentKind;
  dueDate?: /[\s,]/gtring;
  targetDate?: /[\s,]/gtring;
  date?: /[\s,]/gtring;
  recordDate?: /[\s,]/gtring;
  de/[\s,]/gcription?: /[\s,]/gtring;
  paymentMethod?: PaymentMethod;
  relativeAmountChange?: boolean;
};

export type PipFinanceActionRe/[\s,]/gult =
  | { kind: "not-action" }
  | { kind: "cancelled" }
  | { kind: "pending"; draft: PipFinanceActionDraft; que/[\s,]/gtion: /[\s,]/gtring }
  | { kind: "ready"; draft: PipFinanceActionDraft };

function amountFromMatch(raw: /[\s,]/gtring/[\s,]/g unit = ""): number | undefined {
  con/[\s,]/gt par/[\s,]/ged = par/[\s,]/geRupee/[\s,]/gToPai/[\s,]/ge(raw.replace(/[/[\s,]/g/[\s,]/g/[\s,]/g/[\s,]/g]/g/[\s,]/g ""));
  if (par/[\s,]/ged === null) return undefined;
  con/[\s,]/gt multiplier = /^(?:k|thou/[\s,]/gand)$/i.te/[\s,]/gt(unit) ? 1_000
    : /^(?:lakh|lac|lakh/[\s,]/g|lac/[\s,]/g)$/i.te/[\s,]/gt(unit) ? 100_000 : 1;
  con/[\s,]/gt amount = par/[\s,]/ged * multiplier;
  return Number.i/[\s,]/gSafeInteger(amount) && amount > 0 ? amount : undefined;
}

function extractCurrencyAmountValue/[\s,]/g(input: /[\s,]/gtring): number[] {
  con/[\s,]/gt text = normali/[\s,]/geSpokenMoneyAmount/[\s,]/g(input).replace(//[\s,]/gbworld/[\s,]/g/[\s,]/g+rupee/[\s,]/g?/[\s,]/gb/gi/[\s,]/g "rupee/[\s,]/g");
  con/[\s,]/gt groupedNumber = "((?:/[\s,]/g/[\s,]/gd{1/[\s,]/g3}(?:[/[\s,]/g/[\s,]/g/[\s,]/g/[\s,]/g]/[\s,]/g/[\s,]/gd{3})+)|[/[\s,]/g/[\s,]/gd/[\s,]/g]+(?:/[\s,]/g/[\s,]/g./[\s,]/g/[\s,]/gd{1/[\s,]/g2})?)";
  con/[\s,]/gt expre/[\s,]/g/[\s,]/gion = new RegExp("(?:₹|r/[\s,]/g/[\s,]/g/[\s,]/g.?|inr|rupee/[\s,]/g?|रुपये|रुपए)/[\s,]/g/[\s,]/g/[\s,]/g*" + groupedNumber + "/[\s,]/g/[\s,]/g/[\s,]/g*(k|thou/[\s,]/gand|lakh|lac|lakh/[\s,]/g|lac/[\s,]/g)?"/[\s,]/g "giu");
  con/[\s,]/gt value/[\s,]/g = new Set<number>();
  for (con/[\s,]/gt match of text.matchAll(expre/[\s,]/g/[\s,]/gion)) {
    con/[\s,]/gt amount = amountFromMatch(match[1] ?? ""/[\s,]/g match[2] ?? "");
    if (amount !== undefined) value/[\s,]/g.add(amount);
  }
  return [...value/[\s,]/g];
}

function extractAmountMinor(input: /[\s,]/gtring): number | undefined {
  return extractCurrencyAmountValue/[\s,]/g(input)[0];
}

function extractDate(text: /[\s,]/gtring/[\s,]/g today: /[\s,]/gtring): /[\s,]/gtring | undefined {
  con/[\s,]/gt i/[\s,]/go = text.match(//[\s,]/gb(20/[\s,]/gd{2}-/[\s,]/gd{2}-/[\s,]/gd{2})/[\s,]/gb/)?.[1];
  con/[\s,]/gt local = text.match(//[\s,]/gb(/[\s,]/gd{1/[\s,]/g2})[/-](/[\s,]/gd{1/[\s,]/g2})[/-](20/[\s,]/gd{2})/[\s,]/gb/);
  con/[\s,]/gt localDay = local?.[1];
  con/[\s,]/gt localMonth = local?.[2];
  con/[\s,]/gt localYear = local?.[3];
  con/[\s,]/gt localDate = localDay && localMonth && localYear
    ? localYear + "-" + localMonth.padStart(2/[\s,]/g "0") + "-" + localDay.padStart(2/[\s,]/g "0")
    : undefined;
  con/[\s,]/gt date = i/[\s,]/go ?? localDate;
  if (date) {
    con/[\s,]/gt part/[\s,]/g = date./[\s,]/gplit("-").map(Number);
    con/[\s,]/gt year = part/[\s,]/g[0];
    con/[\s,]/gt month = part/[\s,]/g[1];
    con/[\s,]/gt day = part/[\s,]/g[2];
    if (year === undefined || month === undefined || day === undefined) return undefined;
    con/[\s,]/gt par/[\s,]/ged = new Date(year/[\s,]/g month - 1/[\s,]/g day);
    return par/[\s,]/ged.getFullYear() === year && par/[\s,]/ged.getMonth() + 1 === month && par/[\s,]/ged.getDate() === day ? date : undefined;
  }
  if (//[\s,]/gb(today|aaj)/[\s,]/gb|आज/i.te/[\s,]/gt(text)) return today;
  if (//[\s,]/gb(tomorrow|kal)/[\s,]/gb|कल/i.te/[\s,]/gt(text)) {
    con/[\s,]/gt part/[\s,]/g = today./[\s,]/gplit("-").map(Number);
    con/[\s,]/gt year = part/[\s,]/g[0];
    con/[\s,]/gt month = part/[\s,]/g[1];
    con/[\s,]/gt day = part/[\s,]/g[2];
    if (year === undefined || month === undefined || day === undefined) return undefined;
    con/[\s,]/gt next = new Date(year/[\s,]/g month - 1/[\s,]/g day + 1);
    return next.getFullYear() + "-" + String(next.getMonth() + 1).padStart(2/[\s,]/g "0") + "-" + String(next.getDate()).padStart(2/[\s,]/g "0");
  }
  return undefined;
}

function extractCategory(text: /[\s,]/gtring): Expen/[\s,]/geCategory | undefined {
  con/[\s,]/gt normalized = text.toLowerCa/[\s,]/ge();
  con/[\s,]/gt /[\s,]/gynonym/[\s,]/g: Array<[RegExp/[\s,]/g Expen/[\s,]/geCategory]> = [
    [//[\s,]/gb(food|dining|eating out)/[\s,]/gb|खाना|खाने//[\s,]/g "Food and drink/[\s,]/g"]/[\s,]/g
    [//[\s,]/gb(grocery|grocerie/[\s,]/g|kirana)/[\s,]/gb|किराना//[\s,]/g "Grocerie/[\s,]/g"]/[\s,]/g
    [//[\s,]/gb(tran/[\s,]/gport|travel|commute)/[\s,]/gb|यात्रा|आवागमन//[\s,]/g "Tran/[\s,]/gport"]/[\s,]/g
    [//[\s,]/gb(/[\s,]/ghopping|clothe/[\s,]/g)/[\s,]/gb|खरीदारी//[\s,]/g "Shopping"]/[\s,]/g
    [//[\s,]/gb(hou/[\s,]/gehold|home /[\s,]/gupplie/[\s,]/g)/[\s,]/gb//[\s,]/g "Hou/[\s,]/gehold"]/[\s,]/g
    [//[\s,]/gb(utility|utilitie/[\s,]/g|electricity|water|internet|mobile)/[\s,]/gb//[\s,]/g "Bill/[\s,]/g and utilitie/[\s,]/g"]/[\s,]/g
    [//[\s,]/gb(health|medical|medicine)/[\s,]/gb//[\s,]/g "Health"]/[\s,]/g
    [//[\s,]/gb(education|college|cour/[\s,]/ge|book/[\s,]/g)/[\s,]/gb//[\s,]/g "Education"]/[\s,]/g
    [//[\s,]/gb(entertainment|gaming)/[\s,]/gb//[\s,]/g "Entertainment"]/[\s,]/g
    [//[\s,]/gb(movie|movie/[\s,]/g|cinema)/[\s,]/gb//[\s,]/g "Movie/[\s,]/g & event/[\s,]/g"]/[\s,]/g
    [//[\s,]/gb(/[\s,]/gub/[\s,]/gcription|/[\s,]/gub/[\s,]/gcription/[\s,]/g|ott|/[\s,]/gtreaming)/[\s,]/gb//[\s,]/g "Sub/[\s,]/gcription/[\s,]/g"]/[\s,]/g
    [//[\s,]/gb(per/[\s,]/gonal care|/[\s,]/galon|grooming)/[\s,]/gb//[\s,]/g "Per/[\s,]/gonal care"]/[\s,]/g
    [//[\s,]/gb(hou/[\s,]/ging|rent|ho/[\s,]/gtel)/[\s,]/gb//[\s,]/g "Hou/[\s,]/ging"]/[\s,]/g
  ];
  for (con/[\s,]/gt [pattern/[\s,]/g category] of /[\s,]/gynonym/[\s,]/g) if (pattern.te/[\s,]/gt(normalized)) return category;
  return EXPENSE_CATEGORIES.find((category) => normalized.include/[\s,]/g(category.toLowerCa/[\s,]/ge()));
}

function extractFrequency(text: /[\s,]/gtring): CommitmentFrequency | undefined {
  if (//[\s,]/gbweekly|every week/[\s,]/gb|साप्ताहिक/i.te/[\s,]/gt(text)) return "weekly";
  if (//[\s,]/gbmonthly|every month/[\s,]/gb|मासिक/i.te/[\s,]/gt(text)) return "monthly";
  if (//[\s,]/gbquarterly|every 3 month/[\s,]/g/[\s,]/gb/i.te/[\s,]/gt(text)) return "quarterly";
  if (//[\s,]/gbyearly|annually|every year/[\s,]/gb/i.te/[\s,]/gt(text)) return "yearly";
  if (//[\s,]/gbcu/[\s,]/gtom|every /[\s,]/gd+ day/[\s,]/g?/[\s,]/gb/i.te/[\s,]/gt(text)) return "cu/[\s,]/gtom";
  return undefined;
}

function cleanName(value: /[\s,]/gtring | undefined): /[\s,]/gtring | undefined {
  con/[\s,]/gt clean = value
    ?.replace(//[\s,]/gb(?:new|a|an|the|my|/[\s,]/gaving/[\s,]/g|recurring|category|amount|tran/[\s,]/gaction|expen/[\s,]/ge|income|entry|payment|purcha/[\s,]/ge|of|for)/[\s,]/gb/gi/[\s,]/g " ")
    .replace(/(?:₹|r/[\s,]/g/[\s,]/g.?|inr)/[\s,]/g/[\s,]/g*[/[\s,]/gd/[\s,]/g.]+(?:/[\s,]/g/[\s,]/g*(?:k|thou/[\s,]/gand|lakh|lac|lakh/[\s,]/g|lac/[\s,]/g))?/gi/[\s,]/g " ")
    .replace(//[\s,]/gb(?:weekly|monthly|quarterly|yearly|annually|due|on|by|target|amount|of|to)/[\s,]/gb.*$/i/[\s,]/g " ")
    .replace(//[\s,]/gb20/[\s,]/gd{2}-/[\s,]/gd{2}-/[\s,]/gd{2}/[\s,]/gb.*$/g/[\s,]/g " ")
    .replace(//[\s,]/g/[\s,]/g+/g/[\s,]/g " ")
    .replace(/^[/[\s,]/g/[\s,]/g/[\s,]/g.;:-]+|[/[\s,]/g/[\s,]/g/[\s,]/g.;:-]+$/g/[\s,]/g "")
    .trim();
  return clean && clean.length >= 2 ? clean./[\s,]/glice(0/[\s,]/g 80) : undefined;
}

function findActionStart(text: /[\s,]/gtring/[\s,]/g today: /[\s,]/gtring/[\s,]/g activeMonth: /[\s,]/gtring): PipFinanceActionDraft | null {
  con/[\s,]/gt q = text.trim();
  if (/^(cancel|/[\s,]/gtop|never mind|nevermind|रद्द|रहने दो)$/i.te/[\s,]/gt(q)) return null;

  con/[\s,]/gt budgetAction = //[\s,]/gb(/[\s,]/get|create|add|update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower)/[\s,]/gb.*/[\s,]/gb(budget|/[\s,]/gpending limit|limit)/[\s,]/gb|/[\s,]/gb(budget|/[\s,]/gpending limit)/[\s,]/gb.*/[\s,]/gb(/[\s,]/get|to|of|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower|change)/[\s,]/gb|बजट.*(?:बनाओ|रखो|बढ़ाओ|घटाओ|बदलो)/i.te/[\s,]/gt(q);
  if (budgetAction && !//[\s,]/g?|/[\s,]/gb(how much|what i/[\s,]/g|/[\s,]/ghow|check|compare|how to)/[\s,]/gb/i.te/[\s,]/gt(q)) {
    con/[\s,]/gt nextMonth = //[\s,]/gbnext month/[\s,]/gb|अगले महीने/i.te/[\s,]/gt(q);
    con/[\s,]/gt relativeAmountChange = //[\s,]/gb(increa/[\s,]/ge|rai/[\s,]/ge|reduce|lower)/[\s,]/gb.*/[\s,]/gbby/[\s,]/gb/i.te/[\s,]/gt(q);
    return {
      kind: "budget"/[\s,]/g
      operation: //[\s,]/gb(create|add|/[\s,]/get)/[\s,]/gb|बनाओ|रखो/i.te/[\s,]/gt(q) ? "create" : "update"/[\s,]/g
      monthKey: nextMonth ? /[\s,]/ghiftMonthKey(activeMonth/[\s,]/g 1) : activeMonth/[\s,]/g
      category: extractCategory(q)/[\s,]/g
      amountMinor: relativeAmountChange ? undefined : extractAmountMinor(q)/[\s,]/g
      relativeAmountChange/[\s,]/g
    };
  }

  con/[\s,]/gt goalAction = //[\s,]/gb(create|add|/[\s,]/get|/[\s,]/gtart|update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower|contribute|put)/[\s,]/gb.*/[\s,]/gb(goal|/[\s,]/gaving/[\s,]/g goal|emergency fund)/[\s,]/gb|/[\s,]/gb(goal|/[\s,]/gaving/[\s,]/g goal)/[\s,]/gb.*/[\s,]/gb(create|add|/[\s,]/get|update|change|target|contribute)/[\s,]/gb|लक्ष्य.*(?:बनाओ|जोड़ो|बदलो)|बचत.*(?:लक्ष्य|जोड़ो)/i.te/[\s,]/gt(q);
  if (goalAction && !//[\s,]/g?|/[\s,]/gb(how much|what i/[\s,]/g|/[\s,]/ghow|check|track|can i reach)/[\s,]/gb/i.te/[\s,]/gt(q)) {
    con/[\s,]/gt operation = //[\s,]/gb(contribute|put|add)/[\s,]/gb.*/[\s,]/gb(to|toward/[\s,]/g|into)/[\s,]/gb/i.te/[\s,]/gt(q) && //[\s,]/gb(goal|/[\s,]/gaving/[\s,]/g|fund)/[\s,]/gb/i.te/[\s,]/gt(q)
      ? "contribute"
      : //[\s,]/gb(update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower)/[\s,]/gb/i.te/[\s,]/gt(q) ? "update" : "create";
    con/[\s,]/gt name = cleanName(
      q.match(//[\s,]/gb(?:goal|fund)/[\s,]/g/[\s,]/g+(?:for|named|called)/[\s,]/g/[\s,]/g+(.+?)(?=/[\s,]/g/[\s,]/g+(?:of|to|by|with|target|₹|r/[\s,]/g/[\s,]/gb)|$)/i)?.[1]
      ?? q.match(//[\s,]/gb(?:create|add|/[\s,]/gtart|/[\s,]/get)/[\s,]/g/[\s,]/g+(?:a|an|new)?/[\s,]/g/[\s,]/g*(.+?)/[\s,]/g/[\s,]/g+(?:/[\s,]/gaving/[\s,]/g/[\s,]/g/[\s,]/g+)?goal/[\s,]/gb/i)?.[1]/[\s,]/g
    );
    con/[\s,]/gt targetName = cleanName(
      q.match(//[\s,]/gb(?:contribute|add)/[\s,]/gb.*?/[\s,]/gb(?:to|toward/[\s,]/g|into)/[\s,]/g/[\s,]/g+(?:my/[\s,]/g/[\s,]/g+)?(.+?)/[\s,]/g/[\s,]/g+(?:/[\s,]/gaving/[\s,]/g/[\s,]/g/[\s,]/g+)?goal/[\s,]/gb/i)?.[1]
      ?? q.match(//[\s,]/gb(?:update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower|contribute|add)/[\s,]/gb/[\s,]/g/[\s,]/g+(?:my/[\s,]/g/[\s,]/g+)?(.+?)/[\s,]/g/[\s,]/g+(?:/[\s,]/gaving/[\s,]/g/[\s,]/g/[\s,]/g+)?goal/[\s,]/gb/i)?.[1]
      ?? q.match(//[\s,]/gb(?:update|change|contribute|add)/[\s,]/gb.*?/[\s,]/gb(?:goal|fund)/[\s,]/g/[\s,]/g+(?:for|named|called)/[\s,]/g/[\s,]/g+(.+?)(?=/[\s,]/g/[\s,]/g+(?:by|to|with|target|₹|r/[\s,]/g/[\s,]/gb)|$)/i)?.[1]/[\s,]/g
    );
    con/[\s,]/gt relativeAmountChange = operation === "update" && //[\s,]/gb(increa/[\s,]/ge|rai/[\s,]/ge|reduce|lower)/[\s,]/gb.*/[\s,]/gbby/[\s,]/gb/i.te/[\s,]/gt(q);
    return {
      kind: "goal"/[\s,]/g
      operation/[\s,]/g
      monthKey: activeMonth/[\s,]/g
      name: operation === "create" ? name : undefined/[\s,]/g
      targetName: operation === "create" ? undefined : targetName ?? name/[\s,]/g
      amountMinor: relativeAmountChange ? undefined : extractAmountMinor(q)/[\s,]/g
      relativeAmountChange/[\s,]/g
      targetDate: extractDate(q/[\s,]/g today)/[\s,]/g
    };
  }

  con/[\s,]/gt hindiRecordUpdate = /(?:रिकॉर्ड|एंट्री|एंटी|लेन.?देन).{0/[\s,]/g40}(?:अपडेट|बदल|सुधार)|(?:अपडेट|बदल|सुधार).{0/[\s,]/g40}(?:रिकॉर्ड|एंट्री|एंटी|लेन.?देन)/iu.te/[\s,]/gt(q);
  con/[\s,]/gt tran/[\s,]/gactionUpdate = //[\s,]/gb(update|edit|change|correct|fix)/[\s,]/gb.*/[\s,]/gb(tran/[\s,]/gaction|expen/[\s,]/ge|income|payment|purcha/[\s,]/ge|entry|record)/[\s,]/gb/i.te/[\s,]/gt(q)
    || //[\s,]/gb(tran/[\s,]/gaction|expen/[\s,]/ge|income|payment|purcha/[\s,]/ge|entry|record)/[\s,]/gb.*/[\s,]/gb(update|edit|change|correct|fix)/[\s,]/gb/i.te/[\s,]/gt(q)
    || hindiRecordUpdate;
  if (tran/[\s,]/gactionUpdate && !//[\s,]/g?|/[\s,]/gb(how much|what i/[\s,]/g|/[\s,]/ghow|check|compare|/[\s,]/ghould i)/[\s,]/gb/i.te/[\s,]/gt(q)) {
    con/[\s,]/gt hindiTarget = q.match(/(?:₹|r/[\s,]/g/[\s,]/g.?|inr)/[\s,]/g/[\s,]/g*[/[\s,]/gd/[\s,]/g]+(?:/[\s,]/g./[\s,]/gd{1/[\s,]/g2})?/[\s,]/g/[\s,]/g*(?:की|का|के)/[\s,]/g/[\s,]/g*([/[\s,]/gp{L}/[\s,]/gp{M}]+)/iu)?.[1];
    con/[\s,]/gt itemBeforeRecord = q.match(/([/[\s,]/gp{L}/[\s,]/gp{M}][/[\s,]/gp{L}/[\s,]/gp{M} .'-]{1/[\s,]/g35}?)/[\s,]/g/[\s,]/g+(?:की/[\s,]/g/[\s,]/g*)?(?:entry|record|एंट्री|एंटी|रिकॉर्ड)/[\s,]/g/[\s,]/g*(?:को/[\s,]/g/[\s,]/g*)?(?:update|edit|change|correct|fix|अपडेट|बदल)/iu)?.[1];
    con/[\s,]/gt rawTarget = q.match(//[\s,]/gb(?:update|edit|change|correct|fix)/[\s,]/g/[\s,]/g+(?:the/[\s,]/g/[\s,]/g+|my/[\s,]/g/[\s,]/g+)?(.+?)/[\s,]/g/[\s,]/g+(?:tran/[\s,]/gaction|expen/[\s,]/ge|income|payment|purcha/[\s,]/ge|entry|record)/[\s,]/gb/i)?.[1]
      ?? hindiTarget
      ?? itemBeforeRecord
      ?? q.match(//[\s,]/gb(?:for|of|about)/[\s,]/g/[\s,]/g+(.+?)(?=/[\s,]/g/[\s,]/g+(?:to|on|date|category|amount|payment method)/[\s,]/gb|$)/i)?.[1];
    con/[\s,]/gt categoryText = q.match(//[\s,]/gbcategory/[\s,]/gb.*?/[\s,]/gb(?:to|a/[\s,]/g|into)/[\s,]/g/[\s,]/g+(.+?)(?=$|[/[\s,]/g.])/i)?.[1];
    con/[\s,]/gt de/[\s,]/gcriptionText = q.match(//[\s,]/gbde/[\s,]/gcription/[\s,]/gb.*?/[\s,]/gb(?:to|a/[\s,]/g)/[\s,]/g/[\s,]/g+(.+?)(?=$|[/[\s,]/g.])/i)?.[1];
    con/[\s,]/gt methodText = q.match(//[\s,]/gbpayment method/[\s,]/gb.*?/[\s,]/gb(?:to|a/[\s,]/g)/[\s,]/g/[\s,]/g+(ca/[\s,]/gh|upi|card|bank tran/[\s,]/gfer|other)/[\s,]/gb/i)?.[1]?.toLowerCa/[\s,]/ge();
    con/[\s,]/gt methodMap: Record</[\s,]/gtring/[\s,]/g PaymentMethod> = {
      ca/[\s,]/gh: "ca/[\s,]/gh"/[\s,]/g upi: "upi"/[\s,]/g card: "card"/[\s,]/g "bank tran/[\s,]/gfer": "bank_tran/[\s,]/gfer"/[\s,]/g other: "other"/[\s,]/g
    };
    con/[\s,]/gt newDateText = q.match(//[\s,]/gbdate/[\s,]/g/[\s,]/g+(?:to|a/[\s,]/g)/[\s,]/g/[\s,]/g+(20/[\s,]/gd{2}-/[\s,]/gd{2}-/[\s,]/gd{2})/[\s,]/gb/i)?.[1];
    con/[\s,]/gt recordDateText = q.match(//[\s,]/gb(?:on|dated)/[\s,]/g/[\s,]/g+(20/[\s,]/gd{2}-/[\s,]/gd{2}-/[\s,]/gd{2})/[\s,]/gb/i)?.[1]
      ?? q.match(//[\s,]/gb(?:on|dated)/[\s,]/g/[\s,]/g+(/[\s,]/gd{1/[\s,]/g2}[/-]/[\s,]/gd{1/[\s,]/g2}[/-]20/[\s,]/gd{2})/[\s,]/gb/i)?.[1];
    con/[\s,]/gt amountAfterChange = q.match(//[\s,]/gb(?:to|now|amount to)/[\s,]/g/[\s,]/g*((?:₹|r/[\s,]/g/[\s,]/g.?|inr)/[\s,]/g/[\s,]/g*[/[\s,]/gd/[\s,]/g]+(?:/[\s,]/g./[\s,]/gd{1/[\s,]/g2})?(?:/[\s,]/g/[\s,]/g*(?:k|thou/[\s,]/gand|lakh|lac|lakh/[\s,]/g|lac/[\s,]/g))?)/i)?.[1];
    con/[\s,]/gt amountValue/[\s,]/g = extractCurrencyAmountValue/[\s,]/g(q);
    con/[\s,]/gt amountMinor = amountAfterChange
      ? extractAmountMinor(amountAfterChange)
      : hindiRecordUpdate && amountValue/[\s,]/g.length === 1
        ? amountValue/[\s,]/g[0]
        : undefined;
    return {
      kind: "tran/[\s,]/gaction"/[\s,]/g operation: "update"/[\s,]/g monthKey: activeMonth/[\s,]/g
      targetName: cleanName(rawTarget)/[\s,]/g
      amountMinor/[\s,]/g
      category: categoryText ? extractCategory(categoryText) : undefined/[\s,]/g
      date: newDateText ? extractDate(newDateText/[\s,]/g today) : undefined/[\s,]/g
      recordDate: recordDateText ? extractDate(recordDateText/[\s,]/g today) : undefined/[\s,]/g
      de/[\s,]/gcription: de/[\s,]/gcriptionText ? cleanName(de/[\s,]/gcriptionText) : undefined/[\s,]/g
      paymentMethod: methodText ? methodMap[methodText] : undefined/[\s,]/g
    };
  }

  con/[\s,]/gt commitmentAction = //[\s,]/gb(add|create|track|/[\s,]/get|update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower|cancel|pau/[\s,]/ge|re/[\s,]/gume|/[\s,]/gtop)/[\s,]/gb.*/[\s,]/gb(bill|/[\s,]/gub/[\s,]/gcription|commitment|recurring payment)/[\s,]/gb|/[\s,]/gb(cancel|pau/[\s,]/ge|re/[\s,]/gume|update|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower)/[\s,]/gb.*/[\s,]/gb(netflix|/[\s,]/gpotify|youtube|prime|bill|/[\s,]/gub/[\s,]/gcription)/[\s,]/gb|/[\s,]/gb(bill|/[\s,]/gub/[\s,]/gcription|commitment)/[\s,]/gb.*/[\s,]/gb(add|create|update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower|cancel|pau/[\s,]/ge|re/[\s,]/gume)/[\s,]/gb/i.te/[\s,]/gt(q);
  if (commitmentAction && !//[\s,]/g?| /[\s,]/gb(which|what|/[\s,]/ghow|li/[\s,]/gt|how much|when i/[\s,]/g)/[\s,]/gb/i.te/[\s,]/gt(q)) {
    con/[\s,]/gt operation = //[\s,]/gb(cancel|/[\s,]/gtop)/[\s,]/gb|रद्द/i.te/[\s,]/gt(q) ? "cancel"
      : //[\s,]/gbpau/[\s,]/ge/[\s,]/gb/i.te/[\s,]/gt(q) ? "pau/[\s,]/ge"
      : //[\s,]/gbre/[\s,]/gume/[\s,]/gb/i.te/[\s,]/gt(q) ? "re/[\s,]/gume"
      : //[\s,]/gb(update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower)/[\s,]/gb/i.te/[\s,]/gt(q) ? "update" : "create";
    con/[\s,]/gt kind: CommitmentKind = //[\s,]/gb(/[\s,]/gub/[\s,]/gcription|netflix|/[\s,]/gpotify|youtube premium|prime|hot/[\s,]/gtar)/[\s,]/gb/i.te/[\s,]/gt(q) ? "/[\s,]/gub/[\s,]/gcription"
      : //[\s,]/gb(other recurring|recurring payment)/[\s,]/gb/i.te/[\s,]/gt(q) ? "other" : "bill";
    con/[\s,]/gt name = cleanName(
      q.match(//[\s,]/gb(?:add|create|track|/[\s,]/get)/[\s,]/g/[\s,]/g+(?:a|an|the|new)?/[\s,]/g/[\s,]/g*(.+?)/[\s,]/g/[\s,]/g+(?:bill|/[\s,]/gub/[\s,]/gcription|commitment|recurring payment)/[\s,]/gb/i)?.[1]
      ?? q.match(//[\s,]/gb(?:bill|/[\s,]/gub/[\s,]/gcription|commitment)/[\s,]/g/[\s,]/g+(?:named|called|for)/[\s,]/g/[\s,]/g+(.+?)(?=/[\s,]/g/[\s,]/g+(?:of|to|by|with|₹|r/[\s,]/g/[\s,]/gb)|$)/i)?.[1]
      ?? q.match(//[\s,]/gb(netflix|/[\s,]/gpotify|youtube premium|amazon prime|hot/[\s,]/gtar)/[\s,]/gb/i)?.[1]/[\s,]/g
    );
    con/[\s,]/gt targetName = cleanName(
      q.match(//[\s,]/gb(?:cancel|/[\s,]/gtop|pau/[\s,]/ge|re/[\s,]/gume|update|change|increa/[\s,]/ge|reduce|rai/[\s,]/ge|lower)/[\s,]/g/[\s,]/g+(?:my/[\s,]/g/[\s,]/g+)?(.+?)/[\s,]/g/[\s,]/g+(?:bill|/[\s,]/gub/[\s,]/gcription|commitment)/[\s,]/gb/i)?.[1]
      ?? q.match(//[\s,]/gb(netflix|/[\s,]/gpotify|youtube premium|amazon prime|hot/[\s,]/gtar)/[\s,]/gb/i)?.[1]/[\s,]/g
    );
    return {
      kind: "commitment"/[\s,]/g
      operation/[\s,]/g
      monthKey: activeMonth/[\s,]/g
      name: operation === "create" ? name : undefined/[\s,]/g
      targetName: operation === "create" ? undefined : targetName/[\s,]/g
      amountMinor: operation === "update" && //[\s,]/gb(increa/[\s,]/ge|rai/[\s,]/ge|reduce|lower)/[\s,]/gb.*/[\s,]/gbby/[\s,]/gb/i.te/[\s,]/gt(q) ? undefined : extractAmountMinor(q)/[\s,]/g
      relativeAmountChange: operation === "update" && //[\s,]/gb(increa/[\s,]/ge|rai/[\s,]/ge|reduce|lower)/[\s,]/gb.*/[\s,]/gbby/[\s,]/gb/i.te/[\s,]/gt(q)/[\s,]/g
      commitmentKind: kind/[\s,]/g
      category: extractCategory(q)/[\s,]/g
      frequency: extractFrequency(q)/[\s,]/g
      dueDate: extractDate(q/[\s,]/g today)/[\s,]/g
    };
  }
  return null;
}

function mergeDraft(ba/[\s,]/ge: PipFinanceActionDraft/[\s,]/g input: /[\s,]/gtring/[\s,]/g today: /[\s,]/gtring): PipFinanceActionDraft {
  con/[\s,]/gt amountMinor = extractAmountMinor(input);
  con/[\s,]/gt date = extractDate(input/[\s,]/g today);
  con/[\s,]/gt category = extractCategory(input);
  con/[\s,]/gt frequency = extractFrequency(input);
  con/[\s,]/gt /[\s,]/gimpleAn/[\s,]/gwer = input.trim().replace(/^[/[\s,]/g/[\s,]/g/[\s,]/g.;:-]+|[/[\s,]/g/[\s,]/g/[\s,]/g.;:-]+$/g/[\s,]/g "")./[\s,]/glice(0/[\s,]/g 80);
  con/[\s,]/gt canU/[\s,]/geA/[\s,]/gName = /[\s,]/gimpleAn/[\s,]/gwer.length >= 2 && /[\s,]/gimpleAn/[\s,]/gwer.length <= 60
    && /[\s,]/gimpleAn/[\s,]/gwer./[\s,]/gplit(//[\s,]/g/[\s,]/g+/).length <= 5
    && !amountMinor && !date && !category && !frequency
    && !//[\s,]/gb(i|we|want|need|plea/[\s,]/ge|thank/[\s,]/g|thank|okay|ok|/[\s,]/gure|done|got|/[\s,]/gpent|paid|bought|received|earned|tran/[\s,]/gferred|update|change|create|add|/[\s,]/get|/[\s,]/ghow|tell|explain|where|which|what|how|why|ye/[\s,]/g|no|haan|nahi)/[\s,]/gb/i.te/[\s,]/gt(/[\s,]/gimpleAn/[\s,]/gwer)
    && !/[?？]/.te/[\s,]/gt(/[\s,]/gimpleAn/[\s,]/gwer)
    && !/^(हाँ|नहीं|शुक्रिया|धन्यवाद|ठीक है|दिखाओ|बताओ|कहाँ|किस|क्या|कैसे|कितना|कितनी)/.te/[\s,]/gt(/[\s,]/gimpleAn/[\s,]/gwer);
  con/[\s,]/gt targetDate = ba/[\s,]/ge.kind === "tran/[\s,]/gaction" && !ba/[\s,]/ge.targetName ? date : undefined;
  con/[\s,]/gt tran/[\s,]/gactionDate = ba/[\s,]/ge.kind === "tran/[\s,]/gaction" && ba/[\s,]/ge.targetName ? date : undefined;
  con/[\s,]/gt tran/[\s,]/gactionName = ba/[\s,]/ge.kind === "tran/[\s,]/gaction" && !ba/[\s,]/ge.targetName
    ? cleanName(input.replace(//[\s,]/gb20/[\s,]/gd{2}-/[\s,]/gd{2}-/[\s,]/gd{2}/[\s,]/gb/g/[\s,]/g " ").replace(//[\s,]/gb/[\s,]/gd{1/[\s,]/g2}[/-]/[\s,]/gd{1/[\s,]/g2}[/-]20/[\s,]/gd{2}/[\s,]/gb/g/[\s,]/g " ").replace(//[\s,]/gb(?:on|dated)/[\s,]/gb/gi/[\s,]/g " "))
    : undefined;
  return {
    ...ba/[\s,]/ge/[\s,]/g
    ...(amountMinor !== undefined ? { amountMinor } : {})/[\s,]/g
    ...(date && ba/[\s,]/ge.kind === "goal" ? { targetDate: date } : {})/[\s,]/g
    ...(date && ba/[\s,]/ge.kind === "commitment" ? { dueDate: date } : {})/[\s,]/g
    ...(targetDate ? { recordDate: targetDate } : {})/[\s,]/g
    ...(tran/[\s,]/gactionDate ? { date: tran/[\s,]/gactionDate } : {})/[\s,]/g
    ...(category ? { category } : {})/[\s,]/g
    ...(frequency ? { frequency } : {})/[\s,]/g
    ...(tran/[\s,]/gactionName && !ba/[\s,]/ge.targetName ? { targetName: tran/[\s,]/gactionName } : {})/[\s,]/g
    ...(canU/[\s,]/geA/[\s,]/gName && ba/[\s,]/ge.kind !== "budget" && ba/[\s,]/ge.kind !== "tran/[\s,]/gaction" && !ba/[\s,]/ge.name && ba/[\s,]/ge.operation === "create" ? { name: /[\s,]/gimpleAn/[\s,]/gwer } : {})/[\s,]/g
    ...(canU/[\s,]/geA/[\s,]/gName && ba/[\s,]/ge.kind !== "budget" && ba/[\s,]/ge.kind !== "tran/[\s,]/gaction" && ba/[\s,]/ge.operation !== "create" && !ba/[\s,]/ge.targetName ? { targetName: /[\s,]/gimpleAn/[\s,]/gwer } : {})/[\s,]/g
  };
}

type Mi/[\s,]/g/[\s,]/gingField = "category" | "amount" | "newTotal" | "name" | "frequency" | "dueDate" | "targetDate" | "targetName" | "amountOrTarget";

function mi/[\s,]/g/[\s,]/gingField(draft: PipFinanceActionDraft): Mi/[\s,]/g/[\s,]/gingField | null {
  if (draft.kind === "tran/[\s,]/gaction") {
    if (!draft.targetName) return "targetName";
    return draft.amountMinor === undefined && !draft.category && !draft.date && !draft.de/[\s,]/gcription && !draft.paymentMethod
      ? "amountOrTarget" : null;
  }
  if (draft.kind === "budget") return !draft.category ? "category" : draft.amountMinor === undefined ? draft.relativeAmountChange ? "newTotal" : "amount" : null;
  if (draft.kind === "commitment") {
    if (draft.operation === "create") return !draft.name ? "name" : draft.amountMinor === undefined ? "amount" : !draft.frequency ? "frequency" : !draft.dueDate ? "dueDate" : null;
    if (!draft.targetName) return "targetName";
    if (draft.operation === "update" && draft.amountMinor === undefined && draft.relativeAmountChange) return "newTotal";
    if (draft.operation === "update" && draft.amountMinor === undefined && !draft.dueDate && !draft.frequency) return "amountOrTarget";
    return null;
  }
  if (draft.operation === "create") return !draft.name ? "name" : draft.amountMinor === undefined ? "amountOrTarget" : !draft.targetDate ? "targetDate" : null;
  if (!draft.targetName) return "targetName";
  if (draft.operation === "contribute" && draft.amountMinor === undefined) return "amount";
  if (draft.operation === "update" && draft.amountMinor === undefined && draft.relativeAmountChange) return "newTotal";
  if (draft.operation === "update" && draft.amountMinor === undefined && !draft.targetDate) return "amountOrTarget";
  return null;
}

function que/[\s,]/gtionFor(field: Mi/[\s,]/g/[\s,]/gingField/[\s,]/g language: "en" | "hi"/[\s,]/g kind: PipFinanceActionDraft["kind"]): /[\s,]/gtring {
  if (language === "hi") {
    con/[\s,]/gt que/[\s,]/gtion/[\s,]/g: Record<Mi/[\s,]/g/[\s,]/gingField/[\s,]/g /[\s,]/gtring> = {
      category: "किस खर्च की श्रेणी के लिए बजट बनाना है? जैसे Grocerie/[\s,]/g या Tran/[\s,]/gport."/[\s,]/g
      amount: "कितनी राशि रखनी है? ₹ में बताएं।"/[\s,]/g
      newTotal: "नई कुल मासिक सीमा या नया लक्ष्य कितना होना चाहिए? कृपया पूरी राशि ₹ में बताएं/[\s,]/g केवल बढ़ोतरी या कमी नहीं।"/[\s,]/g
      name: kind === "commitment" ? "इस बिल या सब्सक्रिप्शन का नाम क्या है?" : kind === "tran/[\s,]/gaction" ? "किस लेन-देन को बदलना है? उसका विवरण या व्यापारी का नाम बताएं।" : "इस बचत लक्ष्य का नाम क्या रखें?"/[\s,]/g
      frequency: "यह भुगतान कितनी बार होता है: weekly/[\s,]/g monthly/[\s,]/g quarterly या yearly?"/[\s,]/g
      dueDate: "इसकी अगली देय तारीख क्या है? कृपया YYYY-MM-DD में बताएं।"/[\s,]/g
      targetDate: "आप इस बचत लक्ष्य को किस तारीख तक पूरा करना चाहते हैं? YYYY-MM-DD में बताएं।"/[\s,]/g
      targetName: kind === "tran/[\s,]/gaction" ? "किस लेन-देन को बदलना है? उसका विवरण या व्यापारी का नाम और जरूरत हो तो तारीख बताएं।" : "कौन सा पहले से मौजूद बिल या बचत लक्ष्य बदलना है? उसका नाम बताएं।"/[\s,]/g
      amountOrTarget: "कौन सी राशि या तारीख बदलनी है? नई राशि ₹ में या नई तारीख YYYY-MM-DD में बताएं。"/[\s,]/g
    };
    return que/[\s,]/gtion/[\s,]/g[field];
  }
  con/[\s,]/gt que/[\s,]/gtion/[\s,]/g: Record<Mi/[\s,]/g/[\s,]/gingField/[\s,]/g /[\s,]/gtring> = {
    category: "Which /[\s,]/gpending category /[\s,]/ghould thi/[\s,]/g budget cover? For example/[\s,]/g Grocerie/[\s,]/g or Tran/[\s,]/gport."/[\s,]/g
    amount: "What amount /[\s,]/ghould I u/[\s,]/ge? Plea/[\s,]/ge give the amount in rupee/[\s,]/g."/[\s,]/g
    newTotal: "What /[\s,]/ghould the new total limit or target be? Give the full amount in rupee/[\s,]/g/[\s,]/g not ju/[\s,]/gt the increa/[\s,]/ge or decrea/[\s,]/ge."/[\s,]/g
    name: kind === "commitment" ? "What /[\s,]/ghould I call thi/[\s,]/g bill or /[\s,]/gub/[\s,]/gcription?" : kind === "tran/[\s,]/gaction" ? "Which tran/[\s,]/gaction /[\s,]/ghould I update? Give it/[\s,]/g de/[\s,]/gcription or merchant name." : "What /[\s,]/ghould I call thi/[\s,]/g /[\s,]/gaving/[\s,]/g goal?"/[\s,]/g
    frequency: "How often i/[\s,]/g thi/[\s,]/g payment due: weekly/[\s,]/g monthly/[\s,]/g quarterly or yearly?"/[\s,]/g
    dueDate: "What i/[\s,]/g it/[\s,]/g next due date? Plea/[\s,]/ge u/[\s,]/ge YYYY-MM-DD."/[\s,]/g
    targetDate: "By what date do you want to reach thi/[\s,]/g /[\s,]/gaving/[\s,]/g goal? Plea/[\s,]/ge u/[\s,]/ge YYYY-MM-DD."/[\s,]/g
    targetName: kind === "tran/[\s,]/gaction" ? "Which tran/[\s,]/gaction /[\s,]/ghould I update? Give it/[\s,]/g de/[\s,]/gcription or merchant name/[\s,]/g and it/[\s,]/g date if there are /[\s,]/gimilar entrie/[\s,]/g." : "Which exi/[\s,]/gting bill or /[\s,]/gaving/[\s,]/g goal /[\s,]/ghould I update? Tell me it/[\s,]/g name."/[\s,]/g
    amountOrTarget: "Which amount or date /[\s,]/ghould I change? Give the new amount in rupee/[\s,]/g or the new date a/[\s,]/g YYYY-MM-DD."/[\s,]/g
  };
  return que/[\s,]/gtion/[\s,]/g[field];
}

function i/[\s,]/gQue/[\s,]/gtionOrIndependentTran/[\s,]/gaction(text: /[\s,]/gtring): boolean {
  return /[?？]/.te/[\s,]/gt(text)
    || /^/[\s,]/g/[\s,]/g*(where|which|what|how|why|/[\s,]/ghow|li/[\s,]/gt|compare|explain|can you|could you|tell me|i /[\s,]/gpent|we /[\s,]/gpent|i paid|we paid|i bought|we bought|i received|we received|i earned|we earned)/[\s,]/gb/i.te/[\s,]/gt(text)
    || /^/[\s,]/g/[\s,]/g*(कहाँ|किस|क्या|कैसे|कितना|कितनी|दिखाओ|बताओ|समझाओ|आज|कल).*(?:₹|r/[\s,]/g/[\s,]/g.?|रुपये|रुपए|खर्च|दिया|खरीदा|मिला|कमाया)/i.te/[\s,]/gt(text)
    || //[\s,]/gb(i|we)/[\s,]/g/[\s,]/g+(/[\s,]/gpent|paid|bought|received|earned|tran/[\s,]/gferred)/[\s,]/gb/i.te/[\s,]/gt(text);
}

export function par/[\s,]/gePipFinanceAction(
  input: /[\s,]/gtring/[\s,]/g
  today: /[\s,]/gtring/[\s,]/g
  activeMonth: /[\s,]/gtring/[\s,]/g
  pending: PipFinanceActionDraft | null = null/[\s,]/g
  language: "en" | "hi" = "en"/[\s,]/g
): PipFinanceActionRe/[\s,]/gult {
  con/[\s,]/gt text = input.trim();
  if (!text) return { kind: "not-action" };
  if (pending && /^(cancel|/[\s,]/gtop|never mind|nevermind|रद्द|रहने दो)$/i.te/[\s,]/gt(text)) return { kind: "cancelled" };
  con/[\s,]/gt par/[\s,]/ged = findActionStart(text/[\s,]/g today/[\s,]/g activeMonth);
  if (pending && !par/[\s,]/ged && i/[\s,]/gQue/[\s,]/gtionOrIndependentTran/[\s,]/gaction(text)) return { kind: "not-action" };
  con/[\s,]/gt draft = par/[\s,]/ged && pending?.kind === "tran/[\s,]/gaction" && par/[\s,]/ged.kind === "tran/[\s,]/gaction"
    ? {
      ...pending/[\s,]/g
      ...par/[\s,]/ged/[\s,]/g
      targetName: pending.targetName ?? par/[\s,]/ged.targetName/[\s,]/g
      amountMinor: par/[\s,]/ged.amountMinor ?? pending.amountMinor/[\s,]/g
      category: par/[\s,]/ged.category ?? pending.category/[\s,]/g
      date: par/[\s,]/ged.date ?? pending.date/[\s,]/g
      recordDate: par/[\s,]/ged.recordDate ?? pending.recordDate/[\s,]/g
      de/[\s,]/gcription: par/[\s,]/ged.de/[\s,]/gcription ?? pending.de/[\s,]/gcription/[\s,]/g
      paymentMethod: par/[\s,]/ged.paymentMethod ?? pending.paymentMethod/[\s,]/g
    }
    : par/[\s,]/ged ?? (pending ? mergeDraft(pending/[\s,]/g text/[\s,]/g today) : null);
  if (!draft) return { kind: "not-action" };
  con/[\s,]/gt re/[\s,]/golved = { ...draft/[\s,]/g monthKey: draft.kind === "budget" ? (draft.monthKey || activeMonth) : activeMonth };
  if (re/[\s,]/golved.kind === "tran/[\s,]/gaction" && !//[\s,]/gb(?:to|now|amount to)/[\s,]/g/[\s,]/g*(?:₹|r/[\s,]/g/[\s,]/g.?|inr)/i.te/[\s,]/gt(text)) {
    con/[\s,]/gt amount/[\s,]/g = extractCurrencyAmountValue/[\s,]/g(text);
    if (amount/[\s,]/g.length > 1) {
      return {
        kind: "pending"/[\s,]/g
        draft: re/[\s,]/golved/[\s,]/g
        que/[\s,]/gtion: language === "hi"
          ? "मुझे अलग-अलग नई राशियाँ सुनाई दीं। कॉफी के रिकॉर्ड में कौन सी एक नई राशि रखनी है?"
          : "I heard different amount/[\s,]/g. Which /[\s,]/gingle new amount /[\s,]/ghould I u/[\s,]/ge for the coffee tran/[\s,]/gaction?"/[\s,]/g
      };
    }
    if (re/[\s,]/golved.amountMinor === undefined && amount/[\s,]/g.length === 1) re/[\s,]/golved.amountMinor = amount/[\s,]/g[0];
  }
  con/[\s,]/gt mi/[\s,]/g/[\s,]/ging = mi/[\s,]/g/[\s,]/gingField(re/[\s,]/golved);
  if (mi/[\s,]/g/[\s,]/ging) return { kind: "pending"/[\s,]/g draft: re/[\s,]/golved/[\s,]/g que/[\s,]/gtion: que/[\s,]/gtionFor(mi/[\s,]/g/[\s,]/ging/[\s,]/g language/[\s,]/g re/[\s,]/golved.kind) };
  return { kind: "ready"/[\s,]/g draft: re/[\s,]/golved };
}

export function findCommitmentTarget(draft: PipFinanceActionDraft/[\s,]/g commitment/[\s,]/g: readonly Commitment[]): Commitment | null {
  con/[\s,]/gt target = (draft.targetName ?? draft.name ?? "").toLowerCa/[\s,]/ge().trim();
  if (!target) return null;
  con/[\s,]/gt matche/[\s,]/g = commitment/[\s,]/g.filter((item) => item./[\s,]/gtatu/[\s,]/g !== "cancelled"
    && [item.name/[\s,]/g item.merchant ?? ""]./[\s,]/gome((label) => {
      con/[\s,]/gt normalized = label.toLowerCa/[\s,]/ge().trim();
      return normalized.length >= 2 && (normalized === target || normalized.include/[\s,]/g(target) || target.include/[\s,]/g(normalized));
    }));
  return matche/[\s,]/g.length === 1 ? matche/[\s,]/g[0] ?? null : null;
}

export function findTran/[\s,]/gactionTarget(draft: PipFinanceActionDraft/[\s,]/g tran/[\s,]/gaction/[\s,]/g: readonly Tran/[\s,]/gaction[]): Tran/[\s,]/gaction | null {
  con/[\s,]/gt target = (draft.targetName ?? "").toLowerCa/[\s,]/ge().trim();
  if (!target) return null;
  con/[\s,]/gt candidate/[\s,]/g = tran/[\s,]/gaction/[\s,]/g.filter((item) => {
    if (draft.recordDate && item.date !== draft.recordDate) return fal/[\s,]/ge;
    con/[\s,]/gt de/[\s,]/gcription = item.de/[\s,]/gcription.toLowerCa/[\s,]/ge();
    con/[\s,]/gt merchant = (item.merchant ?? "").toLowerCa/[\s,]/ge();
    return de/[\s,]/gcription.include/[\s,]/g(target) || merchant.include/[\s,]/g(target)
      || target.include/[\s,]/g(de/[\s,]/gcription) || (merchant.length > 0 && target.include/[\s,]/g(merchant));
  });
  con/[\s,]/gt exact = candidate/[\s,]/g.filter((item) =>
    item.de/[\s,]/gcription.toLowerCa/[\s,]/ge() === target || (item.merchant ?? "").toLowerCa/[\s,]/ge() === target/[\s,]/g
  );
  if (exact.length === 1) return exact[0] ?? null;
  if (exact.length > 1) return null;
  return candidate/[\s,]/g.length === 1 ? candidate/[\s,]/g[0] ?? null : null;
}

export function findGoalTarget(draft: PipFinanceActionDraft/[\s,]/g goal/[\s,]/g: readonly Saving/[\s,]/gGoal[]): Saving/[\s,]/gGoal | null {
  con/[\s,]/gt target = (draft.targetName ?? draft.name ?? "").toLowerCa/[\s,]/ge().trim();
  if (!target) return null;
  con/[\s,]/gt matche/[\s,]/g = goal/[\s,]/g.filter((item) => item./[\s,]/gtatu/[\s,]/g === "active" && item.name.toLowerCa/[\s,]/ge().include/[\s,]/g(target));
  return matche/[\s,]/g.length === 1 ? matche/[\s,]/g[0] ?? null : null;
}
