import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  FileUp,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { EmptyState } from "../../components/feedback/EmptyState";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Drawer } from "../../components/ui/Drawer";
import { Field, SelectField, TextareaField } from "../../components/ui/Field";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { calculateTransactionTotals } from "../../lib/calculations";
import { getLoanOutstandingMinor, isLoanExpense, isLoanRepayment } from "../assistant/loan-tracking";
import { formatDisplayDate, formatMonthLabel } from "../../lib/dates";
import {
  formatMoney,
  formatPaiseForInput,
  parseRupeesToPaise,
  PAYMENT_METHOD_LABELS,
  SOURCE_LABELS,
  VERIFICATION_LABELS,
} from "../../lib/formatters";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../lib/validation";
import type {
  PaymentMethod,
  Transaction,
  TransactionSource,
  TransactionType,
} from "../../types/finance";

type SortMode = "newest" | "oldest" | "highest" | "lowest";


export function TransactionsPage() {
  const { id: routeTxId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const {
    transactions,
    activeMonth,
    setActiveMonth,
    availableMonths,
    globalSearch,
    setGlobalSearch,
    openQuickAdd,
    updateTransaction,
    deleteTransaction,
    restoreTransaction,
    preferences,
  } = useFinPilot();
  const { pushToast } = useToast();

  // Filters
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [dateFilter, setDateFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | TransactionSource>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  // Detail / Edit / Delete state
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit form fields
  const [editAmount, setEditAmount] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editMethod, setEditMethod] = useState<PaymentMethod>("cash");
  const [editMerchant, setEditMerchant] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState("");

  const effectiveSelectedId = routeTxId ?? selectedTxId;
  const monthFilter = showAllMonths ? "all" : activeMonth;

  const selectedTx: Transaction | null = useMemo(
    () => transactions.find((tx) => tx.id === effectiveSelectedId) ?? null,
    [transactions, effectiveSelectedId]
  );

  const openDetail = (tx: Transaction) => {
    setSelectedTxId(tx.id);
    setEditing(false);
    setConfirmDelete(false);
    setEditError("");
  };

  const closeDetail = () => {
    setSelectedTxId(null);
    setEditing(false);
    setConfirmDelete(false);
    if (routeTxId) {
      navigate("/app/transactions", { replace: true });
    }
  };

  const startEditing = (tx: Transaction) => {
    setEditAmount(formatPaiseForInput(tx.amountMinor));
    setEditDescription(tx.description);
    setEditCategory(tx.category);
    setEditDate(tx.date);
    setEditMethod(tx.paymentMethod);
    setEditMerchant(tx.merchant ?? "");
    setEditNote(tx.note ?? "");
    setEditError("");
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTx || isSavingEdit) return;
    const minor = parseRupeesToPaise(editAmount);
    if (minor === null) { setEditError("Please enter a valid positive amount."); return; }
    if (!editDescription.trim()) { setEditError("Please enter a short description."); return; }

    setIsSavingEdit(true);
    try {
      await updateTransaction(selectedTx.id, {
        amountMinor: minor,
        description: editDescription.trim(),
        category: editCategory,
        date: editDate,
        paymentMethod: editMethod,
        merchant: editMerchant.trim() || undefined,
        note: editNote.trim() || undefined,
      });
      setEditing(false);
      pushToast({ tone: "success", title: "Transaction updated", description: `${editDescription.trim()} (${formatMoney(minor)}) saved.` });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "FinPilot could not update this entry.";
      setEditError(message);
      pushToast({ tone: "error", title: "Entry not updated", description: message });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTx || isDeleting) return;
    setIsDeleting(true);
    try {
      const removed = await deleteTransaction(selectedTx.id);
      closeDetail();
      if (removed) {
        pushToast({
          tone: "success",
          title: "Entry deleted",
          description: `${removed.description} (${formatMoney(removed.amountMinor)}) removed from your account.`,
          actionLabel: "Undo",
          onAction: () => {
            void restoreTransaction(removed).then(() => {
              pushToast({ tone: "success", title: "Entry restored", description: "The entry was added back to your activity." });
            }).catch((error: unknown) => {
              pushToast({ tone: "error", title: "Could not restore entry", description: error instanceof Error ? error.message : "Please try again." });
            });
          },
        });
      }
    } catch (cause) {
      pushToast({ tone: "error", title: "Entry not deleted", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsDeleting(false);
    }
  };

  const allCategories = useMemo(() => {
    const set = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);
    for (const tx of transactions) set.add(tx.category);
    return Array.from(set);
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (monthFilter !== "all" && !tx.date.startsWith(monthFilter)) return false;
      if (dateFilter && tx.date !== dateFilter) return false;
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category !== categoryFilter) return false;
      if (methodFilter !== "all" && tx.paymentMethod !== methodFilter) return false;
      if (sourceFilter !== "all" && tx.source !== sourceFilter) return false;
      if (q) {
        const haystack = `${tx.description} ${tx.merchant ?? ""} ${tx.loanRecipient ?? ""} ${tx.category} ${
          tx.note ?? ""
        }`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === "newest") return b.date.localeCompare(a.date);
      if (sortMode === "oldest") return a.date.localeCompare(b.date);
      if (sortMode === "highest") return b.amountMinor - a.amountMinor;
      return a.amountMinor - b.amountMinor;
    });

    return list;
  }, [
    transactions,
    monthFilter,
    dateFilter,
    typeFilter,
    categoryFilter,
    methodFilter,
    sourceFilter,
    globalSearch,
    sortMode,
  ]);

  const totals = useMemo(() => calculateTransactionTotals(filtered), [filtered]);

  const clearFilters = () => {
    setGlobalSearch("");
    setDateFilter("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setMethodFilter("all");
    setSourceFilter("all");
    setShowAllMonths(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Guidance & Quick Actions */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Everyday spending & money received
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Record cash purchases, digital payments, and income in one place.{" "}
            <strong className="text-[var(--text-primary)]">
              No receipt? No problem—cash expenses save without one.
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/app/documents">
            <Button variant="secondary" size="sm">
              <FileUp className="h-4 w-4" />
              Import statement
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openQuickAdd("income")}
          >
            Add money received
          </Button>
          <Button variant="primary" onClick={() => openQuickAdd("expense")}>
            <Plus className="h-4 w-4" />
            Add expense
          </Button>
        </div>
      </section>

      {/* Summary Strip */}
      <section
        aria-label="Filtered transaction totals"
        className="grid grid-cols-2 gap-3 lg:grid-cols-5"
      >
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Total spent
          </span>
          <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
            {formatMoney(totals.spentMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Money received
          </span>
          <p className="mt-1 text-lg font-semibold text-[var(--success)] tabular-nums sm:text-xl">
            {formatMoney(totals.receivedMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">Loan repayments</span>
          <p className="mt-1 text-lg font-semibold text-[var(--success)] tabular-nums sm:text-xl">{formatMoney(totals.loanRepaymentsMinor)}</p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Cash expenses
          </span>
          <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
            {formatMoney(totals.cashSpentMinor)}
          </p>
        </Card>
        <Card padding="sm">
          <span className="text-xs text-[var(--text-secondary)]">
            Digital expenses
          </span>
          <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
            {formatMoney(totals.digitalSpentMinor)}
          </p>
        </Card>
      </section>

      {/* Filters */}
      <Card padding="sm" className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search description, shop, note..."
              aria-label="Search transactions"
              className="h-10 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => {
              if (e.target.value === "all") {
                setShowAllMonths(true);
              } else {
                setShowAllMonths(false);
                setActiveMonth(e.target.value);
              }
            }}
            className="h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="all">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="all">All categories</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort transactions"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Sort: Oldest first</option>
            <option value="highest">Sort: Highest amount</option>
            <option value="lowest">Sort: Lowest amount</option>
          </select>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter by money in or out"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | TransactionType)
            }
            className="h-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All entries (Spent &amp; Received)</option>
            <option value="expense">Money out (Expenses)</option>
            <option value="income">Money in (Received)</option>
          </select>

          <select
            aria-label="Filter by payment method"
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter(e.target.value as "all" | PaymentMethod)
            }
            className="h-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All payment methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="other">Other</option>
          </select>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as "all" | TransactionSource)
            }
            className="h-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All sources</option>
            <option value="manual">Manual entry</option>
            <option value="statement">Statement import</option>
            <option value="receipt">Receipt supported</option>
          </select>

          <input
            type="date"
            aria-label="Filter by specific date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] px-3 text-xs text-[var(--text-primary)]"
          />

          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      </Card>

      {/* Transaction List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-5 w-5" />}
          title="No matching transactions"
          description="Try clearing a filter, or add a new cash or digital expense right now."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button variant="secondary" onClick={clearFilters}>
                Reset filters
              </Button>
              <Button variant="primary" onClick={() => openQuickAdd("expense")}>
                Add expense
              </Button>
            </div>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card padding="none" className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-soft)] text-xs font-medium text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => openDetail(tx)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openDetail(tx);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-[var(--surface-hover)]/60"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            tx.type === "income"
                              ? "bg-[var(--success-soft)] text-[var(--success)]"
                              : "bg-[var(--surface-soft)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {tx.type === "income" ? (
                            <ArrowDownRight className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--text-primary)]">
                            {tx.description}
                          </p>
                          {(tx.merchant || tx.possibleDuplicate) && (
                            <p className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                              {tx.merchant && <span>{tx.merchant}</span>}
                              {tx.possibleDuplicate && (
                                <span className="inline-flex items-center gap-1 text-[var(--warning)]">
                                  <AlertTriangle className="h-3 w-3" />
                                  Possible duplicate
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {tx.category}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {formatDisplayDate(tx.date, preferences.dateFormat)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        tone={
                          tx.source === "receipt"
                            ? "emerald"
                            : tx.source === "statement"
                            ? "info"
                            : "neutral"
                        }
                      >
                        {SOURCE_LABELS[tx.source]}
                      </StatusBadge>
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === "income"
                          ? "text-[var(--success)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.type === "income" ? "+" : ""}
                      {formatMoney(tx.amountMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((tx) => (
              <Card
                key={tx.id}
                padding="sm"
                interactive
                onClick={() => openDetail(tx)}
                className="cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {tx.description}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {tx.category} · {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      tx.type === "income"
                        ? "text-[var(--success)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {tx.type === "income" ? "+" : ""}
                    {formatMoney(tx.amountMinor)}
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <span>{formatDisplayDate(tx.date, preferences.dateFormat)}</span>
                  <div className="flex items-center gap-1.5">
                    {tx.possibleDuplicate && (
                      <StatusBadge tone="amber">Possible duplicate</StatusBadge>
                    )}
                    <StatusBadge
                      tone={
                        tx.source === "receipt"
                          ? "emerald"
                          : tx.source === "statement"
                          ? "info"
                          : "neutral"
                      }
                    >
                      {SOURCE_LABELS[tx.source]}
                    </StatusBadge>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Detail / Edit Drawer */}
      <Drawer
        open={Boolean(selectedTx)}
        onClose={closeDetail}
        title={editing ? "Edit transaction" : "Transaction details"}
        subtitle={
          selectedTx
            ? `${SOURCE_LABELS[selectedTx.source]} · ${
                VERIFICATION_LABELS[selectedTx.verificationStatus]
              }`
            : undefined
        }
      >
        {selectedTx && !editing && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4">
              <span className="text-xs text-[var(--text-secondary)]">
                {selectedTx.type === "income" ? "Money received" : "Expense amount"}
              </span>
              <p
                className={`mt-1 text-3xl font-semibold tabular-nums ${
                  selectedTx.type === "income"
                    ? "text-[var(--success)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {selectedTx.type === "income" ? "+" : ""}
                {formatMoney(selectedTx.amountMinor)}
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                {selectedTx.description}
              </p>
            </div>

            {isLoanExpense(selectedTx) && (
              <div className="rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)]/40 p-3.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Loan tracking</p>
                <div className="mt-2 flex items-center justify-between gap-3 text-sm"><span className="text-[var(--text-secondary)]">Given to</span><span className="font-medium text-[var(--text-primary)]">{selectedTx.loanRecipient || "Not specified"}</span></div>
                <div className="mt-1.5 flex items-center justify-between gap-3 text-sm"><span className="text-[var(--text-secondary)]">Outstanding</span><span className="font-semibold tabular-nums text-[var(--text-primary)]">{formatMoney(getLoanOutstandingMinor(selectedTx, transactions))}</span></div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">{selectedTx.loanRepaymentExpectation === "expected" ? `Repayment expected${selectedTx.loanExpectedRepaymentDate ? ` by ${selectedTx.loanExpectedRepaymentDate}` : "; date not set"}` : selectedTx.loanRepaymentExpectation === "not_expected" ? "No repayment expected" : "Repayment expectation: not sure"}</p>
              </div>
            )}
            {isLoanRepayment(selectedTx) && selectedTx.relatedLoanTransactionId && (
              <div className="rounded-xl border border-[var(--success)]/25 bg-[var(--success-soft)]/40 p-3 text-xs text-[var(--text-primary)]">This is a repayment linked to the original loan entry. It is not treated as earned income.</div>
            )}
            {selectedTx.possibleDuplicate && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3 text-xs text-[var(--text-primary)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
                <span>
                  This looks similar to another entry on the same day. Check if
                  you paid twice or imported a duplicate before deleting.
                </span>
              </div>
            )}

            <dl className="divide-y divide-[var(--border)] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Category</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {selectedTx.category}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Date</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {formatDisplayDate(selectedTx.date, preferences.dateFormat)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Payment method</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {PAYMENT_METHOD_LABELS[selectedTx.paymentMethod]}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Merchant / shop</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {selectedTx.merchant || "Not specified"}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Source</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {SOURCE_LABELS[selectedTx.source]}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--text-secondary)]">Evidence</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {selectedTx.hasReceipt
                    ? selectedTx.receiptFileName || "Receipt attached"
                    : "No receipt (not required)"}
                </dd>
              </div>
              {selectedTx.note && (
                <div className="py-2.5">
                  <dt className="text-[var(--text-secondary)]">Note</dt>
                  <dd className="mt-1 text-[var(--text-primary)]">
                    {selectedTx.note}
                  </dd>
                </div>
              )}
            </dl>

            {!confirmDelete ? (
              <div className="flex flex-wrap gap-2.5 border-t border-[var(--border)] pt-4">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => startEditing(selectedTx)}
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-3.5">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Remove this entry? You can undo right
                  after.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Keep it
                  </Button>
                  <Button variant="danger" size="sm" loading={isDeleting} loadingLabel="Deleting…" onClick={() => void handleDelete()}>
                    <Check className="h-3.5 w-3.5" />
                    Confirm delete
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTx && editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <Field
              label="Amount (₹)"
              inputMode="decimal"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
            />
            <Field
              label="Description"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
              >
                {(selectedTx.type === "expense"
                  ? EXPENSE_CATEGORIES
                  : INCOME_CATEGORIES
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Payment method"
                value={editMethod}
                onChange={(e) =>
                  setEditMethod(e.target.value as PaymentMethod)
                }
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="other">Other</option>
              </SelectField>
            </div>
            <Field
              label="Date"
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
            />
            <Field
              label="Merchant / shop"
              optional
              value={editMerchant}
              onChange={(e) => setEditMerchant(e.target.value)}
            />
            <TextareaField
              label="Note"
              optional
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
            {editError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {editError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" disabled={isSavingEdit} onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={isSavingEdit} loadingLabel="Saving changes…">
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
