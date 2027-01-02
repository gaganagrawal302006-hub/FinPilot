import {
  ArrowLeftRight, CalendarClock, ChartNoAxesCombined, CircleHelp,
  FileText, FolderOpen, Home, PiggyBank, Scale, Settings, Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItemConfig {
  path: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  group: "primary" | "secondary";
  showMonthSelector?: boolean;
}

export const APP_NAV_ITEMS: readonly NavItemConfig[] = [
  { path: "/app/overview", label: "Dashboard", shortLabel: "Dash", icon: Home, group: "primary", showMonthSelector: true },
  { path: "/app/transactions", label: "Activity", shortLabel: "Activity", icon: ArrowLeftRight, group: "primary", showMonthSelector: true },
  { path: "/app/commitments", label: "Bills", shortLabel: "Bills", icon: CalendarClock, group: "primary" },
  { path: "/app/goals", label: "Savings", shortLabel: "Savings", icon: PiggyBank, group: "primary" },
  { path: "/app/insights", label: "AI money guide", shortLabel: "AI guide", icon: Sparkles, group: "primary", showMonthSelector: true },
  { path: "/app/budgets", label: "Budgets", icon: ChartNoAxesCombined, group: "secondary" },
  { path: "/app/reports", label: "Reports", icon: FileText, group: "secondary", showMonthSelector: true },
  { path: "/app/documents", label: "Documents", icon: FolderOpen, group: "secondary" },
  { path: "/app/reconciliation", label: "Payment matching", icon: Scale, group: "secondary" },
  { path: "/app/help", label: "Help centre", icon: CircleHelp, group: "secondary" },
  { path: "/app/settings", label: "Settings", icon: Settings, group: "secondary" },
];

export function findNavMeta(pathname: string): NavItemConfig {
  if (pathname.startsWith("/app/transactions/")) return APP_NAV_ITEMS[1]!;
  return APP_NAV_ITEMS.find((item) => item.path === pathname) ?? {
    path: "/app/overview", label: "Dashboard", shortLabel: "Dash", icon: Home,
    group: "primary", showMonthSelector: true,
  };
}
