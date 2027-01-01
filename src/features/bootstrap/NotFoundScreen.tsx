import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/ui/StatusBadge";

/** Fallback screen for unmatched client routes. */
export function NotFoundScreen() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="animate-fade-in mx-auto max-w-xl rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8"
    >
      <StatusBadge tone="red">404 · Route Not Found</StatusBadge>
      <h1
        id="not-found-heading"
        className="mt-4 text-2xl font-semibold tracking-tight text-slate-50"
      >
        This route does not exist yet
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">
        Return to the FinPilot starting screen to inspect the Milestone 0 bootstrap
        and planned application routes.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          Return Home
        </Link>
      </div>
    </section>
  );
}
