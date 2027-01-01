import { createContext, useContext } from "react";
import type { MoneyAgentTool } from "../../lib/money-agent";
import type { MascotAction } from "./mascot-behavior";
import type { PipFinancialState } from "./financial-mascot-state";
import type { PipLanguage } from "./conversation-language";
export interface PipMessage { id: string; role: "user" | "assistant"; text: string; source?: string; tool?: string; }
export interface PipSuggestion { tool: MoneyAgentTool; text: string; }
export type PipModelStatus = "available" | "unsupported" | "loading" | "ready" | "error";
export interface PipAssistantContextValue {
  messages: PipMessage[]; question: string; setQuestion: (value: string) => void;
  ask: (value: string) => Promise<void>; suggestions: PipSuggestion[]; loading: boolean;
  snapshotReady: boolean; isPersonal: boolean; modeLabel: string; personalLink: string;
  modelStatus: PipModelStatus; modelProgress: number; modelStatusText: string; modelError: string;
  startLocalModel: () => void; mascotAction: MascotAction; motionKey: number;
  financialState: PipFinancialState;
  voiceLanguage: PipLanguage; setVoiceLanguage: (value:PipLanguage)=>void;
  voiceReplies: boolean; setVoiceReplies: (value:boolean)=>void;
  isListening: boolean; isSpeaking: boolean; voiceError: string; voiceDisclosure: string;
  startVoiceInput: () => void; stopVoiceInput: () => void; stopSpeaking: () => void;
}
export const PipAssistantContext = createContext<PipAssistantContextValue | null>(null);
export function usePipAssistant(): PipAssistantContextValue {
  const value = useContext(PipAssistantContext);
  if (!value) throw new Error("usePipAssistant must be used within PipAssistantProvider");
  return value;
}
