import { LoaderCircle } from "lucide-react";
import { type ButtonHTMLAttributes, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  magnetic?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-[var(--primary)] text-[var(--primary-contrast)] hover:bg-[var(--primary-hover)] shadow-sm border border-transparent font-semibold",
  secondary: "bg-[var(--surface-raised)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--surface-hover)] font-medium",
  ghost: "bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] font-medium",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/30 hover:bg-[var(--danger)]/20 font-medium",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-[10px] gap-1.5",
  md: "h-10 px-4 text-sm rounded-[11px] gap-2",
  lg: "h-11 px-5 text-sm rounded-[12px] gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  disabled,
  loading = false,
  loadingLabel = "Please wait…",
  magnetic = false,
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}: ButtonProps) {
  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event);
    if (!magnetic || disabled || loading || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const offsetX = ((event.clientX - rect.left - rect.width / 2) / rect.width) * 4;
    const offsetY = ((event.clientY - rect.top - rect.height / 2) / rect.height) * 4;
    event.currentTarget.style.setProperty("--fp-magnetic-x", `${offsetX.toFixed(2)}px`);
    event.currentTarget.style.setProperty("--fp-magnetic-y", `${offsetY.toFixed(2)}px`);
  };
  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(event);
    event.currentTarget.style.setProperty("--fp-magnetic-x", "0px");
    event.currentTarget.style.setProperty("--fp-magnetic-y", "0px");
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-flex items-center justify-center whitespace-nowrap transition-[background-color,border-color,color,transform,opacity] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${magnetic ? "fp-magnetic" : ""} ${className}`}
      {...rest}
    >
      {loading ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true"/><span>{loadingLabel}</span></> : children}
    </button>
  );
}
