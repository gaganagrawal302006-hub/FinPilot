import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "../ui/BrandMark";
import { StatusBadge } from "../ui/StatusBadge";

interface BootstrapShellProps {
  children: ReactNode;
}

/**
 * Lightweight frame for Milestone 0 bootstrap screens.
 * The full authenticated app shell will be built in Milestone 3.
 */
export function BootstrapShell({ children }: BootstrapShellProps) {
  return (
    <div className="min-h-screen bg-canvas text-slate-100 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-slate-950"
      >
        Skip to main content
      </a>

      <header className="border-b border-border-subtle bg-surface/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg transition-opacity hover:opacity-90"
          >
            <BrandMark />
            <div>
              <span className="block text-base font-semibold tracking-tight text-slate-50">
                FinPilot
              </span>
              <span className="block text-xs text-slate-400">
                Personal Finance Decision Support
              </span>
            </div>
          </Link>

          <nav aria-label="Bootstrap navigation" className="flex items-center gap-3">
            <StatusBadge tone="emerald">Milestone 0 · Bootstrap</StatusBadge>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
      >
        {children}
      </main>

      <footer className="border-t border-border-subtle bg-surface/50">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            FinPilot — Everyday budgeting &amp; commitment awareness. Not investment advice.
          </p>
          <p>Synthetic placeholder view · No live data connected</p>
        </div>
      </footer>
    </div>
  );
}
