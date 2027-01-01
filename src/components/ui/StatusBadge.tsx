import type { ReactNode } from "react";

export type BadgeTone = "emerald" | "amber" | "red" | "info" | "neutral";

interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald:
    "border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]",
  amber:
    "border-[var(--warning)]/30 bg-[var(--warning-soft)] text-[var(--warning)]",
  red: "border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)]",
  info: "border-[var(--info)]/30 bg-[var(--info-soft)] text-[var(--info)]",
  neutral:
    "border-[var(--border-strong)] bg-[var(--surface-soft)] text-[var(--text-secondary)]",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
