import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/ui/StatusBadge";

interface RoutePlaceholderProps {
  title: string;
  path: string;
  milestone: string;
  summary: string;
}

/** Lightweight placeholder route screen for Milestone 0 route skeleton checks. */
export function RoutePlaceholder({
  title,
  path,
  milestone,
  summary,
}: RoutePlaceholderProps) {
  return (
    <section
      aria-labelledby="route-placeholder-heading"
      className="animate-fade-in mx-auto max-w-2xl rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="neutral">{milestone}</StatusBadge>
        <StatusBadge tone="amber">Route Skeleton Placeholder</StatusBadge>
      </div>

      <h1
        id="route-placeholder-heading"
        className="mt-4 text-2xl font-semibold tracking-tight text-slate-50"
      >
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{summary}</p>

      <div className="mt-5 rounded-xl border border-border-subtle bg-surface-elevated p-4 text-xs text-slate-400">
        <p>
          Route path: <code className="font-mono text-slate-200">{path}</code>
        </p>
        <p className="mt-1">
          This module is intentionally unimplemented in Milestone 0 and will be built
          after database design, RLS security, and shared contracts are finalized.
        </p>
      </div>

      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center rounded-lg border border-border-subtle bg-surface-elevated px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
        >
          ← Back to FinPilot Overview
        </Link>
      </div>
    </section>
  );
}
