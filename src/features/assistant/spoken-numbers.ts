const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  ek: 1, ik: 1, aik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, chau: 4,
  paanch: 5, panch: 5, che: 6, chhe: 6, chhah: 6, saat: 7, sat: 7, aath: 8, ath: 8,
  nau: 9, nav: 9, das: 10, dus: 10, gyarah: 11, barah: 12, bara: 12, terah: 13,
  chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19,
  bees: 20, bis: 20, tees: 30, tis: 30, chalis: 40, chaalis: 40, pachaas: 50,
  pachhas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
  एक: 1, इक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, छः: 6,
  छे: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, ग्यारह: 11, बारह: 12, तेरह: 13,
  चौदह: 14, पंद्रह: 15, पन्द्रह: 15, सोलह: 16, सत्रह: 17, अठारह: 18,
  उन्नीस: 19, बीस: 20, तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70,
  अस्सी: 80, नब्बे: 90, सौ: 100, hundred: 100, hazaar: 1000, hazar: 1000,
  hajar: 1000, hzar: 1000, hazr: 1000, hajaar: 1000, हजार: 1000, हज़ार: 1000, thousand: 1000, lakh: 100000,
  lac: 100000, लाख: 100000,
};

const NUMBER_TOKEN_PATTERN = Object.keys(NUMBER_WORDS)
  .sort((a, b) => b.length - a.length)
  .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|");
const NUMBER_SEQUENCE = "(?:" + NUMBER_TOKEN_PATTERN + ")(?:[\\s-]+(?:(?:and|aur|और)[\\s-]+)?(?:" + NUMBER_TOKEN_PATTERN + "))*";

function parseSpokenNumber(phrase: string): number | null {
  const tokens = phrase.toLocaleLowerCase("en-IN").split(/[\s-]+/u)
    .filter((token) => token && token !== "and" && token !== "aur" && token !== "और");
  if (!tokens.length) return null;
  let total = 0;
  let current = 0;
  for (const token of tokens) {
    const value = NUMBER_WORDS[token];
    if (value === undefined) return null;
    if (value < 100) current += value;
    else if (value === 100) current = Math.max(1, current) * 100;
    else {
      total += Math.max(1, current) * value;
      current = 0;
    }
  }
  const result = total + current;
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}

/** Convert spoken Indian-English/Hindi amount phrases to numeric rupees deterministically. */
export function normaliseSpokenMoneyAmounts(input: string): string {
  let text = input
    .replace(/(\d+(?:\.\d+)?)\s*(?:hazaar|hazar|hajar|hzar|hazr|hajaar|हजार|हज़ार)(?=$|[^\p{L}])/giu, "$1 thousand")
    .replace(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|लाख)(?=$|[^\p{L}])/giu, "$1 lakh");

  const spokenUnit = new RegExp(
    "(^|[^\\p{L}\\p{N}])(" + NUMBER_SEQUENCE + ")\\s+(thousand|hazaar|hazar|hajar|hzar|hazr|hajaar|हजार|हज़ार|lakh|lac|लाख)(?=$|[^\\p{L}])",
    "giu",
  );
  text = text.replace(spokenUnit, (whole, lead: string, words: string, unit: string) => {
    const value = parseSpokenNumber(words);
    if (value === null) return whole;
    const multiplier = /^(?:lakh|lac|लाख)$/iu.test(unit) ? 100_000 : 1_000;
    return lead + String(value * multiplier);
  });

  const amountCue = "(?:spent|spend|paid|pay|bought|purchase|purchased|received|receive|earned|save|saving|budget|limit|target|goal|amount|kharch(?:a)?|bach|bacha|bachao|bachana|bachat|jama|jod|जमा|जोड़|लक्ष्य|बचत|बचाना|खर्च|खर्चा|दिए|दिया|मिले|मिला|मिली)";
  const bareAmount = new RegExp(
    "(\\b" + amountCue + "\\s+(?:(?:to|for|of|ka|ki|ke|में|पर|के लिए)\\s+)?|(?:₹|rs\\.?|inr)\\s*)(" + NUMBER_SEQUENCE + ")(?=$|\\s+(?:on|for|from|to|at|by|in|पर|पे|प्र|में|से|के लिए|की|का|के|खर्च|खर्चा|बचाना))",
    "giu",
  );
  text = text.replace(bareAmount, (whole, lead: string, words: string) => {
    const value = parseSpokenNumber(words);
    return value === null ? whole : lead + value;
  });
  return text;
}
