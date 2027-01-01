import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_STYLES = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  children,
  interactive = false,
  padding = "md",
  className = "",
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)] ${
        interactive
          ? "transition-[border-color,background-color,transform] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)]"
          : ""
      } ${PADDING_STYLES[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
