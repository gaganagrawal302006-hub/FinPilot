import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  FileUp,
  HelpCircle,
  LayoutDashboard,
  PiggyBank,
  Scale,
  Settings,
  Sparkles,
  Wallet,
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
  {
    path: "/app/overview",
    label: "Overview",
    shortLabel: "Home",
    icon: LayoutDashboard,
    group: "primary",
    showMonthSelector: true,
  },
  {
    path: "/app/transactions",
    label: "Spending",
    shortLabel: "Spending",
    icon: ArrowLeftRight,
    group: "primary",
    showMonthSelector: true,
  },
  {
    path: "/app/commitments",
    label: "Bills & subscriptions",
    shortLabel: "Bills",
    icon: CalendarClock,
    group: "primary",
  },
  {
    path: "/app/reconciliation",
    label: "Check payments",
    icon: Scale,
    group: "secondary",
    showMonthSelector: true,
  },
  {
    path: "/app/budgets",
    label: "Spending limits",
    icon: Wallet,
    group: "secondary",
    showMonthSelector: true,
  },
  {
    path: "/app/goals",
    label: "Savings goals",
    icon: PiggyBank,
    group: "primary",
  },
  {
    path: "/app/documents",
    label: "Statements & files",
    icon: FileUp,
    group: "secondary",
  },
  {
    path: "/app/insights",
    label: "Money guide",
    icon: Sparkles,
    group: "primary",
    showMonthSelector: true,
  },
  {
    path: "/app/reports",
    label: "Reports",
    icon: BarChart3,
    group: "secondary",
    showMonthSelector: true,
  },
  {
    path: "/app/help",
    label: "Help",
    icon: HelpCircle,
    group: "secondary",
  },
  {
    path: "/app/settings",
    label: "Settings",
    icon: Settings,
    group: "secondary",
  },
];

export function findNavMeta(pathname: string): NavItemConfig {
  if (pathname.startsWith("/app/transactions/")) {
    return {
      path: "/app/transactions",
      label: "Transaction details",
      icon: ArrowLeftRight,
      group: "primary",
    };
  }
  return (
    APP_NAV_ITEMS.find((item) => item.path === pathname) ?? {
      path: "/app/overview",
      label: "Overview",
      icon: LayoutDashboard,
      group: "primary",
      showMonthSelector: true,
    }
  );
}
