import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { supabase, supabaseConfigured } from "../../lib/supabase";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";

type AuthMode = "login" | "signup" | "forgot" | "reset";

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="h-[18px] w-[18px]">
    <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.9Z"/>
    <path fill="#FF3D00" d="M24 44c5.5 0 10.2-1.8 13.6-4.7l-6.7-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.2A20.5 20.5 0 0 0 24 44Z"/>
    <path fill="#4CAF50" d="M12.6 27.9a12.2 12.2 0 0 1 0-7.8v-5.2H5.7a20.5 20.5 0 0 0 0 18.2l6.9-5.2Z"/>
    <path fill="#1976D2" d="M24 12.2c3 0 5.7 1 7.8 3.1l5.9-5.9A19.7 19.7 0 0 0 24 4 20.5 20.5 0 0 0 5.7 14.9l6.9 5.2c1.6-4.8 6.1-7.9 11.4-7.9Z"/>
  </svg>;
}

function AuthLayout({ mode, title, subtitle }: { mode: AuthMode; title: string; subtitle: string }) {
  const { preferences, toggleTheme, signIn, signUp, user } = useFinPilot();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(() => (location.state as { email?: string } | null)?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const supportsGoogle = mode === "login" || mode === "signup";

  if (user && mode !== "reset") return <Navigate to="/app/overview" replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setConfirmationPending(false);
    if (mode !== "reset" && (!email.trim() || !email.includes("@"))) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode !== "forgot" && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
        navigate("/app/overview", { replace: true });
      } else if (mode === "signup") {
        const hasSession = await signUp(email.trim(), password);
        if (hasSession) {
          navigate("/app/overview", { replace: true });
        } else {
          setConfirmationPending(true);
          setMessage("Your account was created. Open the confirmation email we sent, including any message in Spam, then return here to sign in.");
        }
      } else if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + "/reset-password",
        });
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
      const reason = cause instanceof Error ? cause.message : "Something went wrong. Please try again.";
      const authCode = typeof cause === "object" && cause !== null && "code" in cause
        ? String((cause as { code?: unknown }).code ?? "")
        : "";
      if (mode === "login" && ["user_not_found", "email_not_found"].includes(authCode)) {
        navigate("/signup", { replace: true, state: { email: email.trim() } });
      } else if (mode === "login" && /email[\\s_-]*not[\\s_-]*confirmed/i.test(reason)) {
        setConfirmationPending(true);
        setError("Your email address is not verified yet. Open the confirmation email or request a new one below.");
      } else {
        setError(reason);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendConfirmation = async () => {
    setError("");
    setMessage("");
    if (!email.trim() || !email.includes("@")) {
      setError("Enter the email address you used to create your account.");
      return;
    }
    setResendBusy(true);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin + "/auth/callback" },
      });
      if (resendError) throw resendError;
      setMessage("A new confirmation email has been requested. Check your inbox and Spam. Supabase may limit how often another email can be sent.");
      setConfirmationPending(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The confirmation email could not be resent. Please try again later.");
    } finally {
      setResendBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setMessage("");
    if (!supabaseConfigured) {
      setError("Connect Supabase first. Follow the local setup steps shown above.");
      return;
    }
    setGoogleBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/auth/callback",
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthError) throw oauthError;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in could not start. Please try again.");
      setGoogleBusy(false);
    }
  };

  return <div className="fp-auth-backdrop min-h-screen text-[var(--text-primary)]">
    <header className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
      <Link to="/" className="flex items-center gap-2.5"><BrandMark size={34}/><span className="font-semibold tracking-tight">FinPilot</span></Link>
      <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{preferences.theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
    </header>
    <main className="mx-auto grid min-h-[calc(100vh-72px)] w-full max-w-6xl items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_440px] lg:py-12">
      <section className="hidden max-w-xl space-y-6 lg:block">
        <div className="fp-auth-orb"><BrandMark size={96}/><span/><span/><span/></div>
        <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent-lime)]">Your money, in focus</p><h1 className="text-5xl font-semibold leading-[1.08] tracking-tight">A calmer way to<br/><span className="text-[var(--primary)]">move forward.</span></h1><p className="max-w-md text-base leading-relaxed text-[var(--text-secondary)]">Bring daily spending, upcoming bills and savings plans into one clear view. No complicated finance language.</p></div>
        <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]"><span className="rounded-full border border-[var(--border)] px-3 py-2">Private by account</span><span className="rounded-full border border-[var(--border)] px-3 py-2">Cash entries welcome</span><span className="rounded-full border border-[var(--border)] px-3 py-2">No bank passwords</span></div>
      </section>
      <Card padding="lg" className="fp-auth-card mx-auto w-full max-w-md space-y-5 border-[var(--border-strong)]">
        <div className="space-y-2"><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">FinPilot account</p><h2 className="text-2xl font-semibold tracking-tight">{title}</h2><p className="text-sm leading-relaxed text-[var(--text-secondary)]">{subtitle}</p></div>
        {!supabaseConfigured ? <div role="alert" className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--warning)]"><strong className="block text-sm">Local account connection is missing</strong><span className="mt-1 block">From the project folder, run:</span><code className="mt-2 block rounded-lg bg-black/10 px-2 py-2 text-[11px]">Copy-Item .env.example .env.local</code><span className="mt-2 block">Then restart Vite with <strong>npm run dev</strong>. Keep your .env.local file private.</span></div> : null}
        {supportsGoogle ? <>
          <button type="button" onClick={() => void handleGoogle()} disabled={!supabaseConfigured || busy || googleBusy} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-semibold transition hover:border-[var(--primary)] hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-55">
            <GoogleMark/>{googleBusy ? "Connecting to Google…" : "Continue with Google"}
          </button>
          <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"><span className="h-px flex-1 bg-[var(--border)]"/><span>or use email</span><span className="h-px flex-1 bg-[var(--border)]"/></div>
        </> : null}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== "reset" ? <Field label="Email address" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email"/> : null}
          {mode !== "forgot" ? <Field label={mode === "reset" ? "New password" : "Password"} type="password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"}/> : null}
          {error ? <p role="alert" className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p> : null}
          {message ? <p role="status" className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]">{message}</p> : null}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy} loadingLabel="Please wait…" disabled={!supabaseConfigured || googleBusy}>
            {mode === "login" ? "Sign in with email" : mode === "signup" ? "Create account with email" : mode === "forgot" ? "Send reset link" : "Update password"}
            {!busy ? <ArrowRight size={17}/> : null}
          </Button>
        </form>
        {confirmationPending ? (
          <button
            type="button"
            onClick={() => void handleResendConfirmation()}
            disabled={!supabaseConfigured || resendBusy || busy}
            className="w-full rounded-xl border border-[var(--primary)]/35 bg-[var(--primary-soft)] px-4 py-3 text-sm font-semibold text-[var(--primary)] transition hover:bg-[var(--primary-soft-strong)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resendBusy ? "Sending confirmation email…" : "Resend confirmation email"}
          </button>
        ) : null}
        <div className="border-t border-[var(--border)] pt-4 text-sm text-[var(--text-secondary)]">
          {mode === "login" ? <div className="flex justify-between gap-3"><Link className="font-semibold text-[var(--primary)] hover:underline" to="/signup">Create account</Link><Link className="hover:text-[var(--text-primary)]" to="/forgot-password">Forgot password?</Link></div> : null}
          {mode === "signup" ? <p>Already have an account? <Link className="font-semibold text-[var(--primary)] hover:underline" to="/login">Sign in</Link></p> : null}
          {mode === "forgot" || mode === "reset" ? <Link className="font-semibold text-[var(--primary)] hover:underline" to="/login">Back to sign in</Link> : null}
        </div>
        <p className="text-center text-[11px] leading-relaxed text-[var(--text-muted)]">Your records are private to your account. FinPilot never asks for bank passwords, OTPs, UPI PINs or card CVVs.</p>
      </Card>
    </main>
  </div>;
}

