import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import {
  ForgotPasswordScreen,
  LoginScreen,
  SignupScreen,
} from "../features/auth/AuthScreens";
import { NotFoundScreen } from "../features/bootstrap/NotFoundScreen";
import { BudgetsPage } from "../features/budgets/BudgetsPage";
import { CommitmentsPage } from "../features/commitments/CommitmentsPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { DocumentsPage } from "../features/documents/DocumentsPage";
import { GoalsPage } from "../features/goals/GoalsPage";
import { HelpPage } from "../features/help/HelpPage";
import { InsightsPage } from "../features/insights/InsightsPage";
import { LandingPage } from "../features/landing/LandingPage";
import { ReconciliationPage } from "../features/reconciliation/ReconciliationPage";
import { ReportsPage } from "../features/reports/ReportsPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { TransactionsPage } from "../features/transactions/TransactionsPage";

function WithAppShell({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

/** Complete client-side route table for FinPilot frontend. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/signup" element={<SignupScreen />} />
      <Route path="/forgot-password" element={<ForgotPasswordScreen />} />

      <Route path="/app" element={<Navigate to="/app/overview" replace />} />
      <Route
        path="/app/overview"
        element={
          <WithAppShell>
            <DashboardPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/transactions"
        element={
          <WithAppShell>
            <TransactionsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/transactions/:id"
        element={
          <WithAppShell>
            <TransactionsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/commitments"
        element={
          <WithAppShell>
            <CommitmentsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/reconciliation"
        element={
          <WithAppShell>
            <ReconciliationPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/budgets"
        element={
          <WithAppShell>
            <BudgetsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/goals"
        element={
          <WithAppShell>
            <GoalsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/documents"
        element={
          <WithAppShell>
            <DocumentsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/insights"
        element={
          <WithAppShell>
            <InsightsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/reports"
        element={
          <WithAppShell>
            <ReportsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/settings"
        element={
          <WithAppShell>
            <SettingsPage />
          </WithAppShell>
        }
      />
      <Route
        path="/app/help"
        element={
          <WithAppShell>
            <HelpPage />
          </WithAppShell>
        }
      />

      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  );
}
