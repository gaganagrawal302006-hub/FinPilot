import { createContext, useContext } from "react";
import type { MoneyAgentTool } from "../../lib/money-agent";
import type { MascotAction } from "./mascot-behavior";
import type { PipFinancialState } from "./financial-mascot-state";
import type { PipLanguage } from "./conversation-language";
import type { PipLearnedAlias } from "./pip-personal-memory";
export type PipInputMode = "text" | "voice";
export interface PipMessage { id: string; role: "user" | "assistant"; text: string; createdAt: number; source?: string; tool?: string; }
export interface PipSuggestion { tool: MoneyAgentTool; text: string; }
export interface PipAssistantContextValue {
  messages: PipMessage[]; question: string; setQuestion: (value: string) => void;
  questionInputMode: PipInputMode; setQuestionInputMode: (value: PipInputMode) => void;
  ask: (value: string, inputMode?: PipInputMode) => Promise<void>; suggestions: PipSuggestion[]; loading: boolean;
  snapshotReady: boolean; isPersonal: boolean; modeLabel: string; personalLink: string;
  mascotAction: MascotAction; motionKey: number;
  financialState: PipFinancialState;
  voiceLanguage: PipLanguage; setVoiceLanguage: (value:PipLanguage)=>void;
  learnedAliases: PipLearnedAlias[]; clearLearnedAliases: () => void;
  isListening: boolean; isTranscribing: boolean; isSpeaking: boolean; voiceTranscript: string; voiceError: string; voiceDisclosure: string;
  startVoiceInput: () => void; stopVoiceInput: () => void; stopSpeaking: () => void;
}
export const PipAssistantContext = createContext<PipAssistantContextValue | null>(null);
export function usePipAssistant(): PipAssistantContextValue {
  const value = useContext(PipAssistantContext);
  if (!value) throw new Error("usePipAssistant must be used within PipAssistantProvider");
  return value;
}
