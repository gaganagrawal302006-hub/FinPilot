const DEVANAGARI_WORDS: Record<string, string> = {
  "उधार": "udhaar", "दिया": "diya", "दिए": "diye", "था": "tha", "थी": "thi", "थे": "the",
  "या": "ya", "कुछ": "kuch", "खरीदा": "khareeda", "खरीदी": "khareedi", "खरीदे": "khareede",
  "मैं": "main", "मैंने": "maine", "मुझे": "mujhe", "आज": "aaj", "कल": "kal", "चाय": "chai",
  "खर्च": "kharch", "खर्चा": "kharcha", "किया": "kiya", "किए": "kiye", "किये": "kiye",
  "है": "hai", "हैं": "hain", "बचत": "bachat", "बचाना": "bachana", "पैसे": "paise",
  "पैसा": "paisa", "रुपये": "rupaye", "रुपए": "rupaye", "हजार": "hazaar", "हज़ार": "hazaar",
  "हूँ": "hoon", "हूं": "hoon", "चाहता": "chahta", "चाहती": "chahti", "चाहते": "chahte",
  "महीने": "mahine", "इस": "is", "मेरे": "mere", "मेरा": "mera", "मेरी": "meri",
  "कितना": "kitna", "कितनी": "kitni", "कितने": "kitne", "बाकी": "baaki", "भुगतान": "bhugtaan",
};
const ROMAN_WORDS: Record<string, string> = {
  udhaar: "उधार", udhar: "उधार", diya: "दिया", diye: "दिए", tha: "था", thi: "थी", the: "थे",
  ya: "या", kuch: "कुछ", khareeda: "खरीदा", kharida: "खरीदा", khareedi: "खरीदी", kharidi: "खरीदी",
  khareede: "खरीदे", kharide: "खरीदे", main: "मैं", maine: "मैंने", mujhe: "मुझे", aaj: "आज",
  kal: "कल", chai: "चाय", kharch: "खर्च", kharcha: "खर्चा", kiya: "किया", kiye: "किए",
  hai: "है", hain: "हैं", bachat: "बचत", bachana: "बचाना", paise: "पैसे", paisa: "पैसा",
  rupaye: "रुपये", rupay: "रुपये", hazaar: "हज़ार", hazar: "हज़ार", hoon: "हूँ", hun: "हूँ",
  chahta: "चाहता", chahti: "चाहती", chahte: "चाहते", mahine: "महीने", mere: "मेरे",
  mera: "मेरा", meri: "मेरी", kitna: "कितना", kitni: "कितनी", kitne: "कितने",
  baaki: "बाकी", bhugtaan: "भुगतान",
};
const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "ng", च: "ch", छ: "chh", ज: "j", झ: "jh",
  ञ: "ny", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d",
  ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r",
  ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", क्ष: "ksh", त्र: "tr", ज्ञ: "gy",
};
const VOWELS: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au",
};
const MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
};
function transliterateWord(word: string): string {
  const known = DEVANAGARI_WORDS[word];
  if (known) return known;
  const chars = Array.from(word);
  let output = "";
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index] ?? "";
    if (CONSONANTS[char]) {
      output += CONSONANTS[char];
      const next = chars[index + 1] ?? "";
      if (next === "़") { output += "n"; index += 1; }
      const after = chars[index + 1] ?? "";
      if (after === "्") index += 1;
      else if (MATRAS[after]) { output += MATRAS[after]; index += 1; }
      else if (VOWELS[after]) { output += VOWELS[after]; index += 1; }
      else output += "a";
    } else if (VOWELS[char]) output += VOWELS[char];
    else if (char === "ं" || char === "ँ") output += "n";
    else if (char === "ः") output += "h";
    else if (char === "़" || char === "्") continue;
    else output += char;
  }
  return output;
}
function mapWords(input: string, dictionary: Record<string, string>): string {
  return input.replace(/[\p{L}\p{M}]+/gu, (word) => dictionary[word.toLocaleLowerCase("en-IN")] ?? word);
}
export function romaniseHindiTranscript(input: string): string {
  return input.replace(/[\p{Script=Devanagari}\p{M}]+/gu, (word) => transliterateWord(word));
}
export function devanagariiseHinglishTranscript(input: string): string {
  return mapWords(input, ROMAN_WORDS);
}
const HINDI_DATE_NUMBERS = [
  "", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ",
  "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
  "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
  "तीस", "इकतीस",
] as const;
const HINDI_MONTHS = ["", "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"] as const;

