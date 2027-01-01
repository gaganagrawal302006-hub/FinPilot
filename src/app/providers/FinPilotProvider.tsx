import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getCurrentMonthKey, shiftMonthKey } from "../../lib/dates";
import { supabase, supabaseConfigured } from "../../lib/supabase";
import type {
  AppNotification, AppPreferences, Budget, Commitment, CommitmentStatus,
  DocumentAttachment, ReconciliationItem, ReconciliationStatus, SavingsGoal,
  Transaction, TransactionType,
} from "../../types/finance";
import { FinPilotContext, type QuickAddState } from "./FinPilotContext";

type TransactionDatabaseRow = {
  id: string;
  type: Transaction["type"];
  amount_minor: number | string;
  description: string;
  merchant: string | null;
  category: string;
  transaction_date: string;
  payment_method: Transaction["paymentMethod"];
  source: Transaction["source"];
  verification_status: Transaction["verificationStatus"];
  has_receipt: boolean;
  receipt_file_name: string | null;
  receipt_path: string | null;
  note: string | null;
  possible_duplicate: boolean;
};

type CommitmentDatabaseRow = {
  id: string;
  name: string;
  kind: Commitment["kind"];
  category: Commitment["category"];
  expected_amount_minor: number | string;
  amount_mode: Commitment["amountMode"];
  frequency: Commitment["frequency"];
  custom_frequency_label: string | null;
  next_due_date: string;
  status: CommitmentStatus;
  merchant: string | null;
  note: string | null;
  history: unknown;
};

type BudgetDatabaseRow = {
  id: string;
  category: string;
  limit_minor: number | string;
  month_key: string;
};

type GoalDatabaseRow = {
  id: string;
  name: string;
  target_minor: number | string;
  current_minor: number | string;
  target_date: string;
  status: SavingsGoal["status"];
  note: string | null;
};

const UI_PREFS_STORAGE_KEY = "finpilot_ui_prefs_v2";
const DEFAULT_PREFERENCES: AppPreferences = {
  theme: "dark", sidebarCollapsed: false, currency: "INR", locale: "en-IN",
  dateFormat: "dd_mmm_yyyy", notificationsBills: true, notificationsBudgets: true,
  onboardingCompleted: true, profileName: "", profileEmail: "",
};

function loadUiPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(UI_PREFS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) as Partial<AppPreferences> : {};
    return { ...DEFAULT_PREFERENCES, ...parsed, theme: parsed.theme === "light" ? "light" : "dark" };
  } catch { return DEFAULT_PREFERENCES; }
}

