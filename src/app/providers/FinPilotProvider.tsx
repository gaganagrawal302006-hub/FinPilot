import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getCurrentMonthKey, shiftMonthKey } from "../../lib/dates";
import { supabase, supabaseConfigured, supabasePublishableKey, supabaseUrl } from "../../lib/supabase";
import type {
  AppNotification, AppPreferences, Budget, Commitment, CommitmentStatus,
  DocumentAttachment, FinancialPlanningProfile, ReconciliationItem, ReconciliationStatus, SavingsGoal,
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
  loan_recipient: string | null;
  loan_repayment_expectation: Transaction["loanRepaymentExpectation"] | null;
  loan_expected_repayment_date: string | null;
  related_loan_transaction_id: string | null;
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

const DEFAULT_FINANCIAL_PLANNING_PROFILE: FinancialPlanningProfile = { availableBalanceMinor: null, balanceAsOfDate: null, minimumReserveMinor: 0, salaryPaydayDay: null, expectedSalaryMinor: null };

const UI_PREFS_STORAGE_KEY = "finpilot_ui_prefs_v2";
const DEFAULT_PREFERENCES: AppPreferences = {
  theme: "dark", sidebarCollapsed: false, currency: "INR", locale: "en-IN",
  dateFormat: "dd_mmm_yyyy", notificationsBills: true, notificationsBudgets: true,
  onboardingCompleted: true, profileName: "", profileEmail: "", showPipOnAppPages: true, pipDisplayName: "Pip",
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
    loanRecipient: row.loan_recipient ?? undefined,
    loanRepaymentExpectation: row.loan_repayment_expectation ?? undefined,
    loanExpectedRepaymentDate: row.loan_expected_repayment_date ?? undefined,
    relatedLoanTransactionId: row.related_loan_transaction_id ?? undefined,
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
    loan_recipient: tx.loanRecipient ?? null,
    loan_repayment_expectation: tx.loanRepaymentExpectation ?? null,
    loan_expected_repayment_date: tx.loanExpectedRepaymentDate ?? null,
    related_loan_transaction_id: tx.relatedLoanTransactionId ?? null,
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
    ["loanRecipient","loan_recipient"],["loanRepaymentExpectation","loan_repayment_expectation"],
    ["loanExpectedRepaymentDate","loan_expected_repayment_date"],["relatedLoanTransactionId","related_loan_transaction_id"],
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
  const [financialProfile, setFinancialProfile] = useState<FinancialPlanningProfile>(DEFAULT_FINANCIAL_PLANNING_PROFILE);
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
    const [tx, bills, budgetRows, goalRows, profileRow] = await Promise.all([
      supabase.from("transactions").select("*").eq("user_id", userId).order("transaction_date", { ascending: false }),
      supabase.from("commitments").select("*").eq("user_id", userId).order("next_due_date"),
      supabase.from("budgets").select("*").eq("user_id", userId).order("month_key", { ascending: false }),
      supabase.from("savings_goals").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("profiles").select("available_balance_minor,balance_as_of_date,minimum_reserve_minor,salary_payday_day,expected_salary_minor").eq("id", userId).maybeSingle(),
    ]);
    const firstError = tx.error || bills.error || budgetRows.error || goalRows.error || profileRow.error;
    if (firstError) {
      setDataError(firstError.message);
      setDataReady(true);
      return;
    }
    setTransactions((tx.data ?? []).map(mapTransaction));
    setCommitments((bills.data ?? []).map(mapCommitment));
    setBudgets((budgetRows.data ?? []).map(mapBudget));
    setGoals((goalRows.data ?? []).map(mapGoal));
    setFinancialProfile({
      availableBalanceMinor: profileRow.data?.available_balance_minor == null ? null : Number(profileRow.data.available_balance_minor),
      balanceAsOfDate: profileRow.data?.balance_as_of_date ?? null,
      minimumReserveMinor: Number(profileRow.data?.minimum_reserve_minor ?? 0),
      salaryPaydayDay: profileRow.data?.salary_payday_day == null ? null : Number(profileRow.data.salary_payday_day),
      expectedSalaryMinor: profileRow.data?.expected_salary_minor == null ? null : Number(profileRow.data.expected_salary_minor),
    });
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
        // Let the auth callback finish before making data requests with the refreshed session.
        queueMicrotask(() => {
          if (active) void loadUserData(nextUser.id);
        });
      } else {
        setTransactions([]); setCommitments([]); setBudgets([]); setGoals([]); setFinancialProfile(DEFAULT_FINANCIAL_PLANNING_PROFILE);
        setDocuments([]); setNotifications([]); setReconciliationItems([]);
        setDataReady(true);
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [loadUserData]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", preferences.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", preferences.theme === "dark" ? "#0B1020" : "#F3F6FA");
    try {
      localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({
        theme: preferences.theme, sidebarCollapsed: preferences.sidebarCollapsed,
        dateFormat: preferences.dateFormat, notificationsBills: preferences.notificationsBills,
        notificationsBudgets: preferences.notificationsBudgets,
        showPipOnAppPages: preferences.showPipOnAppPages,
      }));
    } catch { /* Browser privacy mode may block preferences storage. */ }
  }, [preferences]);

  const effectivePreferences = useMemo(() => ({
    ...preferences,
    profileName: String(user?.user_metadata?.full_name ?? ""),
    profileEmail: user?.email ?? "",
    pipDisplayName: typeof user?.user_metadata?.pip_display_name === "string" && user.user_metadata.pip_display_name.trim()
      ? user.user_metadata.pip_display_name.trim()
      : "Pip",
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
  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + "/auth/callback" },
    });
    if (error) throw error;
    return Boolean(data.session);
  }, []);
  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const updateFinancialProfile = useCallback(async (profile: FinancialPlanningProfile) => {
    if (!user) throw new Error("Sign in to update your money-planning details.");
    if (profile.availableBalanceMinor !== null && (!Number.isSafeInteger(profile.availableBalanceMinor) || profile.availableBalanceMinor < 0)) {
      throw new Error("Enter a valid available balance.");
    }
    if (profile.availableBalanceMinor !== null && !profile.balanceAsOfDate) {
      throw new Error("Choose the date for your available-balance figure.");
    }
    if (profile.salaryPaydayDay !== null && (!Number.isInteger(profile.salaryPaydayDay) || profile.salaryPaydayDay < 1 || profile.salaryPaydayDay > 31)) {
      throw new Error("Salary payday must be between 1 and 31.");
    }
    if (profile.expectedSalaryMinor !== null && (!Number.isSafeInteger(profile.expectedSalaryMinor) || profile.expectedSalaryMinor <= 0)) {
      throw new Error("Enter a valid expected monthly salary.");
    }
    if (!Number.isSafeInteger(profile.minimumReserveMinor) || profile.minimumReserveMinor < 0) {
      throw new Error("Your minimum reserve cannot be negative.");
    }
    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      available_balance_minor: profile.availableBalanceMinor,
      balance_as_of_date: profile.availableBalanceMinor === null ? null : profile.balanceAsOfDate,
      minimum_reserve_minor: profile.minimumReserveMinor,
      salary_payday_day: profile.salaryPaydayDay,
      expected_salary_minor: profile.expectedSalaryMinor,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (error) throw error;
    setFinancialProfile(profile);
  }, [user]);



  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => setPreferences((prev) => ({ ...prev, ...patch })), []);
  const toggleTheme = useCallback(() => setPreferences((prev) => ({ ...prev, theme: prev.theme === "dark" ? "light" : "dark" })), []);
  const openQuickAdd = useCallback((tab: TransactionType = "expense", presetCategory?: string) => setQuickAdd({ open: true, defaultTab: tab, presetCategory }), []);
  const closeQuickAdd = useCallback(() => setQuickAdd((prev) => ({ ...prev, open: false, presetCategory: undefined })), []);

  const addTransaction = useCallback(async (input: Omit<Transaction, "id">) => {
    if (!user) throw new Error("Sign in to save transactions.");
    const created = { ...input, id: makeId() };
    const { data, error } = await supabase
      .from("transactions")
      .insert(transactionRow(created, user.id))
      .select()
      .single();

    if (error) {
      setDataError(error.message);
      if (created.receiptPath) await supabase.storage.from("finpilot-receipts").remove([created.receiptPath]);
      throw error;
    }
    if (!data) throw new Error("FinPilot could not confirm that this entry was saved.");

    const saved = mapTransaction(data);
    setTransactions((prev) => [saved, ...prev]);
    setIsEmptyFreshMode(false);
    setDataError("");
    return saved;
  }, [user]);

  const uploadReceipt = useCallback(async (
    file: File,
    onProgress?: (progress: number) => void,
  ) => {
    if (!user) throw new Error("Sign in to upload a receipt.");
    if (!supabaseUrl || !supabasePublishableKey) throw new Error("Receipt storage is not configured.");

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    let session = sessionData.session;
    if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 30_000)) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
      session = refreshed.data.session;
    }
    if (!session) throw new Error("Your session has expired. Sign in again to upload this receipt.");

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "receipt";
    const path = `${user.id}/${makeId()}-${safeName}`;
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/finpilot-receipts/${encodedPath}`;

    onProgress?.(0);
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", endpoint);
      xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
      xhr.setRequestHeader("apikey", supabasePublishableKey);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        }
      });
      xhr.addEventListener("load", () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve();
          return;
        }
        let message = `Receipt upload failed (HTTP ${xhr.status}).`;
        try {
          const response = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          message = response.message || response.error || message;
        } catch {
          // Keep the HTTP status message if the response is not JSON.
        }
        reject(new Error(message));
      });
      xhr.addEventListener("error", () => reject(new Error("Network error while uploading the receipt. Check your connection and try again.")));
      xhr.addEventListener("abort", () => reject(new Error("Receipt upload was cancelled.")));
      xhr.send(file);
    });

    return path;
  }, [user]);

  const updateProfile = useCallback(async (fullName: string) => {
    if (!user) throw new Error("Sign in to update your profile.");
    const cleanName = fullName.trim().replace(/\s+/g, " ");
    if (!cleanName || cleanName.length > 60) throw new Error("Enter a name between 1 and 60 characters.");
    const { error: profileError } = await supabase.from("profiles").update({ full_name: cleanName }).eq("id", user.id);
    if (profileError) throw profileError;
    const { error } = await supabase.auth.updateUser({ data: { full_name: cleanName } });
    if (error) throw error;
    const { data, error: refreshError } = await supabase.auth.getUser();
    if (refreshError) throw refreshError;
    if (data.user) setUser(data.user);
  }, [user]);

  const updatePipDisplayName = useCallback(async (displayName: string) => {
    if (!user) throw new Error("Sign in to rename your money guide.");
    const cleanName = displayName.trim().replace(/\s+/g, " ");
    if (!cleanName || cleanName.length > 24) throw new Error("Choose a name between 1 and 24 characters.");
    const { error } = await supabase.auth.updateUser({ data: { pip_display_name: cleanName } });
    if (error) throw error;
    const { data, error: refreshError } = await supabase.auth.getUser();
    if (refreshError) throw refreshError;
    if (data.user) setUser(data.user);
  }, [user]);

  const uploadAvatar = useCallback(async (file: File) => {
    if (!user) throw new Error("Sign in to upload a profile photo.");
    if (!file.type.startsWith("image/") || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
      throw new Error("Choose a JPG, PNG or WEBP profile photo.");
    }
    if (file.size > 2 * 1024 * 1024) throw new Error("Profile photos must be 2 MB or smaller.");
    const oldPath = typeof user.user_metadata?.avatar_path === "string" ? user.user_metadata.avatar_path : null;
    const path = await uploadReceipt(file);
    const { error } = await supabase.auth.updateUser({ data: { avatar_path: path } });
    if (error) {
      await supabase.storage.from("finpilot-receipts").remove([path]);
      throw error;
    }
    const { data, error: refreshError } = await supabase.auth.getUser();
    if (refreshError) throw refreshError;
    if (data.user) setUser(data.user);
    if (oldPath && oldPath !== path && oldPath.startsWith(user.id + "/")) {
      await supabase.storage.from("finpilot-receipts").remove([oldPath]);
    }
    return path;
  }, [user, uploadReceipt]);

  const deleteAccount = useCallback(async () => {
    if (!user) throw new Error("Sign in before deleting your account.");
    const { data, error } = await supabase.functions.invoke("delete-account", {
      body: { confirmation: "DELETE" },
    });
    if (error) throw error;
    if (!data?.ok || !data?.deleted) throw new Error(data?.error || "The server did not confirm account deletion.");
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) throw signOutError;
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

  const updateTransaction = useCallback(async (id: string, patch: Partial<Transaction>) => {
    if (!user) throw new Error("Sign in to update this entry.");
    const { data, error } = await supabase
      .from("transactions")
      .update(transactionPatch(patch))
      .eq("id", id as `${string}-${string}-${string}-${string}-${string}`)
      .eq("user_id", user.id)
      .select()
      .single();
    if (error) {
      setDataError(error.message);
      throw error;
    }
    if (!data) throw new Error("FinPilot could not confirm the updated entry.");
    const saved = mapTransaction(data);
    setTransactions((prev) => prev.map((tx) => tx.id === id ? saved : tx));
    setDataError("");
  }, [user]);

  const deleteTransaction = useCallback(async (id: string) => {
    if (!user) throw new Error("Sign in to delete this entry.");
    const removed = transactions.find((tx) => tx.id === id) ?? null;
    if (!removed) return null;
    const { data, error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id as `${string}-${string}-${string}-${string}-${string}`)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) {
      setDataError(error.message);
      throw error;
    }
    if (!data) throw new Error("This entry was not found. Refresh your activity and try again.");
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    setDataError("");
    if (removed.receiptPath) void supabase.storage.from("finpilot-receipts").remove([removed.receiptPath]);
    return removed;
  }, [transactions, user]);

  const restoreTransaction = useCallback(async (tx: Transaction) => {
    if (!user) throw new Error("Sign in to restore this entry.");
    const { data, error } = await supabase
      .from("transactions")
      .insert(transactionRow(tx, user.id))
      .select()
      .single();
    if (error) {
      setDataError(error.message);
      throw error;
    }
    if (!data) throw new Error("FinPilot could not confirm that this entry was restored.");
    setTransactions((prev) => [mapTransaction(data), ...prev]);
    setDataError("");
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

  const addCommitment = useCallback(async (item: Omit<Commitment, "id" | "history">) => {
    if (!user) throw new Error("Sign in to save a bill.");
    const created: Commitment = { ...item, id: makeId(), history: [] };
    const { data, error } = await supabase.from("commitments").insert(commitmentRow(created, user.id)).select().single();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("FinPilot could not confirm that this bill was saved.");
    const saved = mapCommitment(data);
    setCommitments((prev) => [saved, ...prev]);
    setDataError("");
    return saved;
  }, [user]);

  const updateCommitment = useCallback(async (id: string, patch: Partial<Commitment>) => {
    if (!user) throw new Error("Sign in to update this bill.");
    const { data, error } = await supabase.from("commitments").update(commitmentPatch(patch))
      .eq("id", id as `${string}-${string}-${string}-${string}-${string}`).eq("user_id", user.id).select().single();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("FinPilot could not confirm the updated bill.");
    const saved = mapCommitment(data);
    setCommitments((prev) => prev.map((item) => item.id === id ? saved : item));
    setDataError("");
  }, [user]);

  const setCommitmentStatus = useCallback(async (id: string, status: CommitmentStatus) => {
    await updateCommitment(id, { status });
  }, [updateCommitment]);

  const updateReconciliationItem = useCallback((id: string, patch: Partial<ReconciliationItem>) => setReconciliationItems((prev) => prev.map((x) => x.id === id ? { ...x, ...patch } : x)), []);
  const resolveReconciliationStatus = useCallback((id: string, status: ReconciliationStatus, note?: string) => setReconciliationItems((prev) => prev.map((x) => x.id === id ? { ...x, status, resolved: status === "matched", whatChanged: note ?? x.whatChanged } : x)), []);

  const upsertBudget = useCallback(async (category: string, limitMinor: number, monthKey = activeMonth) => {
    if (!user) throw new Error("Sign in to save a spending limit.");
    const existing = budgets.find((item) => item.category === category && item.monthKey === monthKey);
    const id = existing?.id ?? makeId();
    const { data, error } = await supabase.from("budgets")
      .upsert({ id, user_id: user.id, category, limit_minor: limitMinor, month_key: monthKey }, { onConflict: "user_id,category,month_key" })
      .select().single();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("FinPilot could not confirm that the spending limit was saved.");
    const saved = mapBudget(data);
    setBudgets((prev) => [...prev.filter((item) => item.id !== id && !(item.category === category && item.monthKey === monthKey)), saved]);
    setDataError("");
  }, [activeMonth, budgets, user]);

  const removeBudget = useCallback(async (id: string) => {
    if (!user) throw new Error("Sign in to remove this spending limit.");
    const { data, error } = await supabase.from("budgets").delete()
      .eq("id", id as `${string}-${string}-${string}-${string}-${string}`).eq("user_id", user.id)
      .select("id").maybeSingle();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("This spending limit was not found. Refresh and try again.");
    setBudgets((prev) => prev.filter((item) => item.id !== id));
    setDataError("");
  }, [user]);

  const addGoal = useCallback(async (goal: Omit<SavingsGoal, "id">) => {
    if (!user) throw new Error("Sign in to create a savings goal.");
    const created = { ...goal, id: makeId() };
    const { data, error } = await supabase.from("savings_goals").insert(goalRow(created, user.id)).select().single();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("FinPilot could not confirm that your savings goal was created.");
    const saved = mapGoal(data);
    setGoals((prev) => [saved, ...prev]);
    setDataError("");
    return saved;
  }, [user]);

  const updateGoal = useCallback(async (id: string, patch: Partial<SavingsGoal>) => {
    if (!user) throw new Error("Sign in to update this savings goal.");
    const { data, error } = await supabase.from("savings_goals").update(goalPatch(patch))
      .eq("id", id as `${string}-${string}-${string}-${string}-${string}`).eq("user_id", user.id)
      .select().single();
    if (error) { setDataError(error.message); throw error; }
    if (!data) throw new Error("FinPilot could not confirm the savings goal update.");
    const saved = mapGoal(data);
    setGoals((prev) => prev.map((item) => item.id === id ? saved : item));
    setDataError("");
  }, [user]);

  const addDocumentPreview = useCallback((doc: Omit<DocumentAttachment, "id">) => {
    const created = { ...doc, id: makeId() }; setDocuments((prev) => [created, ...prev]); return created;
  }, []);
  const removeDocumentPreview = useCallback((id: string) => setDocuments((prev) => prev.filter((d) => d.id !== id)), []);
  const markAllNotificationsRead = useCallback(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))), []);
  const clearForFreshStart = useCallback(async () => {
    if (!user) throw new Error("Sign in to delete your records.");
    const results = await Promise.all([
      supabase.from("transactions").delete().eq("user_id", user.id),
      supabase.from("commitments").delete().eq("user_id", user.id),
      supabase.from("budgets").delete().eq("user_id", user.id),
      supabase.from("savings_goals").delete().eq("user_id", user.id),
    ]);
    const failed = results.find((result) => result.error);
    if (failed?.error) {
      setDataError(failed.error.message);
      await loadUserData(user.id);
      setDataError(failed.error.message);
      throw failed.error;
    }
    setTransactions([]);
    setCommitments([]);
    setBudgets([]);
    setGoals([]);
    setDocuments([]);
    setReconciliationItems([]);
    setNotifications([]);
    setIsEmptyFreshMode(true);
    setDataError("");
  }, [loadUserData, user]);

  return (
    <FinPilotContext.Provider value={{
      user, authReady, dataReady, dataError, signIn, signUp, signOut, updateProfile, updatePipDisplayName, uploadAvatar, deleteAccount, financialProfile, updateFinancialProfile,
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
