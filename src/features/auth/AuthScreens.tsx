import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Info, Moon, Sun } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { useToast } from "../../components/feedback/ToastContext";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";
import { StatusBadge } from "../../components/ui/StatusBadge";

type AuthMode = "login" | "signup" | "forgot";

function AuthLayout({
  mode,
  title,
  subtitle,
}: {
  mode: AuthMode;
  title: string;
  subtitle: string;
}) {
  const { preferences, toggleTheme } = useFinPilot();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode !== "forgot" && password.length < 6) {
      setError("Use at least 6 characters for the preview password.");
      return;
    }
    pushToast({
      tone: "info",
      title: "Preview mode active",
      description:
        mode === "forgot"
          ? "Password reset emails will be sent once authentication is connected."
          : "Opening the synthetic demo dashboard. Real sign-in connects in the backend milestone.",
    });
    if (mode !== "forgot") {
      navigate("/app/overview");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] flex flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <span className="text-base font-semibold">FinPilot</span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] cursor-pointer"
        >
          {preferences.theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        <Card padding="lg" className="space-y-5 border-[var(--border-strong)]">
          <div className="space-y-2">
            <StatusBadge tone="amber">Frontend Preview · Not Connected</StatusBadge>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--info)]/30 bg-[var(--info-soft)] p-3 text-xs text-[var(--text-primary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info)]" />
            <span>
              Real accounts and sync are not connected yet. You can explore the
              full app right away using sample demo data.
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === "signup" && (
              <Field
                label="Your name"
                optional
                placeholder="e.g., Aarav"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}

            <Field
              label="Email address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            {mode !== "forgot" && (
              <Field
                label="Password"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}

            {error && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" className="w-full">
              {mode === "login" && "Continue to demo"}
              {mode === "signup" && "Preview account & open demo"}
              {mode === "forgot" && "Preview reset request"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="border-t border-[var(--border)] pt-4 space-y-2.5">
            <Link to="/app/overview" className="block">
              <Button variant="secondary" className="w-full">
                Skip sign-in and explore demo directly
              </Button>
            </Link>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--text-secondary)]">
              {mode === "login" && (
                <>
                  <Link
                    to="/signup"
                    className="font-medium text-[var(--primary)] hover:underline"
                  >
                    Create account preview
                  </Link>
                  <Link
                    to="/forgot-password"
                    className="hover:text-[var(--text-primary)]"
                  >
                    Forgot password?
                  </Link>
                </>
              )}
              {mode === "signup" && (
                <Link
                  to="/login"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Already have an account? Sign in preview
                </Link>
              )}
              {mode === "forgot" && (
                <Link
                  to="/login"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Back to sign in
                </Link>
              )}
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}

export function LoginScreen() {
  return (
    <AuthLayout
      mode="login"
      title="Sign in to FinPilot"
      subtitle="Access your everyday spending, bills, and budgets."
    />
  );
}

export function SignupScreen() {
  return (
    <AuthLayout
      mode="signup"
      title="Create your FinPilot account"
      subtitle="Simple everyday money tracking—no bank passwords ever needed."
    />
  );
}

export function ForgotPasswordScreen() {
  return (
    <AuthLayout
      mode="forgot"
      title="Reset your password"
      subtitle="Enter your email to preview the recovery flow."
    />
  );
}
