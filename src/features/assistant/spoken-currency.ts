const EN_SMALL = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"] as const;
const EN_TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"] as const;
const HI_NUMBERS = ["शून्य","एक","दो","तीन","चार","पाँच","छह","सात","आठ","नौ","दस","ग्यारह","बारह","तेरह","चौदह","पंद्रह","सोलह","सत्रह","अठारह","उन्नीस","बीस","इक्कीस","बाईस","तेईस","चौबीस","पच्चीस","छब्बीस","सत्ताईस","अट्ठाईस","उनतीस","तीस","इकतीस","बत्तीस","तैंतीस","चौंतीस","पैंतीस","छत्तीस","सैंतीस","अड़तीस","उनतालीस","चालीस","इकतालीस","बयालीस","तैंतालीस","चवालीस","पैंतालीस","छियालीस","सैंतालीस","अड़तालीस","उनचास","पचास","इक्यावन","बावन","तिरपन","चौवन","पचपन","छप्पन","सत्तावन","अट्ठावन","उनसठ","साठ","इकसठ","बासठ","तिरसठ","चौंसठ","पैंसठ","छियासठ","सड़सठ","अड़सठ","उनहत्तर","सत्तर","इकहत्तर","बहत्तर","तिहत्तर","चौहत्तर","पचहत्तर","छिहत्तर","सतहत्तर","अठहत्तर","उन्नासी","अस्सी","इक्यासी","बयासी","तिरासी","चौरासी","पचासी","छियासी","सतासी","अठासी","नवासी","नब्बे","इक्यानवे","बानवे","तिरानवे","चौरानवे","पंचानवे","छियानवे","सत्तानवे","अट्ठानवे","निन्यानवे"] as const;

function englishUnderHundred(value: number): string {
  if (value < 20) return EN_SMALL[value] ?? String(value);
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return (EN_TENS[tens] ?? String(value)) + (ones ? "-" + EN_SMALL[ones] : "");
}

function englishNumber(value: number): string {
  if (value < 100) return englishUnderHundred(value);
  if (value < 1_000) return englishUnderHundred(Math.floor(value / 100)) + " hundred" + (value % 100 ? " " + englishNumber(value % 100) : "");
  const units: Array<[number, string]> = [[10_000_000,"crore"],[100_000,"lakh"],[1_000,"thousand"]];
  for (const [size, label] of units) {
    if (value >= size) {
      const group = Math.floor(value / size);
      const rest = value % size;
      return englishNumber(group) + " " + label + (rest ? " " + englishNumber(rest) : "");
    }
  }
  return String(value);
}

function hindiBelowThousand(value: number): string {
  if (value < 100) return HI_NUMBERS[value] ?? String(value);
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  return (HI_NUMBERS[hundreds] ?? String(hundreds)) + " सौ" + (rest ? " " + hindiBelowThousand(rest) : "");
}

function hindiNumber(value: number): string {
  if (value < 1_000) return hindiBelowThousand(value);
  const units: Array<[number, string]> = [[10_000_000,"करोड़"],[100_000,"लाख"],[1_000,"हज़ार"]];
  for (const [size, label] of units) {
    if (value >= size) {
      const group = Math.floor(value / size);
      const rest = value % size;
      return hindiNumber(group) + " " + label + (rest ? " " + hindiNumber(rest) : "");
    }
  }
  return String(value);
}

function amountToWords(raw: string, language: "en" | "hi", sign: string): string {
  const [wholePart = "0", fractionPart = ""] = raw.split(".");
  const rupees = Number(wholePart.replace(/,/g, ""));
  const paise = Number((fractionPart + "00").slice(0, 2));
  if (!Number.isSafeInteger(rupees) || rupees < 0 || !Number.isSafeInteger(paise)) return sign + raw + (language === "hi" ? " रुपये" : " rupees");

  const parts: string[] = [];
  if (rupees > 0 || paise === 0) {
    const words = language === "hi" ? hindiNumber(rupees) : englishNumber(rupees);
    const unit = language === "hi" ? (rupees === 1 ? "रुपया" : "रुपये") : (rupees === 1 ? "rupee" : "rupees");
    parts.push(words + " " + unit);
  }
  if (paise > 0) {
    const words = language === "hi" ? hindiNumber(paise) : englishNumber(paise);
    const unit = language === "hi" ? (paise === 1 ? "पैसा" : "पैसे") : (paise === 1 ? "paisa" : "paise");
    parts.push(words + " " + unit);
  }
  return sign + parts.join(language === "hi" ? " और " : " and ");
}

/** Converts visible INR currency values into natural Indian-number words for speech only. */
export function formatRupeeAmountsForSpeech(input: string, language: "en" | "hi"): string {
  return input.replace(/([+-]?)₹\s*(\d[\d,]*(?:\.\d{1,2})?)/g, (_match, sign: string, amount: string) => {
    return amountToWords(amount, language, sign === "-" ? (language === "hi" ? "माइनस " : "minus ") : sign === "+" ? (language === "hi" ? "प्लस " : "plus ") : "");
  });
}
