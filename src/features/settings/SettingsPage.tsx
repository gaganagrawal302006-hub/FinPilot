import { useState } from "react";
import { LogOut, Moon, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

export function SettingsPage() {
  const { user, preferences, updatePreferences, signOut, clearForFreshStart } = useFinPilot();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const clearRecords = () => {
    if (!window.confirm("Delete all your recorded income, expenses, bills, budgets and savings goals? This cannot be undone.")) return;
    clearForFreshStart();
  };
  const handleSignOut = async () => {
    setBusy(true);
    try { await signOut(); navigate("/login", { replace: true }); }
    finally { setBusy(false); }
  };

  return <div className="mx-auto max-w-3xl space-y-5">
    <section><h2 className="text-2xl font-bold tracking-tight">Settings</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Manage your account, appearance and personal records.</p></section>
    <Card className="space-y-3">
      <h3 className="font-semibold">Your account</h3>
      <p className="text-sm text-[var(--text-secondary)]">{user?.email}</p>
      <Button variant="secondary" size="sm" onClick={() => void handleSignOut()} disabled={busy}><LogOut size={15}/>{busy ? "Signing out…" : "Sign out"}</Button>
    </Card>
    <Card className="space-y-4">
      <div><h3 className="font-semibold">Appearance</h3><p className="mt-1 text-xs text-[var(--text-muted)]">Choose the look that feels comfortable.</p></div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => updatePreferences({theme:"light"})} aria-pressed={preferences.theme === "light"} className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${preferences.theme === "light" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]"}`}><Sun size={20}/><span className="text-sm font-semibold">Light</span></button>
        <button type="button" onClick={() => updatePreferences({theme:"dark"})} aria-pressed={preferences.theme === "dark"} className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${preferences.theme === "dark" ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-[var(--surface-soft)]"}`}><Moon size={20}/><span className="text-sm font-semibold">Dark</span></button>
      </div>
    </Card>
    <Card className="space-y-3">
      <div className="flex items-center gap-2"><ShieldCheck size={18} className="text-[var(--success)]"/><h3 className="font-semibold">Privacy and security</h3></div>
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">Your finance records are stored in your FinPilot account. Database access is restricted to your account. FinPilot never asks for your bank password, OTP, UPI PIN or card CVV. You can record cash expenses without attaching a receipt.</p>
    </Card>
    <Card className="space-y-3 border-[var(--danger)]/25">
      <div className="flex items-center gap-2 text-[var(--danger)]"><Trash2 size={18}/><h3 className="font-semibold">Delete personal records</h3></div>
      <p className="text-sm text-[var(--text-secondary)]">Permanently remove all your recorded income, expenses, bills, budgets and savings goals from FinPilot. Your account will remain active.</p>
      <Button variant="danger" size="sm" onClick={clearRecords}>Delete all my records</Button>
    </Card>
  </div>;
}