function mapTransaction(row: TransactionDatabaseRow): Transaction {
  return {
    id: row.id, type: row.type, amountMinor: Number(row.amount_minor), currency: "INR",
    description: row.description, merchant: row.merchant ?? undefined, category: row.category,
    date: row.transaction_date, paymentMethod: row.payment_method, source: row.source,
    verificationStatus: row.verification_status, hasReceipt: Boolean(row.has_receipt),
    receiptFileName: row.receipt_file_name ?? undefined, receiptPath: row.receipt_path ?? undefined, note: row.note ?? undefined,
    possibleDuplicate: Boolean(row.possible_duplicate),
  };
}
function transactionRow(tx: Transaction, userId: string) {
  return {
    id: tx.id, user_id: userId, type: tx.type, amount_minor: tx.amountMinor,
    currency: "INR", description: tx.description, merchant: tx.merchant ?? null,
    category: tx.category, transaction_date: tx.date, payment_method: tx.paymentMethod,
    source: tx.source, verification_status: tx.verificationStatus, has_receipt: tx.hasReceipt,
    receipt_file_name: tx.receiptFileName ?? null, receipt_path: tx.receiptPath ?? null, note: tx.note ?? null,
    possible_duplicate: Boolean(tx.possibleDuplicate),
  };
}
function transactionPatch(patch: Partial<Transaction>) {
  const row: Record<string, unknown> = {};
  const fields: Array<[keyof Transaction, string]> = [
    ["type","type"],["amountMinor","amount_minor"],["description","description"],
    ["merchant","merchant"],["category","category"],["date","transaction_date"],
    ["paymentMethod","payment_method"],["source","source"],
    ["verificationStatus","verification_status"],["hasReceipt","has_receipt"],
    ["receiptFileName","receipt_file_name"],["receiptPath","receipt_path"],["note","note"],["possibleDuplicate","possible_duplicate"],
  ];
  for (const [key, column] of fields) if (key in patch) row[column] = patch[key] ?? null;
  return row;
}
function mapCommitment(row: CommitmentDatabaseRow): Commitment {
  return {
    id: row.id, name: row.name, kind: row.kind, category: row.category,
    expectedAmountMinor: Number(row.expected_amount_minor), amountMode: row.amount_mode,
    frequency: row.frequency, customFrequencyLabel: row.custom_frequency_label ?? undefined,
    nextDueDate: row.next_due_date, status: row.status, merchant: row.merchant ?? undefined,
    note: row.note ?? undefined, history: Array.isArray(row.history) ? row.history as Commitment["history"] : [],
  };
}
function commitmentRow(item: Commitment, userId: string) {
  return {
    id: item.id, user_id: userId, name: item.name, kind: item.kind, category: item.category,
    expected_amount_minor: item.expectedAmountMinor, amount_mode: item.amountMode,
    frequency: item.frequency, custom_frequency_label: item.customFrequencyLabel ?? null,
    next_due_date: item.nextDueDate, status: item.status, merchant: item.merchant ?? null,
    note: item.note ?? null, history: item.history ?? [],
  };
}
function commitmentPatch(patch: Partial<Commitment>) {
  const map: Record<string, string> = {
    name:"name", kind:"kind", category:"category", expectedAmountMinor:"expected_amount_minor",
    amountMode:"amount_mode", frequency:"frequency", customFrequencyLabel:"custom_frequency_label",
    nextDueDate:"next_due_date", status:"status", merchant:"merchant", note:"note", history:"history",
  };
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) if (map[key]) row[map[key]] = value ?? null;
  return row;
}
function mapBudget(row: BudgetDatabaseRow): Budget {
  return { id: row.id, category: row.category, limitMinor: Number(row.limit_minor), monthKey: row.month_key };
}
function mapGoal(row: GoalDatabaseRow): SavingsGoal {
  return {
    id: row.id, name: row.name, targetMinor: Number(row.target_minor),
    currentMinor: Number(row.current_minor), targetDate: row.target_date,
    status: row.status, note: row.note ?? undefined,
  };
}
function goalRow(goal: SavingsGoal, userId: string) {
  return {
    id: goal.id, user_id: userId, name: goal.name, target_minor: goal.targetMinor,
    current_minor: goal.currentMinor, target_date: goal.targetDate, status: goal.status,
    note: goal.note ?? null,
  };
}
function goalPatch(patch: Partial<SavingsGoal>) {
  const map: Record<string, string> = {
    name:"name", targetMinor:"target_minor", currentMinor:"current_minor",
    targetDate:"target_date", status:"status", note:"note",
  };
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) if (map[key]) row[map[key]] = value ?? null;
  return row;
}
const makeId = () => crypto.randomUUID();

