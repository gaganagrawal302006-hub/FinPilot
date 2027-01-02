import {
  ArrowLeftRight, CalendarClock, ChartNoAxesCombined, CircleHelp,
  FileText, FolderOpen, Home, PiggyBank, Settings, Sparkles,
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
  { path: "/app/overview", label: "Overview", shortLabel: "Overview", icon: Home, group: "primary", showMonthSelector: true },
  { path: "/app/transactions", label: "Transactions", shortLabel: "Activity", icon: ArrowLeftRight, group: "primary", showMonthSelector: true },
  { path: "/app/commitments", label: "Bills & subscriptions", shortLabel: "Bills", icon: CalendarClock, group: "primary" },
  { path: "/app/goals", label: "Savings goals", shortLabel: "Savings", icon: PiggyBank, group: "primary" },
  { path: "/app/budgets", label: "Spending budgets", shortLabel: "Budgets", icon: ChartNoAxesCombined, group: "primary" },
  { path: "/app/insights", label: "Money guide", shortLabel: "Guide", icon: Sparkles, group: "secondary", showMonthSelector: true },
  { path: "/app/reports", label: "Reports", icon: FileText, group: "secondary", showMonthSelector: true },
  { path: "/app/documents", label: "Documents", icon: FolderOpen, group: "secondary" },
  { path: "/app/help", label: "Help centre", icon: CircleHelp, group: "secondary" },
  { path: "/app/settings", label: "Settings", icon: Settings, group: "secondary" },
];

export function findNavMeta(pathname: string): NavItemConfig {
  if (pathname.startsWith("/app/transactions/")) return APP_NAV_ITEMS[1]!;
  return APP_NAV_ITEMS.find((item) => item.path === pathname) ?? {
    path: "/app/overview", label: "Overview", shortLabel: "Overview", icon: Home,
    group: "primary", showMonthSelector: true,
  };
}