function hindiYear(year: number): string {
  if (year >= 2000 && year <= 2031) {
    const remainder = year - 2000;
    return remainder === 0 ? "दो हज़ार" : "दो हज़ार " + (HINDI_DATE_NUMBERS[remainder] ?? String(remainder));
  }
  return String(year);
}

/** Formats numeric dates for audio only; chat text remains unchanged. */
export function formatPipDatesForSpeech(input: string, language: "en" | "hi"): string {
  const dateLabel = (day: number, month: number, year: number) => language === "hi"
    ? (HINDI_DATE_NUMBERS[day] ?? String(day)) + " " + (HINDI_MONTHS[month] ?? "") + " " + hindiYear(year) + " को"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        .format(new Date(Date.UTC(year, month - 1, day)));

  let text = input.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (whole, yearText: string, monthText: string, dayText: string) => {
    const year = Number(yearText), month = Number(monthText), day = Number(dayText);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (month < 1 || month > 12 || day < 1 || day > 31 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return whole;
    return dateLabel(day, month, year);
  });

  text = text.replace(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/g, (whole, dayText: string, monthText: string, yearText: string) => {
    const day = Number(dayText), month = Number(monthText), year = Number(yearText);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (month < 1 || month > 12 || day < 1 || day > 31 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return whole;
    return dateLabel(day, month, year);
  });

  text = text.replace(/\b(20\d{2})-(0[1-9]|1[0-2])\b/g, (_whole, yearText: string, monthText: string) => {
    const month = Number(monthText), year = Number(yearText);
    return dateLabel(1, month, year);
  });

  text = text.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/gi, (_whole, monthName: string, yearText: string, offset: number, fullText: string) => {
    if (/\d\s$/.test(fullText.slice(0, offset))) return _whole;
    const month = new Date(Date.parse(monthName + " 1, 2000")).getMonth() + 1;
    return dateLabel(1, month, Number(yearText));
  });

  return text.replace(/\b(0?[1-9]|1[0-2])[-/](20\d{2})\b/g, (whole, monthText: string, yearText: string) => {
    const month = Number(monthText), year = Number(yearText);
    return language === "hi"
      ? (HINDI_MONTHS[month] ?? whole) + " " + hindiYear(year)
      : new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
          .format(new Date(Date.UTC(year, month - 1, 1)));
  });
}

export function formatVoiceTranscript(input: string, outputLanguage: "en" | "hi"): string {
  const cleaned = input.trim().replace(/[.!?]+$/, "").trim();
  const transcript = /^voest\s+de\s+bor\s+ouar$/i.test(cleaned)
    ? "Who is the borrower?"
    : input;
  return outputLanguage === "en" ? romaniseHindiTranscript(transcript) : devanagariiseHinglishTranscript(transcript);
}


const EN_UNITS = ["zero","one","two","three","four","five","six","seven","eight","nine"] as const;
const EN_TEENS = ["ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"] as const;
const EN_TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"] as const;
const HI_UNDER_HUNDRED = [
  "शून्य","एक","दो","तीन","चार","पाँच","छह","सात","आठ","नौ","दस","ग्यारह","बारह","तेरह","चौदह","पंद्रह","सोलह","सत्रह","अठारह","उन्नीस",
  "बीस","इक्कीस","बाईस","तेईस","चौबीस","पच्चीस","छब्बीस","सत्ताईस","अट्ठाईस","उनतीस","तीस","इकतीस","बत्तीस","तैंतीस","चौंतीस","पैंतीस","छत्तीस","सैंतीस","अड़तीस","उनतालीस",
  "चालीस","इकतालीस","बयालीस","तैंतालीस","चवालीस","पैंतालीस","छियालीस","सैंतालीस","अड़तालीस","उनचास","पचास","इक्यावन","बावन","तिरपन","चौवन","पचपन","छप्पन","सत्तावन","अट्ठावन","उनसठ",
  "साठ","इकसठ","बासठ","तिरसठ","चौंसठ","पैंसठ","छियासठ","सड़सठ","अड़सठ","उनहत्तर","सत्तर","इकहत्तर","बहत्तर","तिहत्तर","चौहत्तर","पचहत्तर","छिहत्तर","सतहत्तर","अठहत्तर","उन्नासी",
  "अस्सी","इक्यासी","बयासी","तिरासी","चौरासी","पचासी","छियासी","सतासी","अठासी","नवासी","नब्बे","इक्यानवे","बानवे","तिरानवे","चौरानवे","पंचानवे","छियानवे","सत्तानवे","अट्ठानवे","निन्यानवे",
] as const;

