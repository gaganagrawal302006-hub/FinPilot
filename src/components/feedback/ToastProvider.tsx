import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { ToastContext, type ToastItem } from "./ToastContext";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 5500);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="no-print pointer-events-none fixed right-4 bottom-20 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:bottom-5"
      >
        {toasts.map((toast) => {
          const tone = toast.tone ?? "success";
          return (
            <div
              key={toast.id}
              role="status"
              className="animate-sheet-enter pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-3.5 shadow-[var(--shadow-lg)]"
            >
              <span className="mt-0.5 shrink-0">
                {tone === "success" && (
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                )}
                {tone === "info" && (
                  <Info className="h-4 w-4 text-[var(--info)]" />
                )}
                {tone === "warning" && (
                  <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
                )}
                {tone === "error" && (
                  <AlertTriangle className="h-4 w-4 text-[var(--danger)]" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {toast.description}
                  </p>
                )}
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="mt-1.5 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    {toast.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => dismissToast(toast.id)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
