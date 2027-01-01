import type { ReactNode } from "react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createDemoDataset,
  DEFAULT_PREFERENCES,
} from "../../data/demo/demoData";
import { getCurrentMonthKey, shiftMonthKey } from "../../lib/dates";
import type {
  AppNotification,
  AppPreferences,
  Budget,
  Commitment,
  CommitmentStatus,
  DocumentAttachment,
  ReconciliationItem,
  ReconciliationStatus,
  SavingsGoal,
  Transaction,
  TransactionType,
} from "../../types/finance";
import { FinPilotContext, type QuickAddState } from "./FinPilotContext";

const UI_PREFS_STORAGE_KEY = "finpilot_ui_prefs_v1";

function loadUiPreferences(): AppPreferences {
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      theme: parsed.theme === "light" ? "light" : "dark",
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      dateFormat:
        parsed.dateFormat === "dd_mm_yyyy" || parsed.dateFormat === "yyyy_mm_dd"
          ? parsed.dateFormat
          : "dd_mmm_yyyy",
      notificationsBills:
        typeof parsed.notificationsBills === "boolean"
          ? parsed.notificationsBills
          : DEFAULT_PREFERENCES.notificationsBills,
      notificationsBudgets:
        typeof parsed.notificationsBudgets === "boolean"
          ? parsed.notificationsBudgets
          : DEFAULT_PREFERENCES.notificationsBudgets,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      demoBannerDismissed: Boolean(parsed.demoBannerDismissed),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function FinPilotProvider({ children }: { children: ReactNode }) {
  const initialData = useMemo(() => createDemoDataset(), []);
  const currentMonth = useMemo(() => getCurrentMonthKey(), []);

  const [transactions, setTransactions] = useState<Transaction[]>(
    initialData.transactions
  );
  const [commitments, setCommitments] = useState<Commitment[]>(
    initialData.commitments
  );
  const [reconciliationItems, setReconciliationItems] = useState<
    ReconciliationItem[]
  >(initialData.reconciliationItems);
  const [budgets, setBudgets] = useState<Budget[]>(initialData.budgets);
  const [goals, setGoals] = useState<SavingsGoal[]>(initialData.goals);
  const [documents, setDocuments] = useState<DocumentAttachment[]>(
    initialData.documents
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(
    initialData.notifications
  );
  const [isEmptyFreshMode, setIsEmptyFreshMode] = useState(false);

  const [activeMonth, setActiveMonth] = useState<string>(currentMonth);
  const [globalSearch, setGlobalSearch] = useState("");
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadUiPreferences()
  );

  const [quickAdd, setQuickAdd] = useState<QuickAddState>({
    open: false,
    defaultTab: "expense",
  });
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", preferences.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        "content",
        preferences.theme === "dark" ? "#0B1220" : "#F4F7FA"
      );
    }
    try {
      window.localStorage.setItem(
        UI_PREFS_STORAGE_KEY,
        JSON.stringify({
          theme: preferences.theme,
          sidebarCollapsed: preferences.sidebarCollapsed,
          dateFormat: preferences.dateFormat,
          notificationsBills: preferences.notificationsBills,
          notificationsBudgets: preferences.notificationsBudgets,
          onboardingCompleted: preferences.onboardingCompleted,
          demoBannerDismissed: preferences.demoBannerDismissed,
        })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [preferences]);

  const availableMonths = useMemo(() => {
    const base = [
      currentMonth,
      shiftMonthKey(currentMonth, -1),
      shiftMonthKey(currentMonth, -2),
    ];
    const extra = new Set<string>(base);
    for (const tx of transactions) {
      if (/^\d{4}-\d{2}/.test(tx.date)) {
        extra.add(tx.date.slice(0, 7));
      }
    }
    return Array.from(extra).sort((a, b) => b.localeCompare(a));
  }, [currentMonth, transactions]);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }, []);

  const openQuickAdd = useCallback(
    (tab: TransactionType = "expense", presetCategory?: string) => {
      setQuickAdd({ open: true, defaultTab: tab, presetCategory });
    },
    []
  );

  const closeQuickAdd = useCallback(() => {
    setQuickAdd((prev) => ({ ...prev, open: false, presetCategory: undefined }));
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, "id">) => {
    const created: Transaction = {
      ...tx,
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setTransactions((prev) => [created, ...prev]);
    setIsEmptyFreshMode(false);
    return created;
  }, []);

  const addTransactionsBatch = useCallback((txs: Omit<Transaction, "id">[]) => {
    const now = Date.now();
    const created: Transaction[] = txs.map((tx, idx) => ({
      ...tx,
      id: `tx-imp-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    }));
    setTransactions((prev) => [...created, ...prev]);
    setIsEmptyFreshMode(false);
    return created;
  }, []);

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === id ? { ...tx, ...patch } : tx))
      );
    },
    []
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      let deleted: Transaction | null = null;
      setTransactions((prev) => {
        deleted = prev.find((tx) => tx.id === id) ?? null;
        return prev.filter((tx) => tx.id !== id);
      });
      return deleted;
    },
    []
  );

  const restoreTransaction = useCallback((tx: Transaction) => {
    setTransactions((prev) => [tx, ...prev]);
  }, []);

  const removeTransactionsByIds = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    setTransactions((prev) => prev.filter((tx) => !idSet.has(tx.id)));
  }, []);

  const addCommitment = useCallback(
    (item: Omit<Commitment, "id" | "history">) => {
      const created: Commitment = {
        ...item,
        id: `com-${Date.now()}`,
        history: [],
      };
      setCommitments((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateCommitment = useCallback(
    (id: string, patch: Partial<Commitment>) => {
      setCommitments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
      );
    },
    []
  );

  const setCommitmentStatus = useCallback(
    (id: string, status: CommitmentStatus) => {
      setCommitments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status } : c))
      );
    },
    []
  );

  const updateReconciliationItem = useCallback(
    (id: string, patch: Partial<ReconciliationItem>) => {
      setReconciliationItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const resolveReconciliationStatus = useCallback(
    (id: string, status: ReconciliationStatus, note?: string) => {
      setReconciliationItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                resolved: status === "matched",
                whatChanged: note ?? item.whatChanged,
                whatYouCanDo:
                  status === "matched"
                    ? "Marked as reviewed in this demo session."
                    : item.whatYouCanDo,
              }
            : item
        )
      );
    },
    []
  );

  const upsertBudget = useCallback(
    (category: string, limitMinor: number, monthKey = activeMonth) => {
      setBudgets((prev) => {
        const existing = prev.find(
          (b) => b.category === category && b.monthKey === monthKey
        );
        if (existing) {
          return prev.map((b) =>
            b.id === existing.id ? { ...b, limitMinor } : b
          );
        }
        return [
          ...prev,
          {
            id: `bud-${Date.now()}`,
            category,
            limitMinor,
            monthKey,
          },
        ];
      });
    },
    [activeMonth]
  );

  const removeBudget = useCallback((id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addGoal = useCallback((goal: Omit<SavingsGoal, "id">) => {
    const created: SavingsGoal = {
      ...goal,
      id: `goal-${Date.now()}`,
    };
    setGoals((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateGoal = useCallback((id: string, patch: Partial<SavingsGoal>) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, ...patch } : g))
    );
  }, []);

  const addDocumentPreview = useCallback(
    (doc: Omit<DocumentAttachment, "id">) => {
      const created: DocumentAttachment = {
        ...doc,
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setDocuments((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const removeDocumentPreview = useCallback((id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetDemoDataset = useCallback(() => {
    const fresh = createDemoDataset();
    setTransactions(fresh.transactions);
    setCommitments(fresh.commitments);
    setReconciliationItems(fresh.reconciliationItems);
    setBudgets(fresh.budgets);
    setGoals(fresh.goals);
    setDocuments(fresh.documents);
    setNotifications(fresh.notifications);
    setActiveMonth(currentMonth);
    setIsEmptyFreshMode(false);
  }, [currentMonth]);

  const clearForFreshStart = useCallback(() => {
    setTransactions([]);
    setCommitments([]);
    setReconciliationItems([]);
    setBudgets([]);
    setGoals([]);
    setDocuments([]);
    setNotifications([]);
    setIsEmptyFreshMode(true);
  }, []);

  return (
    <FinPilotContext.Provider
      value={{
        transactions,
        commitments,
        reconciliationItems,
        budgets,
        goals,
        documents,
        notifications,
        isEmptyFreshMode,
        activeMonth,
        setActiveMonth,
        availableMonths,
        globalSearch,
        setGlobalSearch,
        quickAdd,
        openQuickAdd,
        closeQuickAdd,
        onboardingOpen,
        setOnboardingOpen,
        preferences,
        updatePreferences,
        toggleTheme,
        addTransaction,
        addTransactionsBatch,
        updateTransaction,
        deleteTransaction,
        restoreTransaction,
        removeTransactionsByIds,
        addCommitment,
        updateCommitment,
        setCommitmentStatus,
        updateReconciliationItem,
        resolveReconciliationStatus,
        upsertBudget,
        removeBudget,
        addGoal,
        updateGoal,
        addDocumentPreview,
        removeDocumentPreview,
        markAllNotificationsRead,
        resetDemoDataset,
        clearForFreshStart,
      }}
    >
      {children}
    </FinPilotContext.Provider>
  );
}
