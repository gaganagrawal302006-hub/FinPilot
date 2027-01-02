import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";
import type {
  AppNotification,
  AppPreferences,
  Budget,
  Commitment,
  CommitmentStatus,
  DocumentAttachment,
  FinancialPlanningProfile,
  ReconciliationItem,
  ReconciliationStatus,
  SavingsGoal,
  Transaction,
  TransactionType,
} from "../../types/finance";

export interface QuickAddState {
  open: boolean;
  defaultTab: TransactionType;
  presetCategory?: string;
}

export interface FinPilotContextValue {
  user: User | null;
  authReady: boolean;
  dataReady: boolean;
  dataError: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  financialProfile: FinancialPlanningProfile;
  updateFinancialProfile: (profile: FinancialPlanningProfile) => Promise<void>;
  updateProfile: (fullName: string) => Promise<void>;
  updatePipDisplayName: (displayName: string) => Promise<void>;
  uploadAvatar: (file: File) => Promise<string>;
  deleteAccount: () => Promise<void>;
  transactions: Transaction[];
  commitments: Commitment[];
  reconciliationItems: ReconciliationItem[];
  budgets: Budget[];
  goals: SavingsGoal[];
  documents: DocumentAttachment[];
  notifications: AppNotification[];
  isEmptyFreshMode: boolean;

  activeMonth: string;
  setActiveMonth: (monthKey: string) => void;
  availableMonths: string[];
  globalSearch: string;
  setGlobalSearch: (q: string) => void;

  quickAdd: QuickAddState;
  openQuickAdd: (tab?: TransactionType, presetCategory?: string) => void;
  closeQuickAdd: () => void;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;

  preferences: AppPreferences;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  toggleTheme: () => void;

  addTransaction: (tx: Omit<Transaction, "id">) => Promise<Transaction>;
  uploadReceipt: (file: File, onProgress?: (progress: number) => void) => Promise<string>;
  addTransactionsBatch: (txs: Omit<Transaction, "id">[]) => Promise<Transaction[]>;
  updateTransaction: (id: string, patch: Partial<Transaction>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<Transaction | null>;
  restoreTransaction: (tx: Transaction) => Promise<void>;
  removeTransactionsByIds: (ids: string[]) => Promise<void>;

  addCommitment: (item: Omit<Commitment, "id" | "history">) => Promise<Commitment>;
  updateCommitment: (id: string, patch: Partial<Commitment>) => Promise<void>;
  setCommitmentStatus: (id: string, status: CommitmentStatus) => Promise<void>;

  updateReconciliationItem: (
    id: string,
    patch: Partial<ReconciliationItem>
  ) => void;
  resolveReconciliationStatus: (
    id: string,
    status: ReconciliationStatus,
    note?: string
  ) => void;

  upsertBudget: (category: string, limitMinor: number, monthKey?: string) => Promise<void>;
  removeBudget: (id: string) => Promise<void>;

  addGoal: (goal: Omit<SavingsGoal, "id">) => Promise<SavingsGoal>;
  updateGoal: (id: string, patch: Partial<SavingsGoal>) => Promise<void>;

  addDocumentPreview: (doc: Omit<DocumentAttachment, "id">) => DocumentAttachment;
  removeDocumentPreview: (id: string) => void;

  markAllNotificationsRead: () => void;
  clearForFreshStart: () => Promise<void>;
}

export const FinPilotContext = createContext<FinPilotContextValue | null>(null);

export function useFinPilot(): FinPilotContextValue {
  const ctx = useContext(FinPilotContext);
  if (!ctx) {
    throw new Error("useFinPilot must be used within FinPilotProvider");
  }
  return ctx;
}
