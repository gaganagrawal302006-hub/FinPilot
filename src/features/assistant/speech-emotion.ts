export type PipSpeechEmotion = "joyful" | "empathetic" | "thinking" | "encouraging" | "calm";

export interface PipSpeechDelivery {
  emotion: PipSpeechEmotion;
  pitch: number;
  rate: number;
}

export function getPipSpeechDelivery(text: string): PipSpeechDelivery {
  const value = text.toLowerCase();

  if (/\b(?:hurray|congratulations|saved more|savings improved|goal reached|great progress|well done)\b|वाह|शाबाश|बधाई|बचत.{0,18}(?:बढ़ी|बेहतर|ज्यादा)|कमाल/i.test(value)) {
    return { emotion: "joyful", pitch: 1.12, rate: 1.06 };
  }
  if (/\b(?:loss|overspent|shortfall|exceeded|not enough|fell short|difficult month)\b|नुकसान|कम पड़|ज्यादा खर्च|बजट पार|परेशान|घाटा/i.test(value)) {
    return { emotion: "empathetic", pitch: 0.92, rate: 0.91 };
  }
  if (/\b(?:let me check|one moment|looking through|checking your records|analysing|analyzing)\b|एक मिनट|जांचता|देखता हूं|देखती हूं|तुलना कर/i.test(value)) {
    return { emotion: "thinking", pitch: 0.98, rate: 0.93 };
  }
  if (/\b(?:you can still|keep going|small steps|we can improve|try again)\b|कोई बात नहीं|अभी भी|धीरे धीरे|हिम्मत|कर सकते हैं/i.test(value)) {
    return { emotion: "encouraging", pitch: 1.04, rate: 0.98 };
  }
  return { emotion: "calm", pitch: 1, rate: 0.97 };
}
