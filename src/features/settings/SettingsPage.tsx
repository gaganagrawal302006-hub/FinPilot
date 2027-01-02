import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, LogOut, Moon, ShieldCheck, Sun, Trash2, UserRound } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Button } from "../../components/ui/Button";
import { PipMascot } from "../assistant/PipMascot";
import { usePipAssistant } from "../assistant/PipAssistantContext";
import { Card } from "../../components/ui/Card";
import { supabase } from "../../lib/supabase";

export function SettingsPage() {
  const { user, preferences, updatePreferences, clearForFreshStart, updateProfile, uploadAvatar, deleteAccount, signOut } = useFinPilot();
  const { pushToast } = useToast();
  const { financialState } = usePipAssistant();
  const navigate = useNavigate();
  const [isClearing, setIsClearing] = useState(false);
  const [fullName, setFullName] = useState(String(user?.user_metadata?.full_name ?? ""));
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    const path = user?.user_metadata?.avatar_path;
    if (typeof path !== "string" || !path.startsWith(user.id + "/")) {
      setAvatarUrl("");
      return;
    }
    void supabase.storage.from("finpilot-receipts").createSignedUrl(path, 60 * 60).then(({ data, error }) => {
      if (active) setAvatarUrl(error ? "" : data.signedUrl);
    });
    return () => { active = false; };
  }, [user?.id, user?.user_metadata?.avatar_path]);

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
    <Card className="space-y-4">
      <div><h3 className="font-semibold">Appearance</h3><p className="mt-1 text-xs text-[var(--text-muted)]">Choose the look that feels comfortable.</p></div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => { updatePreferences({ theme: "light" }); pushToast({ tone: "success", title: "Light appearance enabled" }); }} aria-pressed={preferences.theme === "light"} className={\`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors \${preferences.theme === "light" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]"}\`}><Sun size={20}/><span className="text-sm font-semibold">Light</span></button>
        <button type="button" onClick={() => { updatePreferences({ theme: "dark" }); pushToast({ tone: "success", title: "Dark appearance enabled" }); }} aria-pressed={preferences.theme === "dark"} className={\`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors \${preferences.theme === "dark" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]"}\`}><Moon size={20}/><span className="text-sm font-semibold">Dark</span></button>
      </div>
    </Card>
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <PipMascot variant="avatar" expression={financialState.expression} outfit={financialState.outfit}/>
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
