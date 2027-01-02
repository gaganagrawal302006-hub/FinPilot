import { formatPipDatesForSpeech } from "./speech-script";
import { formatRupeeAmountsForSpeech } from "./spoken-currency";

export type PipSpeechEmotion = "joyful" | "empathetic" | "thinking" | "encouraging" | "calm";

export interface PipSpeechDelivery {
  emotion: PipSpeechEmotion;
  pitch: number;
  rate: number;
}

/**
 * Browser speech synthesis exposes pitch and speed, not true emotional voice
 * acting. These profiles make Pip sound less flat while keeping urgent replies
 * warm and clear instead of slowing them down excessively.
 */
export function getPipSpeechDelivery(text: string): PipSpeechDelivery {
  const value = text.toLowerCase();

  if (/\b(?:hurray|congratulations|saved more|savings improved|goal reached|great progress|well done|you did it)\b|वाह|शाबाश|बधाई|बचत.{0,18}(?:बढ़ी|बेहतर|ज्यादा)|कमाल/i.test(value)) {
    return { emotion: "joyful", pitch: 1.12, rate: 1.25 };
  }
  if (/\b(?:urgent|urgently|emergency|shortfall|not enough|fell short|difficult month|time-sensitive|overwhelmed|worried|anxious|panic|panicking|scared|frustrated|stressed|i understand this is stressful|that sounds stressful|let's work through this)\b|तुरंत|जरूरी|ज़रूरी|परेशानी|परेशान|कम पड़|कमी|घाटा|तनाव|चिंता|घबराहट|डर|समझ गया|समझ गई|समझ सकता|समझ सकती/i.test(value)) {
    return { emotion: "empathetic", pitch: 1.03, rate: 1.2 };
  }
  if (/\b(?:let me check|one moment|looking through|checking your records|analysing|analyzing|based on your records)\b|एक मिनट|जांचता|देखता हूं|देखती हूं|तुलना कर|रिकॉर्ड के आधार पर/i.test(value)) {
    return { emotion: "thinking", pitch: 1.02, rate: 1.18 };
  }
  if (/\b(?:you can still|keep going|small steps|we can improve|try again|you have options|we can work this out)\b|कोई बात नहीं|अभी भी|धीरे धीरे|हिम्मत|कर सकते हैं|रास्ता है/i.test(value)) {
    return { emotion: "encouraging", pitch: 1.09, rate: 1.24 };
  }
  return { emotion: "calm", pitch: 1.04, rate: 1.25 };
}

/** Normalises readable answer text before it is sent to browser speech synthesis. */
export function preparePipSpeechText(text: string, language: "en" | "hi" = "en"): string {
  return formatRupeeAmountsForSpeech(formatPipDatesForSpeech(text, language), language)
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^[•*-]\s*/gm, "")
    .replace(/\n+/g, ". ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?।])/g, "$1")
    .trim();
}

/** Keep long replies in natural sentence-sized utterances for browser TTS stability. */
export function splitPipSpeechText(text: string, maxLength = 280, language: "en" | "hi" = "en"): string[] {
  const clean = preparePipSpeechText(text, language);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?।]+[.!?।]?/gu) ?? [clean];
  const chunks: string[] = [];
  let current = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if (sentence.length > maxLength) {
      if (current) chunks.push(current.trim());
      let remaining = sentence;
      while (remaining.length > maxLength) {
        let splitAt = remaining.lastIndexOf(" ", maxLength);
        if (splitAt < Math.floor(maxLength * 0.55)) splitAt = maxLength;
        chunks.push(remaining.slice(0, splitAt).trim());
        remaining = remaining.slice(splitAt).trim();
      }
      current = remaining;
      continue;
    }
    if (current && current.length + sentence.length + 1 > maxLength) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? current + " " + sentence : sentence;
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}
