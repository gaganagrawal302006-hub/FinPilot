import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useId } from "react";

const FIELD_BASE =
  "w-full rounded-[11px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,background-color] duration-150 focus:border-[var(--primary)] focus:bg-[var(--surface-raised)] focus:outline-none disabled:opacity-55";

interface BaseFieldProps {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
}

export function Field({
  label,
  hint,
  error,
  optional,
  className = "",
  id: providedId,
  ...props
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const id = providedId ?? autoId;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
        {optional && (
          <span className="text-[11px] text-[var(--text-muted)]">Optional</span>
        )}
      </div>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${FIELD_BASE} ${
          error ? "border-[var(--danger)] focus:border-[var(--danger)]" : ""
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  label,
  hint,
  error,
  optional,
  className = "",
  id: providedId,
  children,
  ...props
}: BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId();
  const id = providedId ?? autoId;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
        {optional && (
          <span className="text-[11px] text-[var(--text-muted)]">Optional</span>
        )}
      </div>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${FIELD_BASE} ${
          error ? "border-[var(--danger)] focus:border-[var(--danger)]" : ""
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {hint && !error && (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextareaField({
  label,
  hint,
  error,
  optional,
  className = "",
  id: providedId,
  ...props
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const id = providedId ?? autoId;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
        {optional && (
          <span className="text-[11px] text-[var(--text-muted)]">Optional</span>
        )}
      </div>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${FIELD_BASE} min-h-[82px] resize-y ${
          error ? "border-[var(--danger)] focus:border-[var(--danger)]" : ""
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
