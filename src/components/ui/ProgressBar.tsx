interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: "primary" | "success" | "warning" | "danger";
  label?: string;
}

const TONE_FILL: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  primary: "bg-[var(--primary)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  danger: "bg-[var(--danger)]",
};

export function ProgressBar({
  value,
  max = 100,
  tone = "primary",
  label,
}: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value * 100) / max))) : 0;

  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-soft)]"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ease-out ${TONE_FILL[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