export function FinPilotProvider({ children }: { children: ReactNode }) {
  const currentMonth = useMemo(() => getCurrentMonthKey(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!supabaseConfigured);
  const [dataReady, setDataReady] = useState(!supabaseConfigured);
  const [dataError, setDataError] = useState(() => supabaseConfigured ? "" : "Connect FinPilot to Supabase by adding your publishable key to .env.local.");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [documents, setDocuments] = useState<DocumentAttachment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reconciliationItems, setReconciliationItems] = useState<ReconciliationItem[]>([]);
  const [isEmptyFreshMode, setIsEmptyFreshMode] = useState(true);
  const [activeMonth, setActiveMonth] = useState(currentMonth);
  const [globalSearch, setGlobalSearch] = useState("");
  const [preferences, setPreferences] = useState<AppPreferences>(loadUiPreferences);
  const [quickAdd, setQuickAdd] = useState<QuickAddState>({ open: false, defaultTab: "expense" });
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const loadUserData = useCallback(async (userId: string) => {
    setDataReady(false);
    setDataError("");
    const [tx, bills, budgetRows, goalRows] = await Promise.all([
      supabase.from("transactions").select("*").eq("user_id", userId).order("transaction_date", { ascending: false }),
      supabase.from("commitments").select("*").eq("user_id", userId).order("next_due_date"),
      supabase.from("budgets").select("*").eq("user_id", userId).order("month_key", { ascending: false }),
      supabase.from("savings_goals").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    ]);
    const firstError = tx.error || bills.error || budgetRows.error || goalRows.error;
    if (firstError) {
      setDataError(firstError.message);
      setDataReady(true);
      return;
    }
    setTransactions((tx.data ?? []).map(mapTransaction));
    setCommitments((bills.data ?? []).map(mapCommitment));
    setBudgets((budgetRows.data ?? []).map(mapBudget));
    setGoals((goalRows.data ?? []).map(mapGoal));
    setDocuments([]);
    setNotifications([]);
    setReconciliationItems([]);
    setIsEmptyFreshMode(!(tx.data?.length || bills.data?.length || budgetRows.data?.length || goalRows.data?.length));
    setDataReady(true);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setDataError(error.message);
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      setAuthReady(true);
      if (sessionUser) void loadUserData(sessionUser.id);
      else setDataReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadUserData(nextUser.id);
      } else {
        setTransactions([]); setCommitments([]); setBudgets([]); setGoals([]);
        setDocuments([]); setNotifications([]); setReconciliationItems([]);
        setDataReady(true);
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [loadUserData]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", preferences.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", preferences.theme === "dark" ? "#101827" : "#F4F7FA");
    try {
      localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({
        theme: preferences.theme, sidebarCollapsed: preferences.sidebarCollapsed,
        dateFormat: preferences.dateFormat, notificationsBills: preferences.notificationsBills,
        notificationsBudgets: preferences.notificationsBudgets,
      }));
    } catch { /* Browser privacy mode may block preferences storage. */ }
  }, [preferences]);

  const effectivePreferences = useMemo(() => ({
    ...preferences,
    profileName: String(user?.user_metadata?.full_name ?? ""),
    profileEmail: user?.email ?? "",
  }), [preferences, user]);

  const availableMonths = useMemo(() => {
    const months = new Set([currentMonth, shiftMonthKey(currentMonth, -1), shiftMonthKey(currentMonth, -2)]);
    transactions.forEach((tx) => months.add(tx.date.slice(0, 7)));
    return [...months].sort((a, b) => b.localeCompare(a));
  }, [currentMonth, transactions]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);
  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) throw error;
  }, []);
  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => setPreferences((prev) => ({ ...prev, ...patch })), []);
  const toggleTheme = useCallback(() => setPreferences((prev) => ({ ...prev, theme: prev.theme === "dark" ? "light" : "dark" })), []);
  const openQuickAdd = useCallback((tab: TransactionType = "expense", presetCategory?: string) => setQuickAdd({ open: true, defaultTab: tab, presetCategory }), []);
  const closeQuickAdd = useCallback(() => setQuickAdd((prev) => ({ ...prev, open: false, presetCategory: undefined })), []);

  const addTransaction = useCallback((input: Omit<Transaction, "id">) => {
    if (!user) throw new Error("Sign in to save transactions.");
    const created = { ...input, id: makeId() };
    setTransactions((prev) => [created, ...prev]);
    setIsEmptyFreshMode(false);
    void supabase.from("transactions").insert(transactionRow(created, user.id)).select().single()
      .then(({ data, error }) => {
        if (error) {
          setDataError(error.message);
          setTransactions((prev) => prev.filter((tx) => tx.id !== created.id));
          if (created.receiptPath) void supabase.storage.from("finpilot-receipts").remove([created.receiptPath]);
        }
        else if (data) setTransactions((prev) => prev.map((tx) => tx.id === created.id ? mapTransaction(data) : tx));
      });
    return created;
  }, [user]);

  const uploadReceipt = useCallback(async (file: File) => {
    if (!user) throw new Error("Sign in to upload a receipt.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "receipt";
    const path = `${user.id}/${makeId()}-${safeName}`;
    const { error } = await supabase.storage.from("finpilot-receipts").upload(path, file, {
      contentType: file.type || "application/octet-stream", upsert: false,
    });
    if (error) throw error;
    return path;
  }, [user]);

  const addTransactionsBatch = useCallback(async (items: Omit<Transaction, "id">[]) => {
    if (!user) throw new Error("Sign in to import transactions.");
    if (items.length === 0) return [];

    const created = items.map((item) => ({ ...item, id: makeId() }));
    const { data, error } = await supabase
      .from("transactions")
      .insert(created.map((tx) => transactionRow(tx, user.id)))
      .select();

    if (error) {
      setDataError(error.message);
      throw error;
    }
    if (!data || data.length !== created.length) {
      const persistenceError = new Error("FinPilot could not confirm that every imported transaction was saved.");
      setDataError(persistenceError.message);
      throw persistenceError;
    }

    const saved = data.map(mapTransaction);
    setTransactions((prev) => [...saved, ...prev]);
    setIsEmptyFreshMode(false);
    setDataError("");
    return saved;
  }, [user]);

  const updateTransaction = useCallback((id: string, patch: Partial<Transaction>) => {
    setTransactions((prev) => prev.map((tx) => tx.id === id ? { ...tx, ...patch } : tx));
    void supabase.from("transactions").update(transactionPatch(patch)).eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => { if (error) setDataError(error.message); });
  }, []);
  const deleteTransaction = useCallback((id: string) => {
    const removed = transactions.find((tx) => tx.id === id) ?? null;
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    void supabase.from("transactions").delete().eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => {
      if (error) {
        setDataError(error.message);
        if (removed) setTransactions((prev) => [removed, ...prev]);
      } else if (removed?.receiptPath) {
        void supabase.storage.from("finpilot-receipts").remove([removed.receiptPath]);
      }
    });
    return removed;
  }, [transactions]);
  const restoreTransaction = useCallback((tx: Transaction) => {
    if (!user) return;
    setTransactions((prev) => [tx, ...prev]);
    void supabase.from("transactions").insert(transactionRow(tx, user.id)).then(({ error }) => { if (error) setDataError(error.message); });
  }, [user]);
  const removeTransactionsByIds = useCallback(async (ids: string[]) => {
    if (!user) throw new Error("Sign in to remove imported transactions.");
    if (ids.length === 0) return;

    const { error } = await supabase
      .from("transactions")
      .delete()
      .in("id", ids)
      .eq("user_id", user.id);
    if (error) {
      setDataError(error.message);
      throw error;
    }

    const removedIds = new Set(ids);
    setTransactions((prev) => prev.filter((tx) => !removedIds.has(tx.id)));
    setDataError("");
  }, [user]);

  const addCommitment = useCallback((item: Omit<Commitment, "id" | "history">) => {
    if (!user) throw new Error("Sign in to save a bill.");
    const created: Commitment = { ...item, id: makeId(), history: [] };
    setCommitments((prev) => [created, ...prev]);
    void supabase.from("commitments").insert(commitmentRow(created, user.id)).select().single().then(({ data, error }) => {
      if (error) { setDataError(error.message); setCommitments((prev) => prev.filter((x) => x.id !== created.id)); }
      else if (data) setCommitments((prev) => prev.map((x) => x.id === created.id ? mapCommitment(data) : x));
    });
    return created;
  }, [user]);
  const updateCommitment = useCallback((id: string, patch: Partial<Commitment>) => {
    setCommitments((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x));
    void supabase.from("commitments").update(commitmentPatch(patch)).eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => { if (error) setDataError(error.message); });
  }, []);
  const setCommitmentStatus = useCallback((id: string, status: CommitmentStatus) => {
    setCommitments((prev) => prev.map((x) => x.id === id ? { ...x, status } : x));
    void supabase.from("commitments").update({ status }).eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => { if (error) setDataError(error.message); });
  }, []);

  const updateReconciliationItem = useCallback((id: string, patch: Partial<ReconciliationItem>) => setReconciliationItems((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x)), []);
  const resolveReconciliationStatus = useCallback((id: string, status: ReconciliationStatus, note?: string) => setReconciliationItems((prev) => prev.map((x) => x.id === id ? { ...x, status, resolved: status === "matched", whatChanged: note ?? x.whatChanged } : x)), []);

  const upsertBudget = useCallback((category: string, limitMinor: number, monthKey = activeMonth) => {
    if (!user) throw new Error("Sign in to save a spending limit.");
    const existing = budgets.find((b) => b.category === category && b.monthKey === monthKey);
    const id = existing?.id ?? makeId();
    const saved = { id, category, limitMinor, monthKey };
    setBudgets((prev) => [...prev.filter((b) => b.id !== id && !(b.category === category && b.monthKey === monthKey)), saved]);
    void supabase.from("budgets").upsert({ id, user_id: user.id, category, limit_minor: limitMinor, month_key: monthKey }, { onConflict: "user_id,category,month_key" }).select().single()
      .then(({ data, error }) => { if (error) setDataError(error.message); else if (data) setBudgets((prev) => [...prev.filter((b) => b.id !== id && !(b.category === category && b.monthKey === monthKey)), mapBudget(data)]); });
  }, [activeMonth, budgets, user]);
  const removeBudget = useCallback((id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
    void supabase.from("budgets").delete().eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => { if (error) setDataError(error.message); });
  }, []);

  const addGoal = useCallback((goal: Omit<SavingsGoal, "id">) => {
    if (!user) throw new Error("Sign in to create a savings goal.");
    const created = { ...goal, id: makeId() };
    setGoals((prev) => [created, ...prev]);
    void supabase.from("savings_goals").insert(goalRow(created, user.id)).select().single().then(({ data, error }) => {
      if (error) { setDataError(error.message); setGoals((prev) => prev.filter((x) => x.id !== created.id)); }
      else if (data) setGoals((prev) => prev.map((x) => x.id === created.id ? mapGoal(data) : x));
    });
    return created;
  }, [user]);
  const updateGoal = useCallback((id: string, patch: Partial<SavingsGoal>) => {
    setGoals((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x));
    void supabase.from("savings_goals").update(goalPatch(patch)).eq("id", id as `${string}-${string}-${string}-${string}-${string}`).then(({ error }) => { if (error) setDataError(error.message); });
  }, []);

  const addDocumentPreview = useCallback((doc: Omit<DocumentAttachment, "id">) => {
    const created = { ...doc, id: makeId() }; setDocuments((prev) => [created, ...prev]); return created;
  }, []);
  const removeDocumentPreview = useCallback((id: string) => setDocuments((prev) => prev.filter((d) => d.id !== id)), []);
  const markAllNotificationsRead = useCallback(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))), []);
  const clearForFreshStart = useCallback(() => {
    if (!user) return;
    setTransactions([]); setCommitments([]); setBudgets([]); setGoals([]); setDocuments([]);
    void Promise.all([
      supabase.from("transactions").delete().eq("user_id", user.id),
      supabase.from("commitments").delete().eq("user_id", user.id),
      supabase.from("budgets").delete().eq("user_id", user.id),
      supabase.from("savings_goals").delete().eq("user_id", user.id),
    ]).then((results) => { const failed = results.find((x) => x.error); if (failed?.error) setDataError(failed.error.message); });
  }, [user]);

  return (
    <FinPilotContext.Provider value={{
      user, authReady, dataReady, dataError, signIn, signUp, signOut,
      transactions, commitments, reconciliationItems, budgets, goals, documents, notifications, isEmptyFreshMode,
      activeMonth, setActiveMonth, availableMonths, globalSearch, setGlobalSearch,
      quickAdd, openQuickAdd, closeQuickAdd, onboardingOpen, setOnboardingOpen,
      preferences: effectivePreferences, updatePreferences, toggleTheme, addTransaction, addTransactionsBatch,
      updateTransaction, deleteTransaction, restoreTransaction, removeTransactionsByIds, uploadReceipt,
      addCommitment, updateCommitment, setCommitmentStatus, updateReconciliationItem,
      resolveReconciliationStatus, upsertBudget, removeBudget, addGoal, updateGoal,
      addDocumentPreview, removeDocumentPreview, markAllNotificationsRead, clearForFreshStart,
    }}>
      {children}
    </FinPilotContext.Provider>
  );
}