export function LoginScreen() {
  return <AuthLayout mode="login" title="Welcome back" subtitle="Sign in with Google or your email and password. If you just signed up, confirm your email first."/>;
}

export function SignupScreen() {
  return <AuthLayout mode="signup" title="Create your account" subtitle="Use Google, or enter your email and choose a password. You can add your money records after signing in."/>;
}

export function ForgotPasswordScreen() {
  return <AuthLayout mode="forgot" title="Reset your password" subtitle="We’ll send a secure reset link to your email address."/>;
}

export function ResetPasswordScreen() {
  return <AuthLayout mode="reset" title="Choose a new password" subtitle="Set a new password for your FinPilot account."/>;
}

export function OAuthCallbackScreen() {
  const { user, authReady, dataReady } = useFinPilot();
  if (!authReady || (user && !dataReady)) {
    return <div className="grid min-h-screen place-items-center bg-[var(--bg)] px-4 text-sm text-[var(--text-secondary)]"><div className="text-center"><div className="fp-auth-spinner mx-auto mb-4"/><p className="font-medium">Finishing your secure sign-in…</p></div></div>;
  }
  if (user) return <Navigate to="/app/overview" replace/>;
  return <div className="grid min-h-screen place-items-center bg-[var(--bg)] px-4 text-center text-[var(--text-primary)]"><div className="max-w-sm"><BrandMark size={42}/><h1 className="mt-5 text-xl font-semibold">We couldn’t finish sign-in</h1><p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">The sign-in link may have expired, or the Google provider may not be enabled in Supabase yet. Go back and try again.</p><Link to="/login" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-contrast)]">Back to sign in <ArrowRight size={15}/></Link></div></div>;
}
