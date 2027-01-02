import { useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useFinPilot } from "./providers/FinPilotContext";
import { AppShell } from "../components/layout/AppShell";
import { ForgotPasswordScreen, LoginScreen, OAuthCallbackScreen, ResetPasswordScreen, SignupScreen } from "../features/auth/AuthScreens";
import { PreviewPage } from "../features/preview/PreviewPage";
import { NotFoundScreen } from "../features/bootstrap/NotFoundScreen";
import { CommitmentsPage } from "../features/commitments/CommitmentsPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { BudgetsPage } from "../features/budgets/BudgetsPage";
import { DocumentsPage } from "../features/documents/DocumentsPage";
import { GoalsPage } from "../features/goals/GoalsPage";
import { InsightsPage } from "../features/insights/InsightsPage";
import { LandingPage } from "../features/landing/LandingPage";
import { CinematicWelcome } from "../features/landing/CinematicWelcome";
import { SettingsPage } from "../features/settings/SettingsPage";
import { TransactionsPage } from "../features/transactions/TransactionsPage";
import { ReportsPage } from "../features/reports/ReportsPage";
import { HelpPage } from "../features/help/HelpPage";
import { PipAssistantProvider } from "../features/assistant/PipAssistantProvider";
import { PipCompanion } from "../features/assistant/PipCompanion";
import { shouldShowPipCompanion } from "../features/assistant/mascot-behavior";

function Protected({ children }: { children: ReactNode }) {
  const { user, authReady, dataReady } = useFinPilot();
  const location = useLocation();
  if (!authReady || (user && !dataReady)) return <div className="grid min-h-screen place-items-center bg-[var(--bg)] text-sm text-[var(--text-secondary)]">Loading your account…</div>;
  if (!user) return <Navigate to="/preview" replace state={{ from: location.pathname }} />;
  return <AppShell>{children}</AppShell>;
}

function LandingEntry() {
  const { user } = useFinPilot();
  const navigate = useNavigate();
  const [welcomeComplete, setWelcomeComplete] = useState(() => {
    try {
      return window.sessionStorage.getItem("finpilot_cinematic_welcome_seen") === "1";
    } catch {
      return false;
    }
  });

  if (!welcomeComplete && !user) {
    return (
      <CinematicWelcome
        onStart={() => {
          try {
            window.sessionStorage.setItem("finpilot_cinematic_welcome_seen", "1");
          } catch {
            // Continue normally when browser storage is unavailable.
          }
          setWelcomeComplete(true);
          navigate(user ? "/" : "/login", { replace: true });
        }}
      />
    );
  }

  return <LandingPage />;
}

export function AppRoutes() {
  const location = useLocation();
  const { user, preferences } = useFinPilot();
  const showPipCompanion = shouldShowPipCompanion(location.pathname, Boolean(user), preferences.showPipOnAppPages);

  return (
    <PipAssistantProvider key={user?.id ?? "guest"}>
      <>
      <Routes>
      <Route path="/" element={<LandingEntry/>}/>
      <Route path="/preview" element={<PreviewPage/>}/>
      <Route path="/auth/callback" element={<OAuthCallbackScreen/>}/>
      <Route path="/login" element={<LoginScreen/>}/>
      <Route path="/signup" element={<SignupScreen/>}/>
      <Route path="/forgot-password" element={<ForgotPasswordScreen/>}/>
      <Route path="/reset-password" element={<ResetPasswordScreen/>}/>
      <Route path="/app" element={<Navigate to="/app/overview" replace/>}/>
      <Route path="/app/overview" element={<Protected><DashboardPage/></Protected>}/>
      <Route path="/app/transactions" element={<Protected><TransactionsPage/></Protected>}/>
      <Route path="/app/transactions/:id" element={<Protected><TransactionsPage/></Protected>}/>
      <Route path="/app/commitments" element={<Protected><CommitmentsPage/></Protected>}/>
      <Route path="/app/goals" element={<Protected><GoalsPage/></Protected>}/>
      <Route path="/app/insights" element={<Protected><InsightsPage/></Protected>}/>
      <Route path="/app/settings" element={<Protected><SettingsPage/></Protected>}/>
      <Route path="/app/budgets" element={<Protected><BudgetsPage/></Protected>}/>
      <Route path="/app/documents" element={<Protected><DocumentsPage/></Protected>}/>
      <Route path="/app/reports" element={<Protected><ReportsPage/></Protected>}/>
      <Route path="/app/help" element={<Protected><HelpPage/></Protected>}/>
      <Route path="*" element={<NotFoundScreen/>}/>
      </Routes>
      {showPipCompanion ? <PipCompanion/> : null}
      </>
    </PipAssistantProvider>
  );
}
