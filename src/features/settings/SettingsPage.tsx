import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, LogOut, Moon, ShieldCheck, Sparkles, Sun, Trash2, UserRound } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { PipMascot } from "../assistant/PipMascot";
import { usePipAssistant } from "../assistant/PipAssistantContext";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { supabase } from "../../lib/supabase";
import { parseRupeesToPaise } from "../../lib/formatters";
import { getTodayIsoDate } from "../../lib/dates";

export function SettingsPage() {
  const { user, preferences, updatePreferences, clearForFreshStart, updateProfile, uploadAvatar, deleteAccount, signOut, financialProfile, updateFinancialProfile } = useFinPilot();
  const { pushToast } = useToast();
  const { financialState, mascotAction, motionKey, modelStatus, modelProgress, modelStatusText, modelError, modelInstalled, startLocalModel, cancelLocalModel, deleteLocalModel, learnedAliases, clearLearnedAliases } = usePipAssistant();
  const navigate = useNavigate();
  const [isClearing, setIsClearing] = useState(false);
  const [fullName, setFullName] = useState(String(user?.user_metadata?.full_name ?? ""));
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [balanceInput, setBalanceInput] = useState(financialProfile.availableBalanceMinor === null ? "" : String(financialProfile.availableBalanceMinor / 100));
  const [balanceDateInput, setBalanceDateInput] = useState(financialProfile.balanceAsOfDate ?? getTodayIsoDate());
  const [reserveInput, setReserveInput] = useState(String(financialProfile.minimumReserveMinor / 100));
  const [salaryDayInput, setSalaryDayInput] = useState(financialProfile.salaryPaydayDay === null ? "" : String(financialProfile.salaryPaydayDay));
  const [salaryInput, setSalaryInput] = useState(financialProfile.expectedSalaryMinor === null ? "" : String(financialProfile.expectedSalaryMinor / 100));
  const [isSavingMoneyPlan, setIsSavingMoneyPlan] = useState(false);

  useEffect(() => {
    // This effect intentionally mirrors asynchronously loaded profile data into editable form fields.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBalanceInput(financialProfile.availableBalanceMinor === null ? "" : String(financialProfile.availableBalanceMinor / 100));
    setBalanceDateInput(financialProfile.balanceAsOfDate ?? getTodayIsoDate());
    setReserveInput(String(financialProfile.minimumReserveMinor / 100));
    setSalaryDayInput(financialProfile.salaryPaydayDay === null ? "" : String(financialProfile.salaryPaydayDay));
    setSalaryInput(financialProfile.expectedSalaryMinor === null ? "" : String(financialProfile.expectedSalaryMinor / 100));
  }, [financialProfile]);

  const handleDeleteLocalModel = async () => {
    if (!modelInstalled || !window.confirm("Delete the downloaded Pip AI model from this browser? Pip's normal finance features will remain available.")) return;
    try {
      await deleteLocalModel();
      pushToast({ tone: "success", title: "Downloaded AI deleted", description: "The optional model files were removed from this browser. You can download them again later." });
    } catch (cause) {
      pushToast({ tone: "error", title: "AI model not deleted", description: cause instanceof Error ? cause.message : "Please try again." });
    }
  };

  const saveMoneyPlan = async () => {
    const parseNonNegative = (value: string) => /^0+(?:\.0{1,2})?$/.test(value.replace(/[\s,₹]/g, "")) ? 0 : parseRupeesToPaise(value);
    const availableBalanceMinor = balanceInput.trim() ? parseNonNegative(balanceInput) : null;
    const minimumReserveMinor = reserveInput.trim() ? parseNonNegative(reserveInput) : 0;
    const expectedSalaryMinor = salaryInput.trim() ? parseRupeesToPaise(salaryInput) : null;
    const salaryPaydayDay = salaryDayInput.trim() ? Number(salaryDayInput) : null;
    if (balanceInput.trim() && availableBalanceMinor === null) {
      pushToast({ tone: "error", title: "Check available balance", description: "Enter a valid amount in rupees." });
      return;
    }
    if (minimumReserveMinor === null) {
      pushToast({ tone: "error", title: "Check minimum reserve", description: "Enter zero or a valid amount." });
      return;
    }
    if (salaryDayInput.trim() && (!Number.isInteger(salaryPaydayDay) || salaryPaydayDay! < 1 || salaryPaydayDay! > 31)) {
      pushToast({ tone: "error", title: "Check salary date", description: "Enter the day of the month from 1 to 31." });
      return;
    }
    if (salaryInput.trim() && expectedSalaryMinor === null) {
      pushToast({ tone: "error", title: "Check expected salary", description: "Enter a valid expected monthly amount." });
      return;
    }
    if (availableBalanceMinor !== null && !balanceDateInput) {
      pushToast({ tone: "error", title: "Choose balance date", description: "Select the date when this available-balance figure was correct." });
      return;
    }
    setIsSavingMoneyPlan(true);
    try {
      await updateFinancialProfile({
        availableBalanceMinor,
        balanceAsOfDate: availableBalanceMinor === null ? null : balanceDateInput,
        minimumReserveMinor,
        salaryPaydayDay,
        expectedSalaryMinor,
      });
      pushToast({ tone: "success", title: "Money-planning details saved", description: "Pip can now compare purchases with your available funds, bills and expected payday." });
    } catch (cause) {
      pushToast({ tone: "error", title: "Money-planning details not saved", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsSavingMoneyPlan(false);
    }
  };

  const userId = user?.id;
  const avatarPath = user?.user_metadata?.avatar_path;

  useEffect(() => {
    let active = true;
    const path = avatarPath;
    if (!userId || typeof path !== "string" || !path.startsWith(userId + "/")) {
      // Clear an avatar URL when the signed-in account has no valid private avatar path.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAvatarUrl("");
      return;
    }
    void supabase.storage.from("finpilot-receipts").createSignedUrl(path, 60 * 60).then(({ data, error }) => {
      if (active) setAvatarUrl(error ? "" : data.signedUrl);
    });
    return () => { active = false; };
  }, [userId, avatarPath]);

  const saveProfile = async () => {
    setIsSavingProfile(true);
    try {
      await updateProfile(fullName);
      pushToast({ tone: "success", title: "Profile updated", description: "Your display name has been saved." });
    } catch (cause) {
      pushToast({ tone: "error", title: "Profile not updated", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const path = await uploadAvatar(file);
      const { data, error } = await supabase.storage.from("finpilot-receipts").createSignedUrl(path, 60 * 60);
      if (error) throw error;
      setAvatarUrl(data.signedUrl);
      pushToast({ tone: "success", title: "Profile photo updated", description: "Your private profile photo is saved." });
    } catch (cause) {
      pushToast({ tone: "error", title: "Photo not updated", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const clearRecords = async () => {
    if (isClearing) return;
    if (!window.confirm("Delete all your recorded income, expenses, bills, budgets and savings goals? This cannot be undone.")) return;
    setIsClearing(true);
    try {
      await clearForFreshStart();
      pushToast({ tone: "success", title: "Your records were deleted", description: "Your account is still active and ready for a fresh start." });
    } catch (cause) {
      pushToast({ tone: "error", title: "Some records could not be deleted", description: cause instanceof Error ? cause.message : "Refresh your account and try again." });
    } finally {
      setIsClearing(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (cause) {
      pushToast({ tone: "error", title: "Could not sign out", description: cause instanceof Error ? cause.message : "Please try again." });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmation = window.prompt("This permanently deletes your FinPilot account and private uploaded files. Type DELETE to continue.");
    if (confirmation !== "DELETE") return;
    setIsDeletingAccount(true);
    try {
      await deleteAccount();
      navigate("/signup", { replace: true });
    } catch (cause) {
      pushToast({ tone: "error", title: "Account was not confirmed deleted", description: cause instanceof Error ? cause.message : "Please sign in and check your account before retrying." });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return <div className="mx-auto max-w-3xl space-y-5">
    <section><h2 className="text-2xl font-bold tracking-tight">Settings</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Manage your profile, account access, appearance and personal records.</p></section>
    <Card className="space-y-4">
      <div><h3 className="font-semibold">Profile</h3><p className="mt-1 text-xs text-[var(--text-muted)]">Your name and photo appear in your FinPilot account.</p></div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-muted)]">
          {avatarUrl ? <img src={avatarUrl} alt="Your profile" className="h-full w-full object-cover"/> : <UserRound size={30}/>}
        </div>
        <div className="space-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold hover:border-[var(--primary)]">
            <Camera size={15}/>{isUploadingAvatar ? "Uploading…" : "Upload profile photo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={isUploadingAvatar} className="sr-only" onChange={(event) => { void changeAvatar(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
          </label>
          <p className="text-[11px] text-[var(--text-muted)]">JPG, PNG or WEBP · maximum 2 MB · private storage</p>
        </div>
      </div>
      <label className="block space-y-1.5"><span className="text-xs font-semibold text-[var(--text-secondary)]">Display name</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={60} placeholder="Your name" className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"/></label>
      <div className="space-y-1"><p className="text-xs font-semibold text-[var(--text-secondary)]">Email</p><p className="text-sm text-[var(--text-muted)]">{user?.email ?? "—"}</p><p className="text-[11px] text-[var(--text-muted)]">Email changes require a separate verification flow.</p></div>
      <div><Button size="sm" loading={isSavingProfile} loadingLabel="Saving profile…" onClick={() => void saveProfile()}>Save profile</Button></div>
    </Card>
    <Card className="space-y-3">
      <h3 className="font-semibold">Account access</h3>
      <p className="text-xs text-[var(--text-muted)]">Signed in as {user?.email}</p>
      <Button variant="secondary" size="sm" loading={isSigningOut} loadingLabel="Signing out…" onClick={() => void handleSignOut()}><LogOut size={15}/> Sign out</Button>
    </Card>
    <Card className="space-y-4 border-[var(--primary)]/20">
      <div><h3 className="font-semibold">Money planning</h3><p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">Give Pip a recent available-funds figure and your payday details. These are user-entered planning inputs, not a live bank connection.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5"><span className="text-xs font-semibold text-[var(--text-secondary)]">Available funds today (₹)</span><input type="number" min="0" step="0.01" value={balanceInput} onChange={(event) => setBalanceInput(event.target.value)} placeholder="e.g. 15100" className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"/></label>
        <label className="space-y-1.5"><span className="text-xs font-semibold text-[var(--text-secondary)]">Balance is accurate as of</span><input type="date" max={getTodayIsoDate()} value={balanceDateInput} onChange={(event) => setBalanceDateInput(event.target.value)} disabled={!balanceInput.trim()} className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-50"/></label>
        <label className="space-y-1.5"><span className="text-xs font-semibold text-[var(--text-secondary)]">Minimum reserve to keep (₹)</span><input type="number" min="0" step="0.01" value={reserveInput} onChange={(event) => setReserveInput(event.target.value)} placeholder="e.g. 5000" className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"/></label>
        <label className="space-y-1.5"><span className="text-xs font-semibold text-[var(--text-secondary)]">Usual salary day (1–31)</span><input type="number" min="1" max="31" step="1" value={salaryDayInput} onChange={(event) => setSalaryDayInput(event.target.value)} placeholder="e.g. 5" className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"/></label>
        <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-[var(--text-secondary)]">Expected monthly salary (₹, optional)</span><input type="number" min="0" step="0.01" value={salaryInput} onChange={(event) => setSalaryInput(event.target.value)} placeholder="Leave blank to infer from recorded salary entries" className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"/></label>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">Pip uses confirmed salary transactions to infer a payday when there is enough history. Entering a day and amount here overrides that estimate. Update available funds whenever your real balance changes; this field does not sync with your bank.</p>
      <div><Button size="sm" loading={isSavingMoneyPlan} loadingLabel="Saving money plan…" onClick={() => void saveMoneyPlan()}>Save money-planning details</Button></div>
    </Card>
    <Card className="space-y-3 border-[var(--primary)]/20">
      <div className="flex items-start gap-3">
        <PipMascot variant="avatar" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/>
        <div className="min-w-0">
          <h3 className="font-semibold">Optional AI upgrade</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">Pip already works without downloading anything. You can optionally add an on-device Qwen model for more flexible intent understanding and explanations. The current quantized weights require a large first download (about 0.5–0.8 GB depending on the GPU-compatible model format) and use browser storage. Pip uses a compatible GPU when available and otherwise runs through the browser's local CPU/WASM runtime, which may be slower. The model is saved for this exact browser site address, so a localhost download is separate from your live FinPilot website. No hosted AI service or per-message AI API is used. You can delete the downloaded model at any time; all core finance features continue to work.</p>
        </div>
      </div>
      {modelInstalled
        ? <Button variant="danger" size="sm" onClick={() => void handleDeleteLocalModel()}><Trash2 size={15}/>Delete</Button>
        : modelStatus !== "unsupported"
          ? <Button size="sm" onClick={() => startLocalModel()}><Sparkles size={15}/>Download</Button>
          : null}
      {modelStatus === "ready" ? <p className="text-xs text-[var(--success)]">The optional AI model is downloaded and ready in this browser.</p> : null}
      {modelStatus === "unsupported" ? <p className="text-xs text-[var(--text-muted)]">This browser cannot run the optional model. Pip's instant money help still works normally.</p> : null}
      {modelStatus === "error" ? <p role="status" className="text-xs text-[var(--warning)]">{modelStatusText || modelError}</p> : null}
      <Modal open={modelStatus === "loading"} onClose={cancelLocalModel} title="Downloading FinPilot AI" subtitle="The model is being stored in this browser. You can cancel at any time.">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
            <span>{modelStatusText}</span><span className="tabular-nums">{Math.round(modelProgress)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-hover)]">
            <div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: modelProgress + "%" }}/>
          </div>
          <Button variant="secondary" className="w-full" onClick={cancelLocalModel}>Cancel download</Button>
        </div>
      </Modal>
      {learnedAliases.length > 0 ? <button type="button" onClick={clearLearnedAliases} className="w-fit text-xs font-medium text-[var(--primary)] hover:underline">Clear Pip's saved words ({learnedAliases.length})</button> : null}
    </Card>
    <Card className="space-y-4">
      <div><h3 className="font-semibold">Appearance</h3><p className="mt-1 text-xs text-[var(--text-muted)]">Choose the look that feels comfortable.</p></div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => { updatePreferences({ theme: "light" }); pushToast({ tone: "success", title: "Light appearance enabled" }); }} aria-pressed={preferences.theme === "light"} className={"flex items-center gap-3 rounded-xl border p-4 text-left transition-colors " + (preferences.theme === "light" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]")}><Sun size={20}/><span className="text-sm font-semibold">Light</span></button>
        <button type="button" onClick={() => { updatePreferences({ theme: "dark" }); pushToast({ tone: "success", title: "Dark appearance enabled" }); }} aria-pressed={preferences.theme === "dark"} className={"flex items-center gap-3 rounded-xl border p-4 text-left transition-colors " + (preferences.theme === "dark" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]")}><Moon size={20}/><span className="text-sm font-semibold">Dark</span></button>
      </div>
    </Card>
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <PipMascot variant="avatar" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/>
          <div className="min-w-0"><h3 className="font-semibold">Pip companion</h3><p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">Let Pip follow you across dashboard, activity, bills, budgets and other finance pages. The homepage mascot always remains visible.</p></div>
        </div>
        <button type="button" role="switch" aria-checked={preferences.showPipOnAppPages} aria-label="Show Pip on other pages"
          onClick={() => updatePreferences({ showPipOnAppPages: !preferences.showPipOnAppPages })}
          className={"relative h-7 w-12 shrink-0 rounded-full border transition-colors " + (preferences.showPipOnAppPages ? "border-[var(--primary)] bg-[var(--primary)]" : "border-[var(--border-strong)] bg-[var(--surface-hover)]")}>
          <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform " + (preferences.showPipOnAppPages ? "translate-x-[22px]" : "translate-x-0.5")}/>
        </button>
      </div>
      <p className="text-xs text-[var(--text-muted)]">{preferences.showPipOnAppPages ? "Pip is available on your finance pages." : "Pip is hidden on finance pages; the homepage assistant remains available."}</p>
    </Card>
    <Card className="space-y-3">
      <div className="flex items-center gap-2"><ShieldCheck size={18} className="text-[var(--success)]"/><h3 className="font-semibold">Privacy and security</h3></div>
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">Your finance records and profile photo are stored in private, account-restricted storage. FinPilot never asks for your bank password, OTP, UPI PIN or card CVV. You can record cash expenses without attaching a receipt.</p>
    </Card>
    <Card className="space-y-3 border-[var(--danger)]/25">
      <div className="flex items-center gap-2 text-[var(--danger)]"><Trash2 size={18}/><h3 className="font-semibold">Delete personal records</h3></div>
      <p className="text-sm text-[var(--text-secondary)]">Permanently remove all your recorded income, expenses, bills, budgets and savings goals. Your account will remain active.</p>
      <Button variant="danger" size="sm" loading={isClearing} loadingLabel="Deleting records…" onClick={() => void clearRecords()}>Delete all my records</Button>
    </Card>
    <Card className="space-y-3 border-[var(--danger)]/40">
      <div className="flex items-center gap-2 text-[var(--danger)]"><Trash2 size={18}/><h3 className="font-semibold">Delete account permanently</h3></div>
      <p className="text-sm text-[var(--text-secondary)]">This removes your FinPilot sign-in, finance records and private uploaded files. This action cannot be undone. You must type DELETE to confirm.</p>
      <Button variant="danger" size="sm" loading={isDeletingAccount} loadingLabel="Deleting account…" onClick={() => void handleDeleteAccount()}>Delete my account</Button>
    </Card>
  </div>;
}
