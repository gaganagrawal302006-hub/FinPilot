import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { supabase, supabaseConfigured } from "../../lib/supabase";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";

type AuthMode = "login" | "signup" | "forgot" | "reset";

function AuthLayout({ mode, title, subtitle }: { mode: AuthMode; title: string; subtitle: string }) {
  const { preferences, toggleTheme, signIn, signUp, user } = useFinPilot();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (user && mode !== "reset") return <Navigate to="/app/overview" replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setMessage("");
    if (mode !== "reset" && (!email.trim() || !email.includes("@"))) { setError("Enter a valid email address."); return; }
    if (mode !== "forgot" && password.length < 8) { setError("Use at least 8 characters for your password."); return; }
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
        navigate("/app/overview", { replace: true });
      } else if (mode === "signup") {
        await signUp(name.trim(), email.trim(), password);
        setMessage("Your account has been created. If email confirmation is enabled, check your inbox to verify your address before signing in.");
      } else if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset-password" });
        if (resetError) throw resetError;
        setMessage("If an account exists for this address, a password reset link will arrive by email.");
      } else {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        await supabase.auth.signOut();
        setMessage("Your password has been updated. You can now sign in.");
        navigate("/login", { replace: true });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5"><BrandMark size={32}/><span className="font-semibold">FinPilot</span></Link>
        <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]">
          {preferences.theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}
        </button>
      </header>
      <main className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-md flex-col justify-center px-4 py-10">
        <Card padding="lg" className="space-y-5 border-[var(--border-strong)]">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">Your money, in one place</p>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{subtitle}</p>
          </div>
          {!supabaseConfigured && <p role="alert" className="rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-sm text-[var(--warning)]">Add your Supabase URL and publishable key to .env.local, then restart the app to enable account access.</p>}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && <Field label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />}
            {mode !== "reset" && <Field label="Email address" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />}
            {mode !== "forgot" && <Field label={mode === "reset" ? "New password" : "Password"} type="password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />}
            {error && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p>}
            {message && <p role="status" className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]">{message}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy} loadingLabel="Please wait…" disabled={!supabaseConfigured}>
              {mode === "login" ? "Sign in" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Update password"}
              {!busy && <ArrowRight size={17}/>}
            </Button>
          </form>
          <div className="border-t border-[var(--border)] pt-4 text-sm text-[var(--text-secondary)]">
            {mode === "login" && <div className="flex justify-between gap-3"><Link className="font-medium text-[var(--primary)] hover:underline" to="/signup">Create account</Link><Link className="hover:text-[var(--text-primary)]" to="/forgot-password">Forgot password?</Link></div>}
            {mode === "signup" && <p>Already have an account? <Link className="font-medium text-[var(--primary)] hover:underline" to="/login">Sign in</Link></p>}
            {(mode === "forgot" || mode === "reset") && <Link className="font-medium text-[var(--primary)] hover:underline" to="/login">Back to sign in</Link>}
          </div>
          <p className="text-center text-xs text-[var(--text-muted)]">Your records are private to your account. FinPilot never asks for bank passwords, OTPs or UPI PINs.</p>
        </Card>
      </main>
    </div>
  );
}

export function LoginScreen() {
  return <AuthLayout mode="login" title="Welcome back" subtitle="Sign in to see your spending, upcoming bills and savings in one clear view."/>;
}
export function SignupScreen() {
  return <AuthLayout mode="signup" title="Create your account" subtitle="Start with the money you spend every day. You can add income and bills whenever you need."/>;
}
export function ForgotPasswordScreen() {
  return <AuthLayout mode="forgot" title="Reset your password" subtitle="We’ll send a secure reset link to your email address."/>;
}
export function ResetPasswordScreen() {
  return <AuthLayout mode="reset" title="Choose a new password" subtitle="Set a new password for your FinPilot account."/>;
}
