import { Link } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatusBadge } from "../../components/ui/StatusBadge";

/** Fallback screen for unmatched client routes. */
export function NotFoundScreen() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <Card padding="lg" className="animate-page-enter max-w-lg w-full space-y-4">
        <StatusBadge tone="red">404 · Page not found</StatusBadge>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          The link may have moved or typed incorrectly. Return to the dashboard
          or FinPilot home page to keep exploring.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/app/overview">
            <Button variant="primary">
              <Home className="h-4 w-4" />
              Open Dashboard
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
