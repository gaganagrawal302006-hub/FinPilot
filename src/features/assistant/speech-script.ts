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

  return text.replace(/\b(0?[1-9]|1[0-2])[-/](20\d{2})\b/g, (whole, monthText: string, yearText: string) => {
    const month = Number(monthText), year = Number(yearText);
    return language === "hi"
      ? (HINDI_MONTHS[month] ?? whole) + " " + hindiYear(year)
      : new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
          .format(new Date(Date.UTC(year, month - 1, 1)));
  });
}

export function formatVoiceTranscript(input: string, outputLanguage: "en" | "hi"): string {
  return outputLanguage === "en" ? romaniseHindiTranscript(input) : devanagariiseHinglishTranscript(input);
}
