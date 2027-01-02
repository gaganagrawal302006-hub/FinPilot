import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Info,
  ReceiptText,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field, SelectField } from "../../components/ui/Field";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ProgressBar } from "../../components/ui/ProgressBar";
import {
  evaluateCsvWithMapping,
  parseBankStatementCsv,
  parseBankStatementPdfText,
  type CsvColumnMapping,
  type CsvParseResult,
} from "../../lib/csvParser";
import { formatDisplayDate, getTodayIsoDate } from "../../lib/dates";
import { parseBillDetailsFromText, type ParsedBillDetails } from "../../lib/pdfDocumentParser";
import { extractPdfText } from "../../lib/pdfTextExtractor";
import type { Commitment } from "../../types/finance";
import {
  formatFileSize,
  formatMoney,
  PAYMENT_METHOD_LABELS,
} from "../../lib/formatters";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../lib/validation";
import { extractImageText } from "../../lib/imageOcr";
import { parseFinancialDocumentText } from "../../lib/financialDocumentParser";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB local preview safety limit

interface BillDocumentScan {
  documentId: string;
  fileName: string;
  details: ParsedBillDetails;
  pageCount: number;
  pagesWithText: number;
  hasSelectableText: boolean;
  savedToBills: boolean;
}

export function DocumentsPage() {
  const {
    transactions,
    documents,
    addTransactionsBatch,
    removeTransactionsByIds,
    addDocumentPreview,
    removeDocumentPreview,
    addCommitment,
    preferences,
    setActiveMonth,
  } = useFinPilot();
  const { pushToast } = useToast();

  // Choice mode: statement import vs bill/receipt preview
  const [mode, setMode] = useState<"statement" | "receipt">("statement");

  // Statement files are parsed in memory; only confirmed transaction rows are persisted.
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [selectedFileKind, setSelectedFileKind] = useState<"csv" | "pdf" | null>(
    null
  );
  const [selectedFileSize, setSelectedFileSize] = useState<number>(0);
  const [csvResult, setCsvResult] = useState<CsvParseResult | null>(null);
  const [fileError, setFileError] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(false);
  const [importDoneCount, setImportDoneCount] = useState<number | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isReadingStatement, setIsReadingStatement] = useState(false);

  // Bill / receipt local selection form
  const [receiptCategory, setReceiptCategory] = useState<string>(
    "Bills and utilities"
  );
  const [receiptDate, setReceiptDate] = useState<string>(getTodayIsoDate());
  const [relatedTxId, setRelatedTxId] = useState<string>("");
  const [receiptError, setReceiptError] = useState<string>("");
  const [billScans, setBillScans] = useState<BillDocumentScan[]>([]);
  const [imageScans, setImageScans] = useState<Array<{ documentId:string; fileName:string; text:string; confidence:number; details:ReturnType<typeof parseFinancialDocumentText> }>>([]);
  const [isScanningBills, setIsScanningBills] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [pdfProgressLabel, setPdfProgressLabel] = useState("");
  const [isAddingBill, setIsAddingBill] = useState(false);
  const [addingBillDocumentId, setAddingBillDocumentId] = useState<string | null>(null);

  const csvInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const resetWizard = () => {
    setWizardStep(1);
    setSelectedFileName("");
    setSelectedFileKind(null);
    setSelectedFileSize(0);
    setCsvResult(null);
    setFileError("");
    setImportDoneCount(null);
  };

  const handleStatementFile = async (file: File) => {
    setFileError("");
    setImportDoneCount(null);

    if (file.size > MAX_FILE_BYTES) {
      setFileError(
        "This file is larger than 5 MB. Please choose a smaller CSV or PDF file for browser preview."
      );
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".csv")) {
      try {
        const text = await file.text();
        const parsed = parseBankStatementCsv(text, transactions);
        if (!parsed.ok) {
          setFileError(
            parsed.errorMessage ??
              "We could not read this CSV file. Please check its formatting."
          );
          return;
        }
        setSelectedFileName(file.name);
        setSelectedFileKind("csv");
        setSelectedFileSize(file.size);
        setCsvResult(parsed);
        setWizardStep(2);
      } catch {
        setFileError(
          "We couldn't read this file in your browser. Please try another CSV."
        );
      }
      return;
    }

    if (lowerName.endsWith(".pdf")) {
      setSelectedFileName(file.name);
      setSelectedFileKind("pdf");
      setSelectedFileSize(file.size);
      setCsvResult(null);
      setIsReadingStatement(true);
      setPdfProgress(0);
      setPdfProgressLabel("Reading statement text on this device…");
      try {
        const extracted = await extractPdfText(file, (progress, pageNumber, totalPages) => {
          setPdfProgress(progress);
          setPdfProgressLabel(pageNumber === 0
            ? "Preparing PDF pages…"
            : "Reading page " + pageNumber + " of " + totalPages + "…");
        });
        if (!extracted.hasText) {
          setFileError("This PDF has no selectable text. It may be a scanned statement. FinPilot won't guess transaction rows; export it as CSV or enter transactions manually.");
          setSelectedFileKind(null);
          return;
        }
        const parsed = parseBankStatementPdfText(extracted.text, transactions);
        if (!parsed.ok) {
          setFileError(parsed.errorMessage ?? "We couldn't safely read the transaction table in this PDF. Try a CSV export.");
          setSelectedFileKind(null);
          return;
        }
        setCsvResult(parsed);
        setWizardStep(2);
      } catch (cause) {
        setFileError(cause instanceof Error ? cause.message : "FinPilot couldn't read this PDF statement on your device.");
        setSelectedFileKind(null);
      } finally {
        setIsReadingStatement(false);
        setPdfProgress(0);
        setPdfProgressLabel("");
      }
      return;
    }

    setFileError(
      "Unsupported file format. Please choose a .csv or text-based .pdf bank statement."
    );
  };

  const updateManualMapping = (patch: Partial<CsvColumnMapping>) => {
    if (!csvResult) return;
    const nextMap = { ...csvResult.mapping, ...patch };
    const updated = evaluateCsvWithMapping(
      csvResult.headers,
      csvResult.rawRows,
      nextMap,
      transactions,
      false
    );
    setCsvResult(updated);
  };

  const rowsToAdd =
    csvResult?.rows.filter((r) =>
      skipDuplicates ? !r.possibleDuplicate : true
    ) ?? [];

  const updateCsvCategory = (rowNumber: number, category: string) => {
    setCsvResult((currentResult) => currentResult ? {
      ...currentResult,
      rows: currentResult.rows.map((row) => row.rowNumber === rowNumber ? {
        ...row,
        category,
        categoryConfidence: "user_confirmed",
        needsReview: row.possibleDuplicate,
        issue: row.possibleDuplicate ? "Possible repeated transaction; check before importing" : undefined,
      } : row),
    } : currentResult);
  };
  const duplicateRows =
    csvResult?.rows.filter((r) => r.possibleDuplicate) ?? [];
  const reviewRows = rowsToAdd.filter((r) => r.needsReview);

  const detectedIncomeTotal = rowsToAdd
    .filter((r) => r.type === "income")
    .reduce((sum, r) => sum + r.amountMinor, 0);
  const detectedExpenseTotal = rowsToAdd
    .filter((r) => r.type === "expense")
    .reduce((sum, r) => sum + r.amountMinor, 0);

  const handleConfirmImport = async () => {
    if (!csvResult || rowsToAdd.length === 0 || isImporting) return;

    setIsImporting(true);
    setFileError("");
    try {
      const saved = await addTransactionsBatch(
        rowsToAdd.map((row) => ({
          type: row.type,
          amountMinor: row.amountMinor,
          currency: "INR",
          description: row.description,
          merchant: row.merchant,
          category: row.category,
          date: row.date,
          paymentMethod: row.paymentMethod,
          source: "statement",
          verificationStatus: "statement_imported",
          hasReceipt: false,
          possibleDuplicate: row.possibleDuplicate,
          note: [
            `Imported from ${selectedFileName}`,
            row.categoryConfidence === "low" ? "Category needs review" : undefined,
          ].filter(Boolean).join(" · "),
        })),
      );

      if (saved[0]?.date) setActiveMonth(saved[0].date.slice(0, 7));
      const addedIds = saved.map((transaction) => transaction.id);
      setImportDoneCount(saved.length);
      pushToast({
        tone: "success",
        title: "Transactions saved to your account",
        description: `${saved.length} entries were saved from ${selectedFileName}. The original file stayed on this device and was not uploaded.`,
        actionLabel: "Undo import",
        onAction: () => {
          void removeTransactionsByIds(addedIds).then(() => {
            setImportDoneCount(null);
            pushToast({ tone: "info", title: "Imported transactions removed" });
          }).catch((error: unknown) => {
            pushToast({
              tone: "error",
              title: "Could not undo this import",
              description: error instanceof Error ? error.message : "Please try again.",
            });
          });
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "FinPilot could not save these transactions.";
      setFileError(message);
      pushToast({ tone: "error", title: "Import was not saved", description: message });
    } finally {
      setIsImporting(false);
    }
  };

  const handleReceiptFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setReceiptError("");

    const selectedFiles = Array.from(files);
    const pdfFiles = selectedFiles.filter((file) =>
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    setIsScanningBills(selectedFiles.length > 0);

    try {
      for (const file of selectedFiles) {
        if (file.size > MAX_FILE_BYTES) {
          setReceiptError(`${file.name} exceeds 5 MB. Choose a smaller file for local preview.`);
          continue;
        }

        const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        const preview = addDocumentPreview({
          name: file.name,
          fileType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          kind: "bill_or_receipt",
          selectedDate: receiptDate,
          category: receiptCategory,
          relatedTransactionId: relatedTxId || undefined,
          previewNote: isPdf
            ? "PDF selected for private, on-device bill reading."
            : "Selected for local OCR and review. The original image is not uploaded.",
        });

        if (!isPdf) {
          try {
            setPdfProgress(0);
            setPdfProgressLabel(`Reading ${file.name} on this device…`);
            const extracted = await extractImageText(file, (progress) => {
              setPdfProgress(progress.progress);
              setPdfProgressLabel(`${progress.status} · ${file.name}`);
            });
            const details = parseFinancialDocumentText(extracted.text);
            setImageScans((current) => [...current.filter((scan) => scan.documentId !== preview.id), {
              documentId: preview.id, fileName: file.name, text: extracted.text,
              confidence: extracted.confidence, details,
            }]);
            pushToast({ tone: "success", title: "Image read locally", description: "Review the extracted text and transaction clues below. Nothing was saved." });
          } catch (error) {
            const message = error instanceof Error ? error.message : "FinPilot could not read this image.";
            setReceiptError((current) => current ? current + " " + message : message);
          }
          continue;
        }

        try {
          setPdfProgress(0);
          setPdfProgressLabel(`Preparing ${file.name}…`);
          const extracted = await extractPdfText(file, (progressValue, pageNumber, totalPages) => {
            setPdfProgress(progressValue);
            setPdfProgressLabel(pageNumber === 0
              ? `Preparing ${file.name}…`
              : `Reading page ${pageNumber} of ${totalPages} in ${file.name}`);
          });
          const details = parseBillDetailsFromText(extracted.text);
          setBillScans((current) => [
            ...current.filter((scan) => scan.documentId !== preview.id),
            {
              documentId: preview.id,
              fileName: file.name,
              details,
              pageCount: extracted.pageCount,
              pagesWithText: extracted.pagesWithText,
              hasSelectableText: extracted.hasText,
              savedToBills: false,
            },
          ]);
        } catch (error) {
          const message = error instanceof Error ? error.message : "FinPilot couldn't read this PDF on your device.";
          setReceiptError((current) => current ? `${current} ${message}` : message);
          pushToast({ tone: "error", title: "Could not read PDF", description: message });
        }
      }

      pushToast({
        tone: "info",
        title: "Files ready to review",
        description: pdfFiles.length > 0
          ? "PDF bill text was checked on this device. Review the details before adding anything to Bills."
          : "Image text was read locally. Review the extracted clues; nothing has been saved or uploaded.",
      });
    } finally {
      setIsScanningBills(false);
      setPdfProgress(0);
      setPdfProgressLabel("");
    }
  };

  const addExtractedBill = async (scan: BillDocumentScan) => {
    const { details } = scan;
    if (scan.savedToBills || isAddingBill || details.totalDueMinor === null || details.dueDate === null) return;
    setIsAddingBill(true);
    setAddingBillDocumentId(scan.documentId);

    const billName = details.merchant?.trim()
      || scan.fileName.replace(new RegExp("\\.pdf$", "i"), "").trim()
      || "Uploaded bill";

    try {
      await addCommitment({
      name: billName,
      kind: "bill",
      category: receiptCategory as Commitment["category"],
      expectedAmountMinor: details.totalDueMinor,
      amountMode: "fixed",
      frequency: "custom",
      customFrequencyLabel: "One-time bill",
      nextDueDate: details.dueDate,
      status: "active",
      merchant: details.merchant ?? undefined,
      note: [
        "Added from a PDF after user review.",
        details.invoiceNumber ? `Invoice reference: ${details.invoiceNumber}` : undefined,
        details.invoiceDate ? `Invoice date: ${details.invoiceDate}` : undefined,
        "Original PDF remains on this device only and is not stored in FinPilot.",
      ].filter(Boolean).join(" · "),
    });

    setBillScans((current) => current.map((item) =>
      item.documentId === scan.documentId ? { ...item, savedToBills: true } : item
    ));
    pushToast({
      tone: "success",
      title: "Bill added to Bills",
      description: `${billName} · ${formatMoney(details.totalDueMinor)} due ${formatDisplayDate(details.dueDate, preferences.dateFormat)}.`,
    });
    } catch (cause) {
      pushToast({
        tone: "error",
        title: "Bill not added",
        description: cause instanceof Error ? cause.message : "FinPilot could not save this bill.",
      });
    } finally {
      setIsAddingBill(false);
      setAddingBillDocumentId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Documents & statement import
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Choose whether you want to import a CSV or text-based PDF statement, or review a
          bill/receipt file.{" "}
          <strong className="text-[var(--text-primary)]">
            No bank login, OTP, or PIN is ever asked.
          </strong>
        </p>
      </section>

      {/* File privacy */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-4 py-3 text-xs text-[var(--text-primary)]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
        <span>
          <strong>Private document handling:</strong> CSV statements, text-based PDF statements and bill/receipt text are read in your browser. Only the transaction rows or bill details you confirm are saved to your account. Original files are not uploaded.
        </span>
      </div>

      {/* Clear First Choice */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("statement")}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
            mode === "statement"
              ? "border-[var(--primary)] bg-[var(--primary-soft)]"
              : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
          }`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-raised)] text-[var(--primary)]">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Import bank statement
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Review a CSV or text-based PDF statement in 3 steps and choose what to add.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode("receipt")}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
            mode === "receipt"
              ? "border-[var(--primary)] bg-[var(--primary-soft)]"
              : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
          }`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-raised)] text-[var(--primary)]">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Add a bill or receipt
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Attach a local bill or receipt preview (always optional for
              manual expenses).
            </p>
          </div>
        </button>
      </div>

      {/* Mode 1: 3-Step Statement Import Wizard */}
      {mode === "statement" && (
        <Card padding="lg" className="space-y-6">
          {/* Step Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex items-center gap-2 text-xs font-medium">
              {[
                { step: 1, label: "1. Choose file" },
                { step: 2, label: "2. Review preview" },
                { step: 3, label: "3. Confirm" },
              ].map((s) => (
                <span
                  key={s.step}
                  className={`rounded-full px-3 py-1 ${
                    wizardStep === s.step
                      ? "bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold"
                      : wizardStep > s.step
                      ? "bg-[var(--success-soft)] text-[var(--success)]"
                      : "bg-[var(--surface-soft)] text-[var(--text-muted)]"
                  }`}
                >
                  {s.label}
                </span>
              ))}
            </div>
            {wizardStep > 1 && (
              <Button variant="ghost" size="sm" onClick={resetWizard}>
                Cancel & clear file
              </Button>
            )}
          </div>

          {/* Step 1: Choose file */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  Bring in your transactions
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Choose a CSV or text-based PDF bank statement from your device. Review every detected row before adding it.
                </p>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleStatementFile(file);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                  isDragging
                    ? "border-[var(--primary)] bg-[var(--primary-soft)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-soft)]/60"
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  Drop your bank statement file here
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Accepted: <strong>.csv</strong> or text-based <strong>.pdf</strong>. Both are read locally in your browser · Max 5 MB
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <Button
                    variant="primary"
                    onClick={() => csvInputRef.current?.click()}
                  >
                    <FileUp className="h-4 w-4" />
                    Browse files
                  </Button>
                </div>

                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,.pdf"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleStatementFile(file);
                    e.target.value = "";
                  }}
                />
              </div>

              {isReadingStatement && (
                <div role="status" className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left">
                  <p className="text-xs font-medium text-[var(--text-primary)]">{pdfProgressLabel || "Reading your statement…"}</p>
                  <ProgressBar value={pdfProgress} label="Statement PDF reading progress" />
                </div>
              )}

              {fileError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-3.5 text-xs text-[var(--danger)]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Review preview */}
          {wizardStep === 2 && (selectedFileKind === "csv" || selectedFileKind === "pdf") && csvResult && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {csvResult.rows.length > 0
                      ? `We found ${csvResult.rows.length} transactions. Please review them before adding.`
                      : "Let's match the columns in your file"}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    File: {selectedFileName} ({formatFileSize(selectedFileSize)})
                  </p>
                </div>
                <StatusBadge
                  tone={csvResult.autoDetected ? "emerald" : "amber"}
                >
                  {csvResult.autoDetected
                    ? "Columns detected automatically"
                    : "Manual column check needed"}
                </StatusBadge>
              </div>

              {/* Show column mapping ONLY when auto-detection failed or needs adjustment */}
              {!csvResult.autoDetected && (
                <div className="space-y-3 rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-soft)] p-4">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    We couldn&apos;t automatically identify all columns. Tell us
                    which column has the date, description, and amount:
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <SelectField
                      label="Date column"
                      value={csvResult.mapping.dateIndex ?? ""}
                      onChange={(e) =>
                        updateManualMapping({
                          dateIndex:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">Select column</option>
                      {csvResult.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      label="Description column"
                      value={csvResult.mapping.descriptionIndex ?? ""}
                      onChange={(e) =>
                        updateManualMapping({
                          descriptionIndex:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">Optional</option>
                      {csvResult.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      label="Debit / Spent column"
                      value={csvResult.mapping.debitIndex ?? ""}
                      onChange={(e) =>
                        updateManualMapping({
                          debitIndex:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">None</option>
                      {csvResult.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      label="Credit / received column"
                      value={csvResult.mapping.creditIndex ?? ""}
                      onChange={(e) =>
                        updateManualMapping({
                          creditIndex: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">None</option>
                      {csvResult.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      label="Amount (single column)"
                      value={csvResult.mapping.amountIndex ?? ""}
                      onChange={(e) =>
                        updateManualMapping({
                          amountIndex:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">None</option>
                      {csvResult.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                </div>
              )}

              {/* Summary of detected income & expenses */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Detected expenses
                  </span>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatMoney(detectedExpenseTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Detected money received
                  </span>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--success)]">
                    {formatMoney(detectedIncomeTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Possible duplicates
                  </span>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--warning)]">
                    {duplicateRows.length}
                  </p>
                </div>
              </div>

              {duplicateRows.length > 0 && (
                <label className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span>
                    Skip {duplicateRows.length} possible duplicate{" "}
                    {duplicateRows.length === 1 ? "row" : "rows"} so nothing is
                    counted twice
                  </span>
                </label>
              )}

              {/* Preview rows */}
              {csvResult.rows.length > 0 && (
                <div className="max-h-[420px] overflow-auto rounded-xl border border-[var(--border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Description</th>
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {csvResult.rows.map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {formatDisplayDate(r.date, preferences.dateFormat)}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                            {r.description}
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              aria-label={`Category for ${r.description}`}
                              value={r.category}
                              onChange={(event) => updateCsvCategory(r.rowNumber, event.target.value)}
                              className="max-w-48 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                              {(r.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((category) => (
                                <option key={category} value={category}>{category}</option>
                              ))}
                              {!(r.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).some((category) => category === r.category) && (
                                <option value={r.category}>{r.category}</option>
                              )}
                            </select>
                            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                              {r.categoryConfidence === "user_confirmed" ? "Confirmed by you" : `${r.categoryConfidence} confidence`} · {PAYMENT_METHOD_LABELS[r.paymentMethod]}
                            </p>
                          </td>
                          <td className="px-3 py-2.5">
                            {r.possibleDuplicate ? (
                              <StatusBadge tone="amber">
                                Possible duplicate
                              </StatusBadge>
                            ) : r.needsReview ? (
                              <StatusBadge tone="info">Needs review</StatusBadge>
                            ) : (
                              <StatusBadge tone="emerald">Ready</StatusBadge>
                            )}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                              r.type === "income"
                                ? "text-[var(--success)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {r.type === "income" ? "+" : ""}
                            {formatMoney(r.amountMinor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-between pt-1">
                <Button variant="ghost" onClick={resetWizard}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  disabled={rowsToAdd.length === 0}
                  onClick={() => setWizardStep(3)}
                >
                  Continue to confirm
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Confirm */}
          {wizardStep === 3 && csvResult && (
            <div className="space-y-5">
              {importDoneCount !== null ? (
                <div className="space-y-4 rounded-2xl border border-[var(--success)]/35 bg-[var(--success-soft)] p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--success)]" />
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        Transactions added to your activity.
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {importDoneCount} entries were saved to your account.
                        The original file stayed on this device and was not uploaded.
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={resetWizard}>
                    Import another file
                  </Button>
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      Ready to import
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Review this quick summary before confirming. Possible duplicates are flagged, not automatically discarded.
                    </p>
                  </div>

                  {fileError && (
                    <div role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                      {fileError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                      <span className="text-xs text-[var(--text-secondary)]">
                        Records to add
                      </span>
                      <p className="mt-1 text-xl font-semibold tabular-nums">
                        {rowsToAdd.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                      <span className="text-xs text-[var(--text-secondary)]">
                        Needs review
                      </span>
                      <p className="mt-1 text-xl font-semibold tabular-nums">
                        {reviewRows.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                      <span className="text-xs text-[var(--text-secondary)]">
                        Possible duplicates
                      </span>
                      <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--warning)]">
                        {duplicateRows.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                      <span className="text-xs text-[var(--text-secondary)]">
                        Unsupported rows
                      </span>
                      <p className="mt-1 text-xl font-semibold tabular-nums">
                        {csvResult.unsupportedCount}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-between pt-2">
                    <Button
                      variant="ghost"
                      onClick={() => setWizardStep(2)}
                    >
                      Back to preview
                    </Button>
                    <Button variant="primary" loading={isImporting} loadingLabel="Saving transactions…" onClick={() => void handleConfirmImport()}>
                      Save transactions
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Mode 2: Receipt and Bill Selection */}
      {mode === "receipt" && (
        <div className="space-y-5">
          <Card padding="lg" className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Select a bill or receipt for preview
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Receipts are optional. PDF text is read on this device; selected files remain temporary previews unless attached to an expense.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label="Bill or receipt date"
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
              />
              <SelectField
                label="Related category"
                value={receiptCategory}
                onChange={(e) => setReceiptCategory(e.target.value)}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Link to transaction"
                optional
                value={relatedTxId}
                onChange={(e) => setRelatedTxId(e.target.value)}
              >
                <option value="">None (standalone preview)</option>
                {transactions.slice(0, 15).map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {tx.description} ({formatMoney(tx.amountMinor)})
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface-soft)]/50 p-6 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Choose one or more receipt or bill files
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Accepted: PDF, PNG, JPG, WEBP · Max 5 MB · PDF bill text is read on this device
              </p>
              <Button
                variant="primary"
                className="mt-4"
                onClick={() => receiptInputRef.current?.click()}
              >
                <FileUp className="h-4 w-4" />
                Browse files
              </Button>
              <input
                ref={receiptInputRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="sr-only"
                onChange={(e) => {
                  void handleReceiptFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {isScanningBills && (
              <div role="status" className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                <p className="text-xs font-medium text-[var(--text-primary)]">{pdfProgressLabel || "Preparing your PDF…"}</p>
                <ProgressBar value={pdfProgress} label="PDF text reading progress"/>
              </div>
            )}
            {receiptError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {receiptError}
              </p>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Selected files ({documents.length})
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Preview only — not permanently uploaded
              </span>
            </div>

            {documents.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No bills or receipts selected yet. Remember, receipts are never
                required to record an expense.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {documents.map((doc) => {
                  const linkedTx = transactions.find(
                    (tx) => tx.id === doc.relatedTransactionId
                  );
                  return (
                    <li
                      key={doc.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {doc.name}
                          </span>
                          <StatusBadge tone="neutral">
                            Local preview
                          </StatusBadge>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {doc.category || "General"} · Date:{" "}
                          {formatDisplayDate(
                            doc.selectedDate,
                            preferences.dateFormat
                          )}{" "}
                          · {formatFileSize(doc.sizeBytes)}
                          {linkedTx
                            ? ` · Linked to ${linkedTx.description}`
                            : ""}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          removeDocumentPreview(doc.id);
                          setBillScans((current) => current.filter((scan) => scan.documentId !== doc.id));
                          pushToast({
                            tone: "info",
                            title: "Preview removed",
                          });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}

            {imageScans.length > 0 && (
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">Image text and transaction clues · local preview only</h4>
                {imageScans.map((scan) => (
                  <div key={scan.documentId} className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                    <div className="flex items-center justify-between gap-2"><p className="truncate text-xs font-semibold">{scan.fileName}</p><StatusBadge tone={scan.confidence >= 75 ? "emerald" : "amber"}>{scan.confidence}% OCR confidence</StatusBadge></div>
                    <p className="text-xs text-[var(--text-secondary)]">Amount: {scan.details.amountMinor === null ? "Not confidently identified" : formatMoney(scan.details.amountMinor)} · Direction: {scan.details.direction} · Type: {scan.details.documentKind} · Category clue: {scan.details.category}</p>
                    {scan.details.counterparty ? <p className="text-xs text-[var(--text-secondary)]">Person / counterparty: {scan.details.counterparty}</p> : null}
                    {scan.details.merchant ? <p className="text-xs text-[var(--text-secondary)]">Merchant: {scan.details.merchant}</p> : null}
                    <details className="text-xs"><summary className="cursor-pointer text-[var(--primary)]">Review text extracted from image</summary><pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--surface-soft)] p-2 text-[10px]">{scan.text}</pre></details>
                    <p className="text-[10px] text-[var(--warning)]">Nothing has been saved. A payment proof may be a loan, transfer or purchase; classify it yourself before recording it.</p>
                  </div>
                ))}
              </div>
            )}

            {billScans.length > 0 && (
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[var(--primary)]" />
                  <h4 className="text-xs font-semibold text-[var(--text-primary)]">Bill details found in your PDFs</h4>
                </div>
                {billScans.map((scan) => (
                  <div key={scan.documentId} className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-xs font-semibold text-[var(--text-primary)]">
                        {scan.details.merchant || scan.fileName}
                      </p>
                      {scan.savedToBills
                        ? <StatusBadge tone="emerald">Added to Bills</StatusBadge>
                        : scan.details.totalDueMinor !== null
                          ? <StatusBadge tone="info">Ready to check</StatusBadge>
                          : <StatusBadge tone="neutral">Needs a quick check</StatusBadge>}
                    </div>

                    {!scan.hasSelectableText ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        This PDF has no selectable text. It may be a scanned image. FinPilot won't guess the amount; enter the bill details manually.
                      </p>
                    ) : (
                      <div className="grid gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] text-[var(--text-muted)]">Amount due</p>
                          <p className="font-semibold tabular-nums text-[var(--text-primary)]">
                            {scan.details.totalDueMinor === null ? "No clearly labelled amount found" : formatMoney(scan.details.totalDueMinor)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[var(--text-muted)]">Due date</p>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {scan.details.dueDate
                              ? formatDisplayDate(scan.details.dueDate, preferences.dateFormat)
                              : "Not found"}
                          </p>
                        </div>
                        {scan.details.invoiceNumber && (
                          <p className="text-[10px] text-[var(--text-muted)]">Reference: {scan.details.invoiceNumber}</p>
                        )}
                        {scan.details.invoiceDate && (
                          <p className="text-[10px] text-[var(--text-muted)]">Invoice date: {formatDisplayDate(scan.details.invoiceDate, preferences.dateFormat)}</p>
                        )}
                        <p className="text-[10px] text-[var(--text-muted)]">{scan.pagesWithText} of {scan.pageCount} pages contain selectable text.</p>
                      </div>
                    )}

                    {scan.hasSelectableText && !scan.savedToBills && scan.details.totalDueMinor !== null && scan.details.dueDate !== null && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={isAddingBill && addingBillDocumentId === scan.documentId}
                        loadingLabel="Saving bill…"
                        disabled={isAddingBill}
                        onClick={() => void addExtractedBill(scan)}
                      >
                        Add this bill to Bills
                      </Button>
                    )}
                    {scan.savedToBills && (
                      <p className="text-[11px] text-[var(--success)]">This one-time bill is now in your Bills list.</p>
                    )}
                    {!scan.savedToBills && scan.hasSelectableText && (scan.details.totalDueMinor === null || scan.details.dueDate === null) && (
                      <p className="text-[10px] text-[var(--text-muted)]">Check the original bill and add any missing details manually. Nothing was added yet.</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5 text-[11px] text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--info)]" />
              <span>
                CSV, PDF text and image OCR are processed on this device. Image OCR uses the free open-source Tesseract engine with English and Hindi data, downloaded and cached by your browser. Extracted values are only clues for review and are never saved automatically. Payment proofs are not automatically treated as purchases, loans or income. Receipts remain optional.
              </span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
