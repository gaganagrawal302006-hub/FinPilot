export const PIP_VOICE_SILENCE_MS = 1_800;
export const PIP_VOICE_RMS_THRESHOLD = 0.018;

export function getPipVoiceAudioLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let total = 0;
  for (const sample of samples) total += sample * sample;
  return Math.sqrt(total / samples.length);
}

export function shouldAutoSendPipVoice(
  speechDetected: boolean,
  lastSpeechAt: number,
  now: number,
): boolean {
  return speechDetected && lastSpeechAt > 0 && now - lastSpeechAt >= PIP_VOICE_SILENCE_MS;
}