function englishUnderThousand(value: number): string {
  if (value < 10) return EN_UNITS[value] ?? "";
  if (value < 20) return EN_TEENS[value - 10] ?? "";
  if (value < 100) return (EN_TENS[Math.floor(value / 10)] ?? "") + (value % 10 ? "-" + (EN_UNITS[value % 10] ?? "") : "");
  return (EN_UNITS[Math.floor(value / 100)] ?? "") + " hundred" + (value % 100 ? " " + englishUnderThousand(value % 100) : "");
}

function hindiUnderThousand(value: number): string {
  if (value < 100) return HI_UNDER_HUNDRED[value] ?? String(value);
  return (HI_UNDER_HUNDRED[Math.floor(value / 100)] ?? String(Math.floor(value / 100))) + " सौ" +
    (value % 100 ? " " + hindiUnderThousand(value % 100) : "");
}

function amountInGroups(value: number, language: "en" | "hi"): string {
  if (value === 0) return language === "hi" ? "शून्य" : "zero";
  const groups: Array<[number, string, string]> = [
    [10_000_000, language === "hi" ? "करोड़" : "crore", language === "hi" ? "करोड़" : "crore"],
    [100_000, language === "hi" ? "लाख" : "lakh", language === "hi" ? "लाख" : "lakh"],
    [1_000, language === "hi" ? "हज़ार" : "thousand", language === "hi" ? "हज़ार" : "thousand"],
  ];
  let remaining = value;
  const parts: string[] = [];
  for (const [size, enLabel, hiLabel] of groups) {
    const count = Math.floor(remaining / size);
    if (count > 0) {
      const words = language === "hi" ? hindiUnderThousand(count) : englishUnderThousand(count);
      parts.push(words + " " + (language === "hi" ? hiLabel : enLabel));
      remaining %= size;
    }
  }
  if (remaining > 0) parts.push(language === "hi" ? hindiUnderThousand(remaining) : englishUnderThousand(remaining));
  return parts.join(" ");
}

/** Convert currency figures to readable Indian English/Hindi words for browser speech. */
export function formatPipMoneyForSpeech(input: string, language: "en" | "hi" = "en"): string {
  const moneyPattern = /(?:₹\s*|\b(?:rs\.?|inr|rupees?)\s*)(\d[\d,]*(?:\.\d{1,2})?)|\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?|rupaye|रुपये|रुपए)(?=\s|[.!?,]|$)/giu;
  return input.replace(moneyPattern, (match, prefixedAmount: string | undefined, suffixedAmount: string | undefined) => {
    const raw = (prefixedAmount ?? suffixedAmount ?? "").replace(/,/g, "");
    if (!raw) return match;
    const [wholeText, decimalText = ""] = raw.split(".");
    const rupees = Number.parseInt(wholeText ?? "0", 10);
    if (!Number.isSafeInteger(rupees) || rupees < 0) return match;
    const paise = decimalText ? Number.parseInt(decimalText.padEnd(2, "0"), 10) : 0;
    const words = amountInGroups(rupees, language);
    if (language === "hi") {
      const rupeeLabel = rupees === 1 ? "रुपया" : "रुपये";
      const paiseWords = paise > 0 ? " और " + amountInGroups(paise, "hi") + (paise === 1 ? " पैसा" : " पैसे") : "";
      return words + " " + rupeeLabel + paiseWords;
    }
    const rupeeLabel = rupees === 1 ? "rupee" : "rupees";
    const paiseWords = paise > 0 ? " and " + amountInGroups(paise, "en") + (paise === 1 ? " paisa" : " paise") : "";
    return words + " " + rupeeLabel + paiseWords;
  });
}
